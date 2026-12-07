begin;
-- Read-only selected-restaurant snapshot. No employee names, request contents,
-- table labels, guest identifiers, prices, or permission changes to existing roles.
create function zaqoota_support.operations_diagnostics(p_restaurant uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  checked_at timestamptz := statement_timestamp();
  orders jsonb;
  requests jsonb;
  staff jsonb;
begin
  if auth.uid() is null or public.is_admin() is distinct from true then
    raise exception 'Operator MFA required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.restaurants r where r.id = p_restaurant) then
    raise exception 'Restaurant not found' using errcode = 'P0002';
  end if;

  select jsonb_build_object(
    'submitted', count(*) filter (where b.status = 'submitted'),
    'confirmed', count(*) filter (where b.status = 'confirmed'),
    'served', count(*) filter (where b.status = 'served'),
    'cancelled', count(*) filter (where b.status = 'cancelled')
  ) into orders
    from zaqoota_orders.order_batches b where b.restaurant_id = p_restaurant
      and b.created_at > checked_at - interval '24 hours' and b.created_at <= checked_at;

  select jsonb_build_object(
    'pending', count(*) filter (where r.status = 'pending'),
    'accepted', count(*) filter (where r.status = 'accepted')
  ) into requests
    from public.table_service_requests r where r.restaurant_id = p_restaurant
      and r.status in ('pending','accepted')
      and r.created_at > checked_at - interval '4 hours' and r.created_at <= checked_at;

  select jsonb_build_object(
    'available', count(*) filter (where s.availability = 'available'),
    'break', count(*) filter (where s.availability = 'break'),
    'off_shift', count(*) filter (where s.availability = 'off_shift')
  ) into staff
    from zaqoota_service.staff s where s.restaurant_id = p_restaurant and s.role = 'waiter';
  return jsonb_build_object('checked_at', checked_at, 'orders', orders, 'requests', requests, 'staff', staff);
end $$;
revoke all on function zaqoota_support.operations_diagnostics(uuid) from public, anon, authenticated, service_role;
grant execute on function zaqoota_support.operations_diagnostics(uuid) to authenticated;

create function public.get_operator_operations_diagnostics(p_restaurant uuid)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select zaqoota_support.operations_diagnostics(p_restaurant);
$$;
revoke all on function public.get_operator_operations_diagnostics(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_operator_operations_diagnostics(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
