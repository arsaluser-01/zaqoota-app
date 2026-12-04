-- Show active table orders regardless of when the session opened.
-- Retain closed sessions and their orders for 24 hours after closing.
create or replace function public.get_staff_order_queue(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'orders', (select coalesce(jsonb_agg(zaqoota_orders.staff_batch_summary(b.id) order by b.created_at desc, b.batch_no desc), '[]'::jsonb)
      from zaqoota_orders.order_batches b
      join zaqoota_orders.dining_sessions s on s.id = b.session_id
      where b.restaurant_id = p_restaurant and (s.status = 'open' or s.closed_at > clock_timestamp() - interval '24 hours')
        and (zaqoota_service.can_manage(p_restaurant) or exists (
          select 1 from zaqoota_service.staff_table_assignments a
          where a.restaurant_id = p_restaurant and a.table_key = s.table_key and a.user_id = (select auth.uid())
        ))),
    'sessions', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'table_key', s.table_key, 'status', s.status, 'opened_at', s.opened_at,
        'estimated_total', coalesce((select sum(l.unit_price * l.quantity) from zaqoota_orders.order_batches b
          join zaqoota_orders.order_lines l on l.batch_id = b.id
          where b.session_id = s.id and b.status <> 'cancelled'), 0)
      ) order by s.opened_at desc), '[]'::jsonb)
      from zaqoota_orders.dining_sessions s where s.restaurant_id = p_restaurant
        and (s.status = 'open' or s.closed_at > clock_timestamp() - interval '24 hours')
        and (zaqoota_service.can_manage(p_restaurant) or exists (
          select 1 from zaqoota_service.staff_table_assignments a
          where a.restaurant_id = p_restaurant and a.table_key = s.table_key and a.user_id = (select auth.uid())
        )))
  );
end;
$$;
