begin;

create or replace function public.service_assign_table(p_restaurant uuid, p_user uuid, p_table text, p_assign boolean)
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
  -- Coordinate with reassignment and assign-if-empty, without changing this legacy API's behavior.
  perform pg_advisory_xact_lock(hashtextextended('staff-table:' || p_restaurant::text || ':' || label, 0));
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

-- Recommendations are for empty tables, not explicit transfers.
create function public.service_assign_unoccupied_table(p_restaurant uuid, p_table text, p_user uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare label text := btrim(p_table);
begin
  if not zaqoota_service.can_manage(p_restaurant) then
    raise exception 'Manager access required' using errcode = '42501';
  end if;
  if label is null or length(label) not between 1 and 64 then
    raise exception 'Choose an active table' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('staff-table:' || p_restaurant::text || ':' || label, 0));
  if exists (select 1 from zaqoota_service.staff_table_assignments a
    where a.restaurant_id = p_restaurant and a.table_key = label) then
    return false;
  end if;
  perform 1 from zaqoota_service.staff s where s.restaurant_id = p_restaurant
    and s.user_id = p_user and s.role = 'waiter' and s.availability = 'available' for share;
  if not found then
    raise exception 'Choose a currently available waiter' using errcode = '22023';
  end if;
  return public.service_reassign_table(p_restaurant, label, p_user);
end;
$$;

revoke all on function public.service_assign_unoccupied_table(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.service_assign_unoccupied_table(uuid,text,uuid) to authenticated;

commit;
