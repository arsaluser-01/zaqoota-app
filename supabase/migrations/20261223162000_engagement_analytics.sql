-- Aggregate only accepted visibility events. No identity, IP, session, or raw event retained in daily counts.
create table zaqoota_traffic.engagement_daily (
 restaurant_id uuid not null references public.restaurants(id) on delete cascade,
 day date not null,
 event_kind text not null check(event_kind in ('promotion_impression','inline_3d_view')),
 subject_id uuid not null,
 subject_label text not null check(length(subject_label) between 1 and 400),
 views bigint not null check(views>0),
 primary key(restaurant_id,day,event_kind,subject_id)
);
alter table zaqoota_traffic.engagement_daily enable row level security;
revoke all on zaqoota_traffic.engagement_daily from public,anon,authenticated;
create table zaqoota_traffic.engagement_coverage (
 singleton boolean primary key default true check(singleton),
 installed_at timestamptz not null default now()
);
alter table zaqoota_traffic.engagement_coverage enable row level security;
revoke all on zaqoota_traffic.engagement_coverage from public,anon,authenticated;
insert into zaqoota_traffic.engagement_coverage(singleton) values(true);

create function public.record_engagement_event(p_code text,p_session uuid,p_ip_hash text,p_event_id uuid,p_event text,p_subject uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare rid uuid; sid uuid; label text; fp jsonb; receipt zaqoota_traffic.receipts;
begin
 if p_event_id is null or p_subject is null or p_event is null or p_event not in ('promotion_impression','inline_3d_view') then return jsonb_build_object('status','invalid'); end if;
 select r.id,s.id into rid,sid from zaqoota_traffic.sessions s join public.restaurants r on r.id=s.restaurant_id
 where s.id=p_session and s.ip_hash=p_ip_hash and s.expires_at>now() and r.public_code=p_code and r.is_published;
 if sid is null then return jsonb_build_object('status','session_expired'); end if;
 -- Exact typed subject, same tenant, only currently eligible subjects. Never use promo UUID as menu item FK.
 if p_event='promotion_impression' then
   select title into label from public.promotions where id=p_subject and restaurant_id=rid and is_active;
 else
   select name into label from public.menu_items where id=p_subject and restaurant_id=rid and is_available and not is_archived and ar_enabled and model_status='approved' and active_model_id is not null;
 end if;
 if label is null then return jsonb_build_object('status','not_found'); end if;
 label:=coalesce(nullif(left(btrim(label),400),''),'Unnamed');
 fp:=jsonb_build_array(p_event,p_subject);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(rid::text||p_event_id::text,0));
 select * into receipt from zaqoota_traffic.receipts where restaurant_id=rid and event_id=p_event_id;
 if receipt.event_id is not null then
   if receipt.fingerprint<>fp then return jsonb_build_object('status','invalid'); end if;
   return jsonb_build_object('status','duplicate','original_status',receipt.status);
 end if;
 -- New traffic shares original per-session/IP caps: no extra rate-limit budget.
 if not zaqoota_traffic.consume(rid,'event','client',sid::text) then perform zaqoota_traffic.reject(rid,'event_client'); return jsonb_build_object('status','rate_limited'); end if;
 if not zaqoota_traffic.consume(rid,'event','ip',p_ip_hash) then perform zaqoota_traffic.reject(rid,'event_ip'); return jsonb_build_object('status','rate_limited'); end if;
 insert into zaqoota_traffic.engagement_daily(restaurant_id,day,event_kind,subject_id,subject_label,views)
 values(rid,(now() at time zone 'Asia/Karachi')::date,p_event,p_subject,label,1)
 on conflict(restaurant_id,day,event_kind,subject_id) do update set views=zaqoota_traffic.engagement_daily.views+1,subject_label=excluded.subject_label;
 insert into zaqoota_traffic.receipts(restaurant_id,event_id,fingerprint,status) values(rid,p_event_id,fp,'recorded');
 return jsonb_build_object('status','recorded');
end $$;
revoke all on function public.record_engagement_event(text,uuid,text,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.record_engagement_event(text,uuid,text,uuid,text,uuid) to service_role;

create function public.get_owner_engagement_analytics(p_restaurant uuid,p_days integer,p_end date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date:=(now() at time zone 'Asia/Karachi')::date; first_day date; prior_day date; coverage timestamptz; result jsonb;
begin
 if (select auth.uid()) is null or p_restaurant is null or not(public.is_admin() or exists(select 1 from public.restaurant_members m where m.restaurant_id=p_restaurant and m.user_id=(select auth.uid()) and m.role::text='owner'))
 then raise exception 'Restaurant analytics access denied' using errcode='42501'; end if;
 if p_days is null or p_days not in (7,30,90) or p_end is null or p_end>today or p_end<today-365 then raise exception 'Invalid report period' using errcode='22023'; end if;
 first_day:=p_end-(p_days-1); prior_day:=first_day-p_days;
 select installed_at into strict coverage from zaqoota_traffic.engagement_coverage where singleton;
 with days as (select prior_day+n as day from pg_catalog.generate_series(0,2*p_days-1) n),
 relevant as materialized (
   select * from zaqoota_traffic.engagement_daily where restaurant_id=p_restaurant and day between prior_day and p_end
 ), counts as (
   select day,sum(views) filter(where event_kind='promotion_impression') as promotions,sum(views) filter(where event_kind='inline_3d_view') as models
   from relevant group by day
 ), daily as (
   select d.day,case when d.day>=(coverage at time zone 'Asia/Karachi')::date then coalesce(c.promotions,0) end as promotions,
      case when d.day>=(coverage at time zone 'Asia/Karachi')::date then coalesce(c.models,0) end as models
   from days d left join counts c using(day)
 ), ranks as (
   select event_kind,subject_id,(array_agg(subject_label order by day desc))[1] as label,sum(views) as value
   from relevant where day>=first_day group by event_kind,subject_id
 ), promos as (select label,value from ranks where event_kind='promotion_impression' order by value desc,label limit 20),
 models as (select label,value from ranks where event_kind='inline_3d_view' order by value desc,label limit 20)
 select jsonb_build_object('restaurant_id',p_restaurant,'days',p_days,'end_date',p_end,'coverage_start',coverage,'time_zone','Asia/Karachi',
   'daily',(select jsonb_agg(to_jsonb(d) order by day) from daily d),
   'promotions',coalesce((select jsonb_agg(to_jsonb(p) order by value desc,label) from promos p),'[]'::jsonb),
   'models',coalesce((select jsonb_agg(to_jsonb(m) order by value desc,label) from models m),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.get_owner_engagement_analytics(uuid,integer,date) from public,anon;
grant execute on function public.get_owner_engagement_analytics(uuid,integer,date) to authenticated;
