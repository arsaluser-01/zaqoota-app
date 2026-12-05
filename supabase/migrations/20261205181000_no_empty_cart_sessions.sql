-- A cart can validate the QR and join an existing table order without creating one.
-- Retain historical rows; hide legacy sessions that never received an order.
-- Apply before deploying the new cart; the legacy RPC stays compatible with cached clients.
begin;

create function public.connect_table_order_session(p_code text, p_table text, p_access_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  session_key uuid;
  table_label text := btrim(p_table);
  token_digest bytea;
begin
  if p_access_token is null or p_code is null or length(p_code) not between 1 and 128
     or p_table is null or length(table_label) not between 1 and 64 then
    return jsonb_build_object('status', 'unavailable');
  end if;

  select r.id into rid
  from public.restaurants r
  join zaqoota_service.active_tables t on t.restaurant_id = r.id and t.table_key = table_label
  where r.public_code = p_code and r.is_published
    and coalesce((zaqoota_billing.entitlement(r.id)->>'menu')::boolean, false);
  if rid is null then return jsonb_build_object('status', 'unavailable'); end if;

  perform pg_advisory_xact_lock(hashtextextended('zaqoota_orders:' || rid::text || ':' || table_label, 0));
  select s.id into session_key from zaqoota_orders.dining_sessions s
    where s.restaurant_id = rid and s.table_key = table_label and s.status = 'open'
      and exists (select 1 from zaqoota_orders.order_batches b where b.session_id = s.id)
    for update;
  if session_key is null then
    -- A valid QR may accept an order even when no order has been sent yet.
    return jsonb_build_object('status', 'ready', 'table_key', table_label);
  end if;

  token_digest := sha256(uuid_send(p_access_token));
  if not exists (select 1 from zaqoota_orders.session_access a where a.session_id = session_key and a.token_hash = token_digest) then
    if (select count(*) from zaqoota_orders.session_access a where a.session_id = session_key
        and a.created_at > clock_timestamp() - interval '12 hours') >= 30 then
      return jsonb_build_object('status', 'unavailable');
    end if;
    insert into zaqoota_orders.session_access(session_id, token_hash) values (session_key, token_digest);
  end if;
  return jsonb_build_object('status', 'ready', 'session_id', session_key, 'table_key', table_label);
end;
$$;

revoke all on function public.connect_table_order_session(text,text,uuid) from public, anon, authenticated;
grant execute on function public.connect_table_order_session(text,text,uuid) to anon, authenticated;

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
        and exists (select 1 from zaqoota_orders.order_batches b where b.session_id = s.id)
        and (s.status = 'open' or s.closed_at > clock_timestamp() - interval '24 hours')
        and (zaqoota_service.can_manage(p_restaurant) or exists (
          select 1 from zaqoota_service.staff_table_assignments a
          where a.restaurant_id = p_restaurant and a.table_key = s.table_key and a.user_id = (select auth.uid())
        )))
  );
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
        where d.restaurant_id = s.restaurant_id and d.status = 'open' and a.user_id = s.user_id
          and exists (select 1 from zaqoota_orders.order_batches b where b.session_id = d.id)),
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

commit;
