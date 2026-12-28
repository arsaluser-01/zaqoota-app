begin;

-- Staff presentation fields are editable only by the authenticated staff member.
alter table zaqoota_service.staff
  add column if not exists display_name text;
alter table zaqoota_service.staff
  drop constraint if exists staff_display_name_valid;
alter table zaqoota_service.staff
  add constraint staff_display_name_valid
  check (display_name is null or length(btrim(display_name)) between 1 and 60);

-- A manager can route a request to a waiter, and a waiter can flag one for help.
alter table public.table_service_requests
  add column if not exists escalated_at timestamptz,
  add column if not exists assigned_to uuid references auth.users(id) on delete set null,
  add column if not exists dispatched_by uuid references auth.users(id) on delete set null,
  add column if not exists dispatched_at timestamptz,
  add column if not exists completed_by uuid references auth.users(id) on delete set null;
create index if not exists service_requests_assignee_open
  on public.table_service_requests (restaurant_id, assigned_to, created_at desc)
  where status <> 'completed';

create or replace function public.service_restaurants()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'name', r.name, 'owner', access.role = 'owner', 'role', access.role,
    'display_name', coalesce((select s.display_name from zaqoota_service.staff s
      where s.restaurant_id = r.id and s.user_id = (select auth.uid())), '')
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

create or replace function public.service_set_display_name(p_restaurant uuid, p_name text)
returns text language plpgsql security definer set search_path = '' as $$
declare label text := btrim(p_name); actor uuid := (select auth.uid());
begin
  if actor is null or label is null or length(label) not between 1 and 60 then
    raise exception 'Display name must be 1–60 characters' using errcode = '22023';
  end if;
  update zaqoota_service.staff set display_name = label
    where restaurant_id = p_restaurant and user_id = actor;
  if not found then raise exception 'Restaurant staff access required' using errcode = '42501'; end if;
  return label;
end;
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
        zaqoota_service.can_manage(p_restaurant) or (
          (r.assigned_to is null or r.assigned_to = (select auth.uid())) and exists (
            select 1 from zaqoota_service.staff_table_assignments a
            where a.restaurant_id = r.restaurant_id and a.table_key = r.table_key and a.user_id = (select auth.uid())
          )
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
declare actor uuid := (select auth.uid()); request_table text; request_assignee uuid;
begin
  if not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;
  if p_complete is null then raise exception 'Invalid service transition' using errcode = '22023'; end if;
  select table_key, assigned_to into request_table, request_assignee from public.table_service_requests
    where id = p_request and restaurant_id = p_restaurant for update;
  if not found then return false; end if;
  if not zaqoota_service.can_manage(p_restaurant) and (
    (request_assignee is not null and request_assignee <> actor) or not exists (
      select 1 from zaqoota_service.staff_table_assignments a
      where a.restaurant_id = p_restaurant and a.table_key = request_table and a.user_id = actor
    )
  ) then raise exception 'This request is not assigned to your account' using errcode = '42501'; end if;

  if p_complete then
    update public.table_service_requests set status = 'completed', completed_at = clock_timestamp(), completed_by = actor
    where id = p_request and restaurant_id = p_restaurant and status = 'accepted'
      and created_at > now() - interval '4 hours'
      and (accepted_by = actor or request_assignee = actor or zaqoota_service.can_manage(p_restaurant));
  else
    update public.table_service_requests set status = 'accepted', accepted_at = clock_timestamp(), accepted_by = actor
    where id = p_request and restaurant_id = p_restaurant and status = 'pending'
      and (request_assignee is null or request_assignee = actor)
      and created_at > now() - interval '4 hours';
  end if;
  return found;
end;
$$;

create or replace function public.service_manager_settings(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not zaqoota_service.can_manage(p_restaurant) then
    raise exception 'Manager access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'tables', coalesce((select jsonb_agg(table_key order by table_key) from zaqoota_service.active_tables where restaurant_id = p_restaurant), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(jsonb_build_object(
      'id', u.id, 'email', u.email, 'role', s.role, 'display_name', s.display_name,
      'tables', coalesce((select jsonb_agg(a.table_key order by a.table_key) from zaqoota_service.staff_table_assignments a
        where a.restaurant_id = s.restaurant_id and a.user_id = s.user_id), '[]'::jsonb),
      'open_requests', (select count(*) from public.table_service_requests r where r.restaurant_id = s.restaurant_id
        and r.status <> 'completed' and r.created_at > now() - interval '4 hours'
        and coalesce(r.assigned_to, r.accepted_by) = s.user_id)
    ) order by coalesce(s.display_name, u.email), u.id) from zaqoota_service.staff s join auth.users u on u.id = s.user_id
      where s.restaurant_id = p_restaurant and s.role = 'waiter'), '[]'::jsonb)
  );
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
      'id', u.id, 'email', u.email, 'role', s.role, 'display_name', s.display_name,
      'tables', coalesce((select jsonb_agg(a.table_key order by a.table_key) from zaqoota_service.staff_table_assignments a
        where a.restaurant_id = s.restaurant_id and a.user_id = s.user_id), '[]'::jsonb)
    ) order by coalesce(s.display_name, u.email), u.id) from zaqoota_service.staff s join auth.users u on u.id = s.user_id
      where s.restaurant_id = p_restaurant), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'expires_at', expires_at, 'role', role) order by expires_at)
      from zaqoota_service.invites where restaurant_id = p_restaurant and expires_at > now()), '[]'::jsonb)
  );
end;
$$;

create function public.service_escalate_request(p_restaurant uuid, p_request uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := (select auth.uid()); table_label text; request_status text; accepted_by uuid;
begin
  if not exists (select 1 from zaqoota_service.staff s where s.restaurant_id = p_restaurant
      and s.user_id = actor and s.role = 'waiter') then
    raise exception 'Waiter access required' using errcode = '42501';
  end if;
  select table_key, status, r.accepted_by into table_label, request_status, accepted_by
    from public.table_service_requests r where r.id = p_request and r.restaurant_id = p_restaurant for update;
  if not found then return false; end if;
  if not exists (select 1 from zaqoota_service.staff_table_assignments a
      where a.restaurant_id = p_restaurant and a.user_id = actor and a.table_key = table_label) then
    raise exception 'This table is not assigned to your account' using errcode = '42501';
  end if;
  if request_status not in ('pending', 'accepted') or (request_status = 'accepted' and accepted_by is distinct from actor) then
    return false;
  end if;
  update public.table_service_requests set escalated_at = coalesce(escalated_at, clock_timestamp())
    where id = p_request and restaurant_id = p_restaurant;
  return found;
end;
$$;

create function public.service_dispatch_request(p_restaurant uuid, p_request uuid, p_user uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare table_label text; request_status text;
begin
  if not zaqoota_service.can_manage(p_restaurant) then
    raise exception 'Manager access required' using errcode = '42501';
  end if;
  if p_user is null then raise exception 'Choose a waiter' using errcode = '22023'; end if;
  select table_key, status into table_label, request_status from public.table_service_requests
    where id = p_request and restaurant_id = p_restaurant for update;
  if not found or request_status not in ('pending', 'accepted') then return false; end if;
  if not exists (select 1 from zaqoota_service.staff s join zaqoota_service.staff_table_assignments a
      on a.restaurant_id = s.restaurant_id and a.user_id = s.user_id
    where s.restaurant_id = p_restaurant and s.user_id = p_user and s.role = 'waiter' and a.table_key = table_label) then
    raise exception 'Assign this waiter to the table before dispatch' using errcode = '22023';
  end if;
  update public.table_service_requests set assigned_to = p_user, dispatched_by = (select auth.uid()), dispatched_at = clock_timestamp()
    where id = p_request and restaurant_id = p_restaurant;
  return found;
end;
$$;

revoke all on function public.service_set_display_name(uuid,text), public.service_escalate_request(uuid,uuid),
  public.service_dispatch_request(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.service_set_display_name(uuid,text), public.service_escalate_request(uuid,uuid),
  public.service_dispatch_request(uuid,uuid,uuid) to authenticated;

commit;
