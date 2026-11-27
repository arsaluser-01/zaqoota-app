begin;

create schema zaqoota_service;
revoke all on schema zaqoota_service from public, anon, authenticated;

create table zaqoota_service.settings (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  enabled boolean not null
);
create table zaqoota_service.active_tables (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_key text not null check (length(table_key) between 1 and 64),
  primary key (restaurant_id, table_key)
);
create table zaqoota_service.staff (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (restaurant_id, user_id)
);
create index service_staff_user on zaqoota_service.staff (user_id, restaurant_id);
create table zaqoota_service.invites (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  token_hash bytea not null unique,
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create index service_invites_restaurant on zaqoota_service.invites (restaurant_id);

create table public.table_service_requests (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_key text not null,
  kind text not null check (kind in ('waiter', 'bill', 'water', 'assistance')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'completed')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  accepted_by uuid,
  completed_at timestamptz
);
create index service_requests_recent on public.table_service_requests (restaurant_id, created_at desc);
create index service_requests_table_recent on public.table_service_requests (restaurant_id, table_key, created_at desc);
create index service_requests_open on public.table_service_requests (restaurant_id, created_at)
  where status <> 'completed';

-- Customer capabilities are held outside the Realtime relation and the exposed schema.
create table zaqoota_service.receipts (
  token_hash bytea primary key,
  request_id uuid not null unique references public.table_service_requests(id) on delete cascade
);

alter table zaqoota_service.settings enable row level security;
alter table zaqoota_service.active_tables enable row level security;
alter table zaqoota_service.staff enable row level security;
alter table zaqoota_service.invites enable row level security;
alter table zaqoota_service.receipts enable row level security;
alter table public.table_service_requests enable row level security;
revoke all on public.table_service_requests from public, anon, authenticated;
grant select on public.table_service_requests to authenticated;

create function zaqoota_service.is_owner(p_restaurant uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = p_restaurant and m.user_id = (select auth.uid()) and m.role::text = 'owner'
  );
$$;

create function zaqoota_service.can_work(p_restaurant uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select zaqoota_service.is_owner(p_restaurant) or exists (
    select 1 from zaqoota_service.staff s
    where s.restaurant_id = p_restaurant and s.user_id = (select auth.uid())
  );
$$;
revoke all on function zaqoota_service.is_owner(uuid), zaqoota_service.can_work(uuid) from public, anon, authenticated;
grant execute on function zaqoota_service.can_work(uuid) to authenticated;

create policy service_staff_read on public.table_service_requests
  for select to authenticated using (zaqoota_service.can_work(restaurant_id));

create function zaqoota_service.can_receive(p_topic text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when p_topic ~ '^table-service:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    then zaqoota_service.can_work(substr(p_topic, 15)::uuid)
    else false end;
$$;

create function zaqoota_service.notify_queue()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'queue_changed', 'table-service:' || new.restaurant_id::text, true);
  return new;
end;
$$;

-- Some isolated Supabase projects do not have the managed Realtime objects
-- initialized. In that case StaffService uses its existing 15-second polling
-- fallback; never create or grant access to managed Realtime objects here.
do $migration$
begin
  if to_regclass('realtime.messages') is not null
     and to_regprocedure('realtime.topic()') is not null
     and to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
    execute $policy$
      create policy service_signal_read on realtime.messages for select to authenticated using (
        extension = 'broadcast' and zaqoota_service.can_receive((select realtime.topic()))
      )
    $policy$;
    execute $policy$
      create policy service_signal_scope on realtime.messages as restrictive for select to public using (
        (coalesce((select realtime.topic()), '') not like 'table-service:%' or
          zaqoota_service.can_receive((select realtime.topic())))
        and (coalesce(topic, '') not like 'table-service:%' or
          (topic = (select realtime.topic()) and zaqoota_service.can_receive(topic)))
      )
    $policy$;
    execute $policy$
      create policy service_signal_server_only on realtime.messages as restrictive for insert to public with check (
        coalesce(topic, '') not like 'table-service:%'
        and coalesce((select realtime.topic()), '') not like 'table-service:%'
      )
    $policy$;
    execute $policy$
      create trigger service_queue_changed after insert or update on public.table_service_requests
      for each row execute function zaqoota_service.notify_queue()
    $policy$;
  end if;
end;
$migration$;

create function zaqoota_service.require_owner(p_restaurant uuid)
returns void language plpgsql stable set search_path = '' as $$
begin
  if not zaqoota_service.is_owner(p_restaurant) then
    raise exception 'Restaurant owner access required' using errcode = '42501';
  end if;
end;
$$;

-- Serialize submissions and context changes per restaurant so limits hold under concurrency.
create function zaqoota_service.lock_restaurant(p_restaurant uuid)
returns void language sql volatile set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('zaqoota_service:' || p_restaurant::text, 0));
$$;

create function zaqoota_service.active_context(p_code text, p_table text)
returns uuid language sql stable set search_path = '' as $$
  select r.id
  from public.restaurants r
  join zaqoota_service.settings s on s.restaurant_id = r.id and s.enabled
  join zaqoota_service.active_tables t on t.restaurant_id = r.id and t.table_key = btrim(p_table)
  where r.public_code = p_code and r.is_published
    and length(p_code) between 1 and 128 and length(p_table) between 1 and 64;
$$;

create function public.service_available(p_code text, p_table text)
returns boolean language sql stable security definer set search_path = '' as $$
  select zaqoota_service.active_context(p_code, p_table) is not null;
$$;

create function public.service_status(p_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'kind', r.kind,
    'status', case when r.status <> 'completed' and r.created_at <= now() - interval '4 hours'
      then 'expired' else r.status end
  )
  from zaqoota_service.receipts c
  join public.table_service_requests r on r.id = c.request_id
  where c.token_hash = sha256(uuid_send(p_token))
    and r.created_at > now() - interval '24 hours';
$$;

create function public.service_submit(p_code text, p_table text, p_kind text, p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  request_id uuid;
  token_digest bytea := sha256(uuid_send(p_token));
  table_label text := btrim(p_table);
  receipt jsonb;
  requested_at timestamptz;
begin
  if p_token is null or p_kind is null or p_kind not in ('waiter', 'bill', 'water', 'assistance') then
    raise exception 'Invalid service request' using errcode = '22023';
  end if;

  receipt := public.service_status(p_token);
  if receipt is not null then
    return jsonb_build_object('status', 'sent', 'receipt', receipt);
  end if;

  rid := zaqoota_service.active_context(p_code, p_table);
  if rid is null then return jsonb_build_object('status', 'unavailable'); end if;
  perform zaqoota_service.lock_restaurant(rid);
  perform 1 from public.restaurants where id = rid for share;
  if zaqoota_service.active_context(p_code, p_table) is distinct from rid then
    return jsonb_build_object('status', 'unavailable');
  end if;

  receipt := public.service_status(p_token);
  if receipt is not null then
    return jsonb_build_object('status', 'sent', 'receipt', receipt);
  end if;
  requested_at := clock_timestamp();

  if exists (
    select 1 from public.table_service_requests r
    where r.restaurant_id = rid and r.table_key = table_label and r.kind = p_kind
      and r.status <> 'completed' and r.created_at > requested_at - interval '4 hours'
  ) then return jsonb_build_object('status', 'duplicate'); end if;

  if (select count(*) from public.table_service_requests r
      where r.restaurant_id = rid and r.table_key = table_label
        and r.created_at > requested_at - interval '10 minutes') >= 6
    or exists (select 1 from public.table_service_requests r
      where r.restaurant_id = rid and r.table_key = table_label
        and r.created_at > requested_at - interval '20 seconds')
    or (select count(*) from public.table_service_requests r
      where r.restaurant_id = rid and r.created_at > requested_at - interval '1 minute') >= 60
    or (select count(*) from public.table_service_requests r
      where r.restaurant_id = rid and r.status <> 'completed'
        and r.created_at > requested_at - interval '4 hours') >= 200
  then return jsonb_build_object('status', 'limited'); end if;

  insert into public.table_service_requests (restaurant_id, table_key, kind, created_at)
    values (rid, table_label, p_kind, requested_at) returning id into request_id;
  insert into zaqoota_service.receipts (token_hash, request_id) values (token_digest, request_id);
  return jsonb_build_object('status', 'sent', 'receipt', jsonb_build_object('kind', p_kind, 'status', 'pending'));
end;
$$;

create function public.service_restaurants()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'name', r.name, 'owner', access.owner
  ) order by r.name, r.id), '[]'::jsonb)
  from public.restaurants r
  join (
    select restaurant_id, bool_or(owner) as owner
    from (
      select m.restaurant_id, true as owner from public.restaurant_members m
      where m.user_id = (select auth.uid()) and m.role::text = 'owner'
      union all
      select s.restaurant_id, false from zaqoota_service.staff s where s.user_id = (select auth.uid())
    ) roles group by restaurant_id
  ) access on access.restaurant_id = r.id;
$$;

create function public.service_queue(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(q) order by q.priority, q.created_at, q.id), '[]'::jsonb)
    from (
      select r.*, case r.status when 'pending' then 1 when 'accepted' then 2 else 3 end as priority
      from public.table_service_requests r
      where r.restaurant_id = p_restaurant and (
        (r.status <> 'completed' and r.created_at > now() - interval '4 hours')
        or (r.status = 'completed' and r.completed_at > now() - interval '1 hour')
      )
      order by priority, r.created_at, r.id limit 250
    ) q
  );
end;
$$;

create function public.service_transition(p_restaurant uuid, p_request uuid, p_complete boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;

  if p_complete is null then
    raise exception 'Invalid service transition' using errcode = '22023';
  elsif p_complete then
    update public.table_service_requests
    set status = 'completed', completed_at = clock_timestamp()
    where id = p_request and restaurant_id = p_restaurant and status = 'accepted'
      and created_at > now() - interval '4 hours'
      and (accepted_by = actor or zaqoota_service.is_owner(p_restaurant));
  else
    update public.table_service_requests
    set status = 'accepted', accepted_at = clock_timestamp(), accepted_by = actor
    where id = p_request and restaurant_id = p_restaurant and status = 'pending'
      and created_at > now() - interval '4 hours';
  end if;
  return found;
end;
$$;

create function public.service_settings(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform zaqoota_service.require_owner(p_restaurant);
  return jsonb_build_object(
    'enabled', coalesce((select enabled from zaqoota_service.settings where restaurant_id = p_restaurant), false),
    'tables', coalesce((select jsonb_agg(table_key order by table_key) from zaqoota_service.active_tables where restaurant_id = p_restaurant), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email) order by u.email, u.id)
      from zaqoota_service.staff s join auth.users u on u.id = s.user_id where s.restaurant_id = p_restaurant), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'expires_at', expires_at) order by expires_at)
      from zaqoota_service.invites where restaurant_id = p_restaurant and expires_at > now()), '[]'::jsonb)
  );
end;
$$;

create function public.service_set_enabled(p_restaurant uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform zaqoota_service.require_owner(p_restaurant);
  perform zaqoota_service.lock_restaurant(p_restaurant);
  insert into zaqoota_service.settings (restaurant_id, enabled) values (p_restaurant, p_enabled)
  on conflict (restaurant_id) do update set enabled = excluded.enabled;
end;
$$;

create function public.service_set_table(p_restaurant uuid, p_table text, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  label text := btrim(p_table);
begin
  perform zaqoota_service.require_owner(p_restaurant);
  if label is null or length(label) not between 1 and 64 or p_active is null then
    raise exception 'Invalid table label' using errcode = '22023';
  end if;
  perform zaqoota_service.lock_restaurant(p_restaurant);
  if p_active then
    insert into zaqoota_service.active_tables (restaurant_id, table_key)
    values (p_restaurant, label) on conflict do nothing;
  else
    delete from zaqoota_service.active_tables where restaurant_id = p_restaurant and table_key = label;
  end if;
end;
$$;

create function public.service_make_invite(p_restaurant uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  token uuid := gen_random_uuid();
begin
  perform zaqoota_service.require_owner(p_restaurant);
  perform zaqoota_service.lock_restaurant(p_restaurant);
  delete from zaqoota_service.invites where restaurant_id = p_restaurant and expires_at <= now();
  if (select count(*) from zaqoota_service.invites where restaurant_id = p_restaurant) >= 20 then
    raise exception 'Cancel an outstanding invitation first' using errcode = '22023';
  end if;
  insert into zaqoota_service.invites (restaurant_id, token_hash)
    values (p_restaurant, sha256(uuid_send(token)));
  return token;
end;
$$;

create function public.service_redeem_invite(p_token uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  actor uuid := auth.uid();
begin
  if not exists (select 1 from auth.users where id = actor and email_confirmed_at is not null) then
    raise exception 'A verified account is required' using errcode = '42501';
  end if;
  delete from zaqoota_service.invites
    where token_hash = sha256(uuid_send(p_token)) and expires_at > now()
    returning restaurant_id into rid;
  if rid is null then return null; end if;
  insert into zaqoota_service.staff (restaurant_id, user_id) values (rid, actor)
    on conflict do nothing;
  return rid;
end;
$$;

create function public.service_revoke_invite(p_restaurant uuid, p_invite uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform zaqoota_service.require_owner(p_restaurant);
  delete from zaqoota_service.invites where restaurant_id = p_restaurant and id = p_invite;
end;
$$;

create function public.service_remove_staff(p_restaurant uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform zaqoota_service.require_owner(p_restaurant);
  delete from zaqoota_service.staff where restaurant_id = p_restaurant and user_id = p_user;
end;
$$;

revoke all on all functions in schema zaqoota_service from public, anon, authenticated;
grant execute on function zaqoota_service.can_work(uuid) to authenticated;
grant execute on function zaqoota_service.can_receive(text) to authenticated, anon;

revoke all on function public.service_available(text, text), public.service_status(uuid),
  public.service_submit(text, text, text, uuid), public.service_restaurants(), public.service_queue(uuid),
  public.service_transition(uuid, uuid, boolean), public.service_settings(uuid), public.service_set_enabled(uuid, boolean),
  public.service_set_table(uuid, text, boolean), public.service_make_invite(uuid), public.service_redeem_invite(uuid),
  public.service_revoke_invite(uuid, uuid), public.service_remove_staff(uuid, uuid)
  from public, anon, authenticated;

grant execute on function public.service_available(text, text), public.service_status(uuid),
  public.service_submit(text, text, text, uuid) to anon, authenticated;
grant execute on function public.service_restaurants(), public.service_queue(uuid), public.service_transition(uuid, uuid, boolean),
  public.service_settings(uuid), public.service_set_enabled(uuid, boolean), public.service_set_table(uuid, text, boolean),
  public.service_make_invite(uuid), public.service_redeem_invite(uuid), public.service_revoke_invite(uuid, uuid),
  public.service_remove_staff(uuid, uuid) to authenticated;

commit;
