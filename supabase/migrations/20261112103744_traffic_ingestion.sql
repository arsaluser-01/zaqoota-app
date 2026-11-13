-- PREPARED ONLY. Deploy endpoint, validate the ingress header, and coordinate clients before cutover.
begin;
create schema zaqoota_traffic;
revoke all on schema zaqoota_traffic from public, anon, authenticated;
create table zaqoota_traffic.sessions (
 id uuid primary key default gen_random_uuid(), restaurant_id uuid not null references public.restaurants(id) on delete cascade,
 client_id uuid not null, ip_hash text not null check(ip_hash ~ '^[a-f0-9]{64}$'),
 expires_at timestamptz not null default now()+interval '30 minutes'
);
create index on zaqoota_traffic.sessions(restaurant_id, client_id, ip_hash, expires_at);
create table zaqoota_traffic.limits (
 action text not null, subject text not null, max_requests integer not null check(max_requests between 1 and 10000),
 primary key(action,subject)
);
insert into zaqoota_traffic.limits values
 ('session','ip',120),('event','client',30),('event','ip',600),
 ('model','client',12),('model','ip',600),('gallery','client',30),('gallery','ip',1200);
create table zaqoota_traffic.counters (
 restaurant_id uuid not null references public.restaurants(id) on delete cascade,
 action text not null, subject text not null, subject_key text not null, minute timestamptz not null,
 requests bigint not null, primary key(restaurant_id,action,subject,subject_key,minute)
);
create table zaqoota_traffic.receipts (
 restaurant_id uuid not null references public.restaurants(id) on delete cascade, event_id uuid not null,
 fingerprint jsonb not null, status text not null, created_at timestamptz not null default now(),
 primary key(restaurant_id,event_id)
);
create table zaqoota_traffic.rejections (
 restaurant_id uuid not null references public.restaurants(id) on delete cascade,
 day date not null, reason text not null, requests bigint not null,
 primary key(restaurant_id,day,reason)
);
alter table zaqoota_traffic.sessions enable row level security;
alter table zaqoota_traffic.limits enable row level security;
alter table zaqoota_traffic.counters enable row level security;
alter table zaqoota_traffic.receipts enable row level security;
alter table zaqoota_traffic.rejections enable row level security;
revoke all on all tables in schema zaqoota_traffic from public,anon,authenticated;

create function zaqoota_traffic.consume(rid uuid, action_name text, subject_name text, key_value text)
returns boolean language plpgsql set search_path='' as $$
declare cap integer; n bigint;
begin
 select max_requests into strict cap from zaqoota_traffic.limits where action=action_name and subject=subject_name;
 insert into zaqoota_traffic.counters values(rid,action_name,subject_name,key_value,date_trunc('minute',now()),1)
 on conflict(restaurant_id,action,subject,subject_key,minute) do update
 set requests=zaqoota_traffic.counters.requests+1 returning requests into n;
 return n<=cap;
end $$;
create function zaqoota_traffic.reject(rid uuid, reason_name text)
returns void language sql set search_path='' as $$
 insert into zaqoota_traffic.rejections values(rid,(now() at time zone 'UTC')::date,reason_name,1)
 on conflict(restaurant_id,day,reason) do update set requests=zaqoota_traffic.rejections.requests+1;
$$;
create function public.open_traffic_session(p_code text,p_client_id uuid,p_ip_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare rid uuid; s zaqoota_traffic.sessions;
begin
 if p_code is null or length(p_code)>64 or p_client_id is null or p_ip_hash is null or p_ip_hash !~ '^[a-f0-9]{64}$' then return jsonb_build_object('status','invalid'); end if;
 select id into rid from public.restaurants where public_code=p_code and is_published;
 if rid is null then return jsonb_build_object('status','not_found'); end if;
 -- Serialize renewal for this client, without trusting its ID as the only rate boundary.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(rid::text||p_client_id::text||p_ip_hash,0));
 select * into s from zaqoota_traffic.sessions where restaurant_id=rid and client_id=p_client_id and ip_hash=p_ip_hash and expires_at>now()+interval '60 seconds' order by expires_at desc limit 1;
 if s.id is not null then return jsonb_build_object('status','allowed','session_token',s.id,'expires_at',s.expires_at); end if;
 if not zaqoota_traffic.consume(rid,'session','ip',p_ip_hash) then perform zaqoota_traffic.reject(rid,'session_ip'); return jsonb_build_object('status','rate_limited'); end if;
 insert into zaqoota_traffic.sessions(restaurant_id,client_id,ip_hash) values(rid,p_client_id,p_ip_hash) returning * into s;
 return jsonb_build_object('status','allowed','session_token',s.id,'expires_at',s.expires_at);
end $$;
create function public.record_traffic_event(p_code text,p_session uuid,p_ip_hash text,p_event_id uuid,p_event text,p_table text default null,p_item uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare rid uuid; sid uuid; tid uuid; label text:=nullif(btrim(p_table),''); fp jsonb; receipt zaqoota_traffic.receipts; event_row bigint;
begin
 if p_event_id is null or p_event is null or p_event not in ('menu_open','item_view','ar_start','ar_failed') or (label is not null and (length(label)>64 or label ~ '[[:cntrl:]]')) or (p_event<>'menu_open' and p_item is null) then return jsonb_build_object('status','invalid'); end if;
 select r.id,s.id into rid,sid from zaqoota_traffic.sessions s join public.restaurants r on r.id=s.restaurant_id
 where s.id=p_session and s.ip_hash=p_ip_hash and s.expires_at>now() and r.public_code=p_code and r.is_published;
 if sid is null then return jsonb_build_object('status','session_expired'); end if;
 if p_item is not null and not exists(select 1 from public.menu_items where id=p_item and restaurant_id=rid and is_available and not is_archived) then return jsonb_build_object('status','not_found'); end if;
 fp:=jsonb_build_array(p_event,label,p_item);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(rid::text||p_event_id::text,0));
 select * into receipt from zaqoota_traffic.receipts where restaurant_id=rid and event_id=p_event_id;
 if receipt.event_id is not null then
  if receipt.fingerprint<>fp then return jsonb_build_object('status','invalid'); end if;
  return jsonb_build_object('status','duplicate','original_status',receipt.status);
 end if;
 if not zaqoota_traffic.consume(rid,'event','client',sid::text) then perform zaqoota_traffic.reject(rid,'event_client'); return jsonb_build_object('status','rate_limited'); end if;
 if not zaqoota_traffic.consume(rid,'event','ip',p_ip_hash) then perform zaqoota_traffic.reject(rid,'event_ip'); return jsonb_build_object('status','rate_limited'); end if;
 select id,t.label into tid,label from public.dining_tables t where t.restaurant_id=rid and (t.id::text=p_table or t.label=btrim(p_table)) order by (t.id::text=p_table) desc limit 1;
 label:=coalesce(label,nullif(btrim(p_table),''));
 insert into public.menu_events(restaurant_id,table_id,table_label,item_id,event_type) values(rid,tid,label,p_item,p_event) returning id into event_row;
 insert into zaqoota_traffic.receipts(restaurant_id,event_id,fingerprint,status) values(rid,p_event_id,fp,case when event_row is null then 'dropped' else 'recorded' end);
 return jsonb_build_object('status',case when event_row is null then 'dropped' else 'recorded' end);
end $$;
-- Retire direct public writers. Old clients must be inventoried before applying this cutover.
revoke execute on function public.log_event(text,text,uuid,uuid) from public,anon,authenticated;
revoke execute on function public.log_menu_event(text,text,text,uuid) from public,anon,authenticated;
revoke all on function public.open_traffic_session(text,uuid,text) from public,anon,authenticated;
revoke all on function public.record_traffic_event(text,uuid,text,uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.open_traffic_session(text,uuid,text) to service_role;
grant execute on function public.record_traffic_event(text,uuid,text,uuid,text,text,uuid) to service_role;
create function zaqoota_traffic.prune() returns void language plpgsql set search_path='' as $$
begin
 delete from zaqoota_traffic.sessions where expires_at<now()-interval '1 hour';
 delete from zaqoota_traffic.counters where minute<now()-interval '24 hours';
 delete from zaqoota_traffic.receipts where created_at<now()-interval '24 hours';
 -- Rejection totals remain for operational monitoring; no raw IPs are stored.
end $$;
revoke all on all functions in schema zaqoota_traffic from public,anon,authenticated;
-- Existing pg_cron runs as the operator. This touches only new ephemeral traffic tables.
select cron.schedule('zaqoota-traffic-maintenance','17 * * * *','select zaqoota_traffic.prune();');
commit;
