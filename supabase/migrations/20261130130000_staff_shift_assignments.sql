begin;

alter table zaqoota_service.staff
  add column if not exists availability text not null default 'available';
alter table zaqoota_service.staff drop constraint if exists staff_availability_valid;
alter table zaqoota_service.staff add constraint staff_availability_valid
  check (availability in ('available','break','off_shift'));

create table if not exists zaqoota_service.staff_assignment_history (
  id bigint generated always as identity primary key,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_key text not null,
  previous_user_id uuid references auth.users(id) on delete set null,
  next_user_id uuid references auth.users(id) on delete set null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default clock_timestamp()
);
create index if not exists staff_assignment_history_recent
  on zaqoota_service.staff_assignment_history(restaurant_id, changed_at desc);
alter table zaqoota_service.staff_assignment_history enable row level security;
revoke all on zaqoota_service.staff_assignment_history from public, anon, authenticated, service_role;

create table if not exists zaqoota_service.escalation_rules (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  reminder_minutes smallint not null default 5 check (reminder_minutes between 1 and 60),
  manager_minutes smallint not null default 10 check (manager_minutes between 2 and 120),
  critical_minutes smallint not null default 15 check (critical_minutes between 3 and 240),
  check (reminder_minutes < manager_minutes and manager_minutes < critical_minutes)
);
alter table zaqoota_service.escalation_rules enable row level security;
revoke all on zaqoota_service.escalation_rules from public, anon, authenticated, service_role;

create or replace function public.service_restaurants()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'name', r.name, 'owner', access.role = 'owner', 'role', access.role,
    'display_name', coalesce((select s.display_name from zaqoota_service.staff s
      where s.restaurant_id = r.id and s.user_id = (select auth.uid())), ''),
    'availability', coalesce((select s.availability from zaqoota_service.staff s
      where s.restaurant_id = r.id and s.user_id = (select auth.uid())), 'available'),
    'tables', coalesce((select jsonb_agg(t.table_key order by t.table_key)
      from zaqoota_service.active_tables t
      where t.restaurant_id = r.id and (zaqoota_service.can_manage(r.id) or exists (
        select 1 from zaqoota_service.staff_table_assignments a
        where a.restaurant_id = t.restaurant_id and a.table_key = t.table_key
          and a.user_id = (select auth.uid())
      ))), '[]'::jsonb)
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

create or replace function public.service_manager_settings(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not zaqoota_service.can_manage(p_restaurant) then
    raise exception 'Manager access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'tables', coalesce((select jsonb_agg(table_key order by table_key) from zaqoota_service.active_tables where restaurant_id = p_restaurant), '[]'::jsonb),
    'escalation', jsonb_build_object(
      'reminder_minutes', coalesce((select reminder_minutes from zaqoota_service.escalation_rules where restaurant_id = p_restaurant), 5),
      'manager_minutes', coalesce((select manager_minutes from zaqoota_service.escalation_rules where restaurant_id = p_restaurant), 10),
      'critical_minutes', coalesce((select critical_minutes from zaqoota_service.escalation_rules where restaurant_id = p_restaurant), 15)
    ),
    'staff', coalesce((select jsonb_agg(jsonb_build_object(
      'id', u.id, 'email', u.email, 'role', s.role, 'display_name', s.display_name,
      'availability', s.availability,
      'tables', coalesce((select jsonb_agg(a.table_key order by a.table_key) from zaqoota_service.staff_table_assignments a
        where a.restaurant_id = s.restaurant_id and a.user_id = s.user_id), '[]'::jsonb),
      'active_sessions', (select count(*) from zaqoota_orders.dining_sessions d
        join zaqoota_service.staff_table_assignments a on a.restaurant_id = d.restaurant_id and a.table_key = d.table_key
        where d.restaurant_id = s.restaurant_id and d.status = 'open' and a.user_id = s.user_id),
      'open_requests', (select count(*) from public.table_service_requests r where r.restaurant_id = s.restaurant_id
        and r.status <> 'completed' and r.created_at > now() - interval '4 hours'
        and coalesce(r.assigned_to, r.accepted_by) = s.user_id),
      'overdue_requests', (select count(*) from public.table_service_requests r where r.restaurant_id = s.restaurant_id
        and r.status <> 'completed' and r.created_at < now() - interval '5 minutes'
        and r.created_at > now() - interval '4 hours'
        and coalesce(r.assigned_to, r.accepted_by) = s.user_id),
      'completed_recent', (select count(*) from public.table_service_requests r where r.restaurant_id = s.restaurant_id
        and r.status = 'completed' and r.completed_by = s.user_id and r.completed_at > now() - interval '1 hour')
    ) order by coalesce(s.display_name, u.email), u.id) from zaqoota_service.staff s join auth.users u on u.id = s.user_id
      where s.restaurant_id = p_restaurant and s.role = 'waiter'), '[]'::jsonb)
  );
end;
$$;

create function public.service_set_escalation_rules(p_restaurant uuid, p_reminder integer, p_manager integer, p_critical integer)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not zaqoota_service.can_manage(p_restaurant) then
    raise exception 'Manager access required' using errcode = '42501';
  end if;
  if p_reminder is null or p_manager is null or p_critical is null
     or p_reminder not between 1 and 60 or p_manager not between 2 and 120
     or p_critical not between 3 and 240 or p_reminder >= p_manager or p_manager >= p_critical then
    raise exception 'Use increasing reminder, manager and critical thresholds' using errcode = '22023';
  end if;
  insert into zaqoota_service.escalation_rules(restaurant_id, reminder_minutes, manager_minutes, critical_minutes)
    values(p_restaurant, p_reminder, p_manager, p_critical)
    on conflict(restaurant_id) do update set reminder_minutes = excluded.reminder_minutes,
      manager_minutes = excluded.manager_minutes, critical_minutes = excluded.critical_minutes;
  return true;
end;
$$;

-- This database-owned job stamps overdue open requests even when no staff page is open.
create function zaqoota_service.escalate_overdue_requests()
returns integer language plpgsql security definer set search_path = '' as $$
declare changed_count integer;
begin
  with changed as (
    update public.table_service_requests r set escalated_at = clock_timestamp()
    where r.status in ('pending','accepted') and r.escalated_at is null
      and r.created_at <= clock_timestamp() - make_interval(mins => coalesce((
        select rules.manager_minutes::integer from zaqoota_service.escalation_rules rules
        where rules.restaurant_id = r.restaurant_id
      ), 10))
    returning r.id
  ) select count(*) into changed_count from changed;
  return changed_count;
end;
$$;

create or replace function public.service_queue(p_restaurant uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(q) order by q.priority, q.created_at, q.id), '[]'::jsonb)
    from (
      select r.*,
        case r.status when 'pending' then 1 when 'accepted' then 2 else 3 end as priority,
        case when r.status = 'completed' then 'normal'
          when r.created_at <= now() - make_interval(mins => coalesce((select rules.critical_minutes::integer
            from zaqoota_service.escalation_rules rules where rules.restaurant_id = p_restaurant), 15)) then 'critical'
          when r.created_at <= now() - make_interval(mins => coalesce((select rules.manager_minutes::integer
            from zaqoota_service.escalation_rules rules where rules.restaurant_id = p_restaurant), 10)) then 'overdue'
          when r.created_at <= now() - make_interval(mins => coalesce((select rules.reminder_minutes::integer
            from zaqoota_service.escalation_rules rules where rules.restaurant_id = p_restaurant), 5)) then 'reminder'
          else 'normal' end as escalation_level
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

revoke all on function public.service_set_escalation_rules(uuid,integer,integer,integer),
  zaqoota_service.escalate_overdue_requests() from public, anon, authenticated, service_role;
grant execute on function public.service_set_escalation_rules(uuid,integer,integer,integer) to authenticated;

do $$
declare job_id bigint;
begin
  for job_id in select jobid from cron.job where jobname = 'zaqoota-service-escalation-m3' loop
    perform cron.unschedule(job_id);
  end loop;
  perform cron.schedule('zaqoota-service-escalation-m3', '* * * * *',
    'select zaqoota_service.escalate_overdue_requests();');
end;
$$;

create or replace function public.service_dispatch_request(p_restaurant uuid, p_request uuid, p_user uuid)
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
    where s.restaurant_id = p_restaurant and s.user_id = p_user and s.role = 'waiter'
      and s.availability = 'available' and a.table_key = table_label) then
    raise exception 'Assign this table to an available waiter before dispatch' using errcode = '22023';
  end if;
  update public.table_service_requests set assigned_to = p_user, dispatched_by = (select auth.uid()), dispatched_at = clock_timestamp()
    where id = p_request and restaurant_id = p_restaurant;
  return found;
end;
$$;

create function public.service_set_availability(p_restaurant uuid, p_availability text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_availability is null or p_availability not in ('available','break','off_shift') then
    raise exception 'Invalid availability state' using errcode = '22023';
  end if;
  update zaqoota_service.staff set availability = p_availability
    where restaurant_id = p_restaurant and user_id = (select auth.uid()) and role = 'waiter';
  if not found then raise exception 'Waiter access required' using errcode = '42501'; end if;
  return true;
end;
$$;

create function public.service_reassign_table(p_restaurant uuid, p_table text, p_user uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare label text := btrim(p_table); old_user uuid;
       had_assignment boolean := false;
begin
  if not zaqoota_service.can_manage(p_restaurant) then
    raise exception 'Manager access required' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('staff-table:' || p_restaurant::text || ':' || coalesce(label, ''), 0));
  if label is null or length(label) not between 1 and 64 or not exists (
    select 1 from zaqoota_service.active_tables t where t.restaurant_id = p_restaurant and t.table_key = label
  ) then raise exception 'Activate this table before assigning it' using errcode = '22023'; end if;
  if p_user is not null and not exists (
    select 1 from zaqoota_service.staff s where s.restaurant_id = p_restaurant and s.user_id = p_user
      and s.role = 'waiter' and s.availability <> 'off_shift'
  ) then raise exception 'Choose an on-shift waiter' using errcode = '22023'; end if;

  for old_user in select a.user_id from zaqoota_service.staff_table_assignments a
    where a.restaurant_id = p_restaurant and a.table_key = label
  loop
    had_assignment := true;
    if old_user is distinct from p_user then
      insert into zaqoota_service.staff_assignment_history(restaurant_id, table_key, previous_user_id, next_user_id, changed_by)
        values (p_restaurant, label, old_user, p_user, (select auth.uid()));
    end if;
  end loop;
  if not exists (select 1 from zaqoota_service.staff_table_assignments a
      where a.restaurant_id = p_restaurant and a.table_key = label and a.user_id = p_user)
     or (select count(*) from zaqoota_service.staff_table_assignments a where a.restaurant_id = p_restaurant and a.table_key = label) > 1 then
    delete from zaqoota_service.staff_table_assignments where restaurant_id = p_restaurant and table_key = label;
    if p_user is not null then
      insert into zaqoota_service.staff_table_assignments(restaurant_id,user_id,table_key,assigned_by)
        values(p_restaurant,p_user,label,(select auth.uid()));
    end if;
    if not had_assignment and p_user is not null then
      insert into zaqoota_service.staff_assignment_history(restaurant_id, table_key, previous_user_id, next_user_id, changed_by)
        values (p_restaurant, label, null, p_user, (select auth.uid()));
    end if;
    update public.table_service_requests set assigned_to = p_user, dispatched_by = (select auth.uid()),
      dispatched_at = clock_timestamp()
      where restaurant_id = p_restaurant and table_key = label and status in ('pending','accepted')
        and created_at > now() - interval '4 hours' and assigned_to is distinct from p_user;
  end if;
  return true;
end;
$$;

revoke all on function public.service_set_availability(uuid,text), public.service_reassign_table(uuid,text,uuid)
  from public, anon, authenticated;
grant execute on function public.service_set_availability(uuid,text), public.service_reassign_table(uuid,text,uuid)
  to authenticated;
revoke all on function public.service_dispatch_request(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.service_dispatch_request(uuid,uuid,uuid) to authenticated;

commit;
