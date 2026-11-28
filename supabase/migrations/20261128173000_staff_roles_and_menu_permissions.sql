begin;

-- Staff invitations and membership have explicit manager/waiter roles. Owners
-- keep the existing restaurant_members authorization path.
alter table zaqoota_service.staff
  add column role text not null default 'waiter' check (role in ('manager', 'waiter'));
alter table zaqoota_service.invites
  add column role text not null default 'waiter' check (role in ('manager', 'waiter'));

create table zaqoota_service.staff_table_assignments (
  restaurant_id uuid not null,
  user_id uuid not null,
  table_key text not null,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references auth.users(id) on delete set null,
  primary key (restaurant_id, user_id, table_key),
  foreign key (restaurant_id, user_id) references zaqoota_service.staff(restaurant_id, user_id) on delete cascade,
  foreign key (restaurant_id, table_key) references zaqoota_service.active_tables(restaurant_id, table_key) on delete cascade
);
create index staff_table_assignments_user on zaqoota_service.staff_table_assignments(user_id, restaurant_id, table_key);
alter table zaqoota_service.staff_table_assignments enable row level security;
revoke all on zaqoota_service.staff_table_assignments from public, anon, authenticated;

create function zaqoota_service.can_manage(p_restaurant uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select zaqoota_service.is_owner(p_restaurant) or exists (
    select 1 from zaqoota_service.staff s
    where s.restaurant_id = p_restaurant and s.user_id = (select auth.uid()) and s.role = 'manager'
  );
$$;
revoke all on function zaqoota_service.can_manage(uuid) from public, anon, authenticated;
grant execute on function zaqoota_service.can_manage(uuid) to authenticated;
grant usage on schema zaqoota_service to authenticated;

-- A waiter receives only signals for restaurants in which they are a manager;
-- waiters use the existing scoped 15-second queue fallback.
create or replace function zaqoota_service.can_receive(p_topic text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when p_topic ~ '^table-service:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    then zaqoota_service.can_manage(substr(p_topic, 15)::uuid)
    else false end;
$$;
revoke all on function zaqoota_service.can_receive(text) from public, anon, authenticated;
grant execute on function zaqoota_service.can_receive(text) to authenticated, anon;

drop policy if exists items_all on public.menu_items;
drop policy if exists items_read_members on public.menu_items;
drop policy if exists items_write_owners on public.menu_items;
create function public.is_restaurant_owner(p_restaurant uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = p_restaurant and m.user_id = (select auth.uid()) and m.role::text = 'owner'
  );
$$;
revoke all on function public.is_restaurant_owner(uuid) from public, anon, authenticated;
grant execute on function public.is_restaurant_owner(uuid) to authenticated;
create policy items_read_members on public.menu_items for select to authenticated
  using (public.is_member(restaurant_id));
create policy items_write_owners on public.menu_items for all to authenticated
  using (public.is_restaurant_owner(restaurant_id)) with check (public.is_restaurant_owner(restaurant_id));
grant select, insert, update, delete on public.menu_items to authenticated;
revoke insert, update, delete on public.menu_items from anon;

drop policy if exists service_staff_read on public.table_service_requests;
create policy service_staff_read on public.table_service_requests for select to authenticated
  using (
    zaqoota_service.can_manage(restaurant_id)
    or exists (
      select 1 from zaqoota_service.staff_table_assignments a
      where a.restaurant_id = table_service_requests.restaurant_id
        and a.table_key = table_service_requests.table_key and a.user_id = (select auth.uid())
    )
  );

create or replace function public.service_restaurants()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'name', r.name, 'owner', access.role = 'owner', 'role', access.role,
    'tables', coalesce((select jsonb_agg(a.table_key order by a.table_key)
      from zaqoota_service.staff_table_assignments a
      where a.restaurant_id = r.id and a.user_id = (select auth.uid())), '[]'::jsonb)
  ) order by r.name, r.id), '[]'::jsonb)
  from public.restaurants r
  join lateral (
    select role from (
      select 'owner'::text as role where exists (
        select 1 from public.restaurant_members m where m.restaurant_id = r.id
          and m.user_id = (select auth.uid()) and m.role::text = 'owner'
      )
      union all
      select s.role from zaqoota_service.staff s
        where s.restaurant_id = r.id and s.user_id = (select auth.uid())
    ) memberships order by case role when 'owner' then 0 when 'manager' then 1 else 2 end limit 1
  ) access on true;
$$;

create or replace function public.service_queue(p_restaurant uuid)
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
        zaqoota_service.can_manage(p_restaurant) or exists (
          select 1 from zaqoota_service.staff_table_assignments a
          where a.restaurant_id = r.restaurant_id and a.table_key = r.table_key and a.user_id = (select auth.uid())
        )
      ) and (
        (r.status <> 'completed' and r.created_at > now() - interval '4 hours')
        or (r.status = 'completed' and r.completed_at > now() - interval '1 hour')
      )
      order by priority, r.created_at, r.id limit 250
    ) q
  );
end;
$$;

create or replace function public.service_transition(p_restaurant uuid, p_request uuid, p_complete boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); request_table text;
begin
  if not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;
  if p_complete is null then raise exception 'Invalid service transition' using errcode = '22023'; end if;
  select table_key into request_table from public.table_service_requests
    where id = p_request and restaurant_id = p_restaurant;
  if request_table is null then return false; end if;
  if not zaqoota_service.can_manage(p_restaurant) and not exists (
    select 1 from zaqoota_service.staff_table_assignments a
    where a.restaurant_id = p_restaurant and a.table_key = request_table and a.user_id = actor
  ) then raise exception 'This table is not assigned to your account' using errcode = '42501'; end if;

  if p_complete then
    update public.table_service_requests set status = 'completed', completed_at = clock_timestamp()
    where id = p_request and restaurant_id = p_restaurant and status = 'accepted'
      and created_at > now() - interval '4 hours'
      and (accepted_by = actor or zaqoota_service.can_manage(p_restaurant));
  else
    update public.table_service_requests set status = 'accepted', accepted_at = clock_timestamp(), accepted_by = actor
    where id = p_request and restaurant_id = p_restaurant and status = 'pending'
      and created_at > now() - interval '4 hours';
  end if;
  return found;
end;
$$;

create or replace function public.service_settings(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform zaqoota_service.require_owner(p_restaurant);
  return jsonb_build_object(
    'enabled', coalesce((select enabled from zaqoota_service.settings where restaurant_id = p_restaurant), false),
    'tables', coalesce((select jsonb_agg(table_key order by table_key) from zaqoota_service.active_tables where restaurant_id = p_restaurant), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(jsonb_build_object(
      'id', u.id, 'email', u.email, 'role', s.role,
      'tables', coalesce((select jsonb_agg(a.table_key order by a.table_key) from zaqoota_service.staff_table_assignments a
        where a.restaurant_id = s.restaurant_id and a.user_id = s.user_id), '[]'::jsonb)
    ) order by u.email, u.id) from zaqoota_service.staff s join auth.users u on u.id = s.user_id
      where s.restaurant_id = p_restaurant), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'expires_at', expires_at, 'role', role) order by expires_at)
      from zaqoota_service.invites where restaurant_id = p_restaurant and expires_at > now()), '[]'::jsonb)
  );
end;
$$;

create function public.service_manager_settings(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not zaqoota_service.can_manage(p_restaurant) then
    raise exception 'Manager access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'tables', coalesce((select jsonb_agg(table_key order by table_key) from zaqoota_service.active_tables where restaurant_id = p_restaurant), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(jsonb_build_object(
      'id', u.id, 'email', u.email, 'role', s.role,
      'tables', coalesce((select jsonb_agg(a.table_key order by a.table_key) from zaqoota_service.staff_table_assignments a
        where a.restaurant_id = s.restaurant_id and a.user_id = s.user_id), '[]'::jsonb)
    ) order by u.email, u.id) from zaqoota_service.staff s join auth.users u on u.id = s.user_id
      where s.restaurant_id = p_restaurant and s.role = 'waiter'), '[]'::jsonb)
  );
end;
$$;

create function public.service_assign_table(p_restaurant uuid, p_user uuid, p_table text, p_assign boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare label text := btrim(p_table);
begin
  if not zaqoota_service.can_manage(p_restaurant) then
    raise exception 'Manager access required' using errcode = '42501';
  end if;
  if p_user is null or label is null or length(label) not between 1 and 64 or p_assign is null then
    raise exception 'Invalid table assignment' using errcode = '22023';
  end if;
  if not exists (select 1 from zaqoota_service.staff s where s.restaurant_id = p_restaurant
      and s.user_id = p_user and s.role = 'waiter') then
    raise exception 'Only waiter accounts can be assigned tables' using errcode = '22023';
  end if;
  if p_assign then
    if not exists (select 1 from zaqoota_service.active_tables t where t.restaurant_id = p_restaurant and t.table_key = label) then
      raise exception 'Activate the table before assigning it' using errcode = '22023';
    end if;
    insert into zaqoota_service.staff_table_assignments(restaurant_id,user_id,table_key,assigned_by)
      values(p_restaurant,p_user,label,(select auth.uid())) on conflict do nothing;
  else
    delete from zaqoota_service.staff_table_assignments
      where restaurant_id = p_restaurant and user_id = p_user and table_key = label;
  end if;
end;
$$;

create function public.service_make_invite(p_restaurant uuid, p_role text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare token uuid := gen_random_uuid();
begin
  perform zaqoota_service.require_owner(p_restaurant);
  if p_role is null or p_role not in ('manager','waiter') then raise exception 'Invalid staff role' using errcode = '22023'; end if;
  perform zaqoota_service.lock_restaurant(p_restaurant);
  delete from zaqoota_service.invites where restaurant_id = p_restaurant and expires_at <= now();
  if (select count(*) from zaqoota_service.invites where restaurant_id = p_restaurant) >= 20 then
    raise exception 'Cancel an outstanding invitation first' using errcode = '22023';
  end if;
  insert into zaqoota_service.invites (restaurant_id, token_hash, role)
    values (p_restaurant, sha256(uuid_send(token)), p_role);
  return token;
end;
$$;

create or replace function public.service_make_invite(p_restaurant uuid)
returns uuid language sql security definer set search_path = '' as $$
  select public.service_make_invite(p_restaurant, 'waiter');
$$;

create or replace function public.service_redeem_invite(p_token uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare rid uuid; invite_role text; actor uuid := auth.uid();
begin
  if not exists (select 1 from auth.users where id = actor and email_confirmed_at is not null) then
    raise exception 'A verified account is required' using errcode = '42501';
  end if;
  delete from zaqoota_service.invites where token_hash = sha256(uuid_send(p_token)) and expires_at > now()
    returning restaurant_id, role into rid, invite_role;
  if rid is null then return null; end if;
  insert into zaqoota_service.staff (restaurant_id, user_id, role) values (rid, actor, invite_role)
    on conflict (restaurant_id,user_id) do update set role = excluded.role;
  return rid;
end;
$$;

revoke all on function public.service_manager_settings(uuid), public.service_assign_table(uuid,uuid,text,boolean),
  public.service_make_invite(uuid,text) from public,anon,authenticated;
grant execute on function public.service_manager_settings(uuid), public.service_assign_table(uuid,uuid,text,boolean),
  public.service_make_invite(uuid,text) to authenticated;

commit;
