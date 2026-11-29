begin;

alter table zaqoota_orders.order_batches
  add column submitted_by uuid references auth.users(id) on delete set null;

create function zaqoota_orders.staff_batch_summary(p_batch uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select zaqoota_orders.batch_summary(p_batch) || jsonb_build_object('submitted_by', b.submitted_by)
  from zaqoota_orders.order_batches b where b.id = p_batch;
$$;

revoke all on function zaqoota_orders.staff_batch_summary(uuid) from public, anon, authenticated;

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
      where b.restaurant_id = p_restaurant and b.created_at > clock_timestamp() - interval '24 hours'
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
        and s.opened_at > clock_timestamp() - interval '24 hours'
        and (s.status = 'open' or s.closed_at > clock_timestamp() - interval '24 hours')
        and (zaqoota_service.can_manage(p_restaurant) or exists (
          select 1 from zaqoota_service.staff_table_assignments a
          where a.restaurant_id = p_restaurant and a.table_key = s.table_key and a.user_id = (select auth.uid())
        )))
  );
end;
$$;

-- Staff ordering stays on the central table-order pricing and history path.
-- The catalog is scoped to the authenticated restaurant team; waiters only
-- receive active tables assigned to their account.
create function public.get_staff_order_catalog(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null or not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'currency', r.currency,
    'tables', coalesce((
      select jsonb_agg(t.table_key order by t.table_key)
      from zaqoota_service.active_tables t
      where t.restaurant_id = r.id and (
        zaqoota_service.can_manage(r.id) or exists (
          select 1 from zaqoota_service.staff_table_assignments a
          where a.restaurant_id = t.restaurant_id and a.table_key = t.table_key
            and a.user_id = (select auth.uid())
        )
      )
    ), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'name', m.name, 'name_ur', m.name_ur, 'price', m.price,
        'order_options', coalesce(m.order_options, '[]'::jsonb)
      ) order by m.name, m.id)
      from public.menu_items m
      where m.restaurant_id = r.id and m.is_available and not coalesce(m.is_archived, false)
        and m.price >= 0
    ), '[]'::jsonb),
    'bundles', coalesce(zaqoota_offers.snapshot(r.id, clock_timestamp())->'bundles', '[]'::jsonb)
  ) into result
  from public.restaurants r where r.id = p_restaurant;

  if result is null then raise exception 'Restaurant not found' using errcode = '22023'; end if;
  return result;
end;
$$;

create function public.submit_staff_table_order(
  p_restaurant uuid,
  p_table text,
  p_access_token uuid,
  p_idempotency_key uuid,
  p_lines jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  table_label text := btrim(p_table);
  code text;
  result jsonb;
  batch_id uuid;
begin
  if actor is null or not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;
  if table_label is null or length(table_label) not between 1 and 64 then
    raise exception 'Invalid table' using errcode = '22023';
  end if;
  if not zaqoota_service.can_manage(p_restaurant) and not exists (
    select 1 from zaqoota_service.staff_table_assignments a
    where a.restaurant_id = p_restaurant and a.user_id = actor and a.table_key = table_label
  ) then
    raise exception 'This table is not assigned to your account' using errcode = '42501';
  end if;

  select r.public_code into code from public.restaurants r where r.id = p_restaurant;
  if code is null then return jsonb_build_object('status', 'unavailable'); end if;

  -- This delegates all price, availability, option, promotion, bundle,
  -- snapshot, throttling and idempotency checks to the established RPC.
  result := public.submit_table_order(code, table_label, p_access_token, p_idempotency_key, p_lines);
  if result->>'status' = 'submitted' and coalesce((result->>'replayed')::boolean, false) is false then
    batch_id := (result->'batch'->>'id')::uuid;
    update zaqoota_orders.order_batches
      set submitted_by = actor
      where id = batch_id and restaurant_id = p_restaurant and status = 'submitted' and submitted_by is null;
    result := jsonb_set(result, '{batch}', zaqoota_orders.staff_batch_summary(batch_id), false);
  end if;
  return result;
end;
$$;

revoke all on function public.get_staff_order_catalog(uuid),
  public.submit_staff_table_order(uuid, text, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.get_staff_order_catalog(uuid),
  public.submit_staff_table_order(uuid, text, uuid, uuid, jsonb) to authenticated;

commit;
