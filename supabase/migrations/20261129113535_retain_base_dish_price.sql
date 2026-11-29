begin;

-- Keep a dish's catalog price when no current public discount matches it.
create or replace function public.submit_table_order(p_code text, p_table text, p_access_token uuid, p_idempotency_key uuid, p_lines jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  sid uuid;
  batch_key uuid;
  table_label text := btrim(p_table);
  normalized jsonb;
  fingerprint bytea;
  snapshot jsonb;
  entry jsonb;
  requested_id text;
  qty integer;
  ordinal integer := 0;
  item_id uuid;
  offer_key uuid;
  line_name text;
  unit_cost numeric(12,2);
  discounted_cost numeric(12,2);
  component_copy jsonb;
  found_line boolean;
  line_count integer;
  total_quantity integer;
  existing_fingerprint bytea;
  new_batch uuid;
  new_batch_no integer;
begin
  if p_idempotency_key is null or jsonb_typeof(p_lines) is distinct from 'array' then
    raise exception 'Invalid order payload' using errcode = '22023';
  end if;
  if jsonb_array_length(p_lines) not between 1 and 20 then
    raise exception 'Order must contain between 1 and 20 items' using errcode = '22023';
  end if;
  normalized := '[]'::jsonb;
  line_count := 0;
  total_quantity := 0;
  for entry in select e.value from jsonb_array_elements(p_lines) e(value) loop
    if jsonb_typeof(entry) is distinct from 'object'
      or entry->>'id' is null
      or (entry->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      or jsonb_typeof(entry->'quantity') is distinct from 'number'
      or (entry->>'quantity') !~ '^[1-9][0-9]?$' then
      raise exception 'Invalid or repeated order items' using errcode = '22023';
    end if;
    requested_id := entry->>'id';
    qty := (entry->>'quantity')::integer;
    if qty > 20 or exists (select 1 from jsonb_array_elements(normalized) prior where prior->>'id' = requested_id) then
      raise exception 'Invalid or repeated order items' using errcode = '22023';
    end if;
    normalized := normalized || jsonb_build_array(jsonb_build_object('id', requested_id, 'quantity', qty));
    line_count := line_count + 1;
    total_quantity := total_quantity + qty;
  end loop;
  if total_quantity > 50 then raise exception 'Order contains too many units' using errcode = '22023'; end if;
  fingerprint := sha256(convert_to(normalized::text, 'UTF8'));

  sid := zaqoota_orders.ensure_session(p_code, p_table, p_access_token);
  if sid is null then return jsonb_build_object('status', 'unavailable'); end if;
  select s.restaurant_id into rid from zaqoota_orders.dining_sessions s where s.id = sid for update;
  select b.id, b.request_fingerprint into batch_key, existing_fingerprint
    from zaqoota_orders.order_batches b
    join zaqoota_orders.dining_sessions old_session on old_session.id = b.session_id
    join zaqoota_orders.session_access old_access on old_access.session_id = old_session.id
    where b.idempotency_key = p_idempotency_key and old_session.restaurant_id = rid
      and old_session.table_key = table_label and old_access.token_hash = sha256(uuid_send(p_access_token));
  if batch_key is not null then
    if existing_fingerprint <> fingerprint then
      raise exception 'This order key was already used for different items' using errcode = '23505';
    end if;
    return jsonb_build_object('status', 'submitted', 'replayed', true, 'batch', zaqoota_orders.batch_summary(batch_key));
  end if;
  if (select count(*) from zaqoota_orders.order_batches b where b.session_id = sid
      and b.created_at > clock_timestamp() - interval '10 minutes') >= 20
     or exists (select 1 from zaqoota_orders.order_batches b where b.session_id = sid
      and b.created_at > clock_timestamp() - interval '2 seconds') then
    return jsonb_build_object('status', 'limited');
  end if;

  snapshot := zaqoota_offers.snapshot(rid, clock_timestamp());
  new_batch_no := (select coalesce(max(b.batch_no), 0) + 1 from zaqoota_orders.order_batches b where b.session_id = sid);
  insert into zaqoota_orders.order_batches(session_id, restaurant_id, batch_no, idempotency_key, request_fingerprint)
    values (sid, rid, new_batch_no, p_idempotency_key, fingerprint) returning id into new_batch;

  for entry in select e.value from jsonb_array_elements(normalized) with ordinality as e(value, ordinality) order by e.ordinality loop
    ordinal := ordinal + 1;
    requested_id := entry->>'id';
    qty := (entry->>'quantity')::integer;
    item_id := null;
    offer_key := null;
    line_name := null;
    unit_cost := null;
    discounted_cost := null;
    component_copy := '[]'::jsonb;

    select m.id, m.name, round(m.price::numeric, 2) into item_id, line_name, unit_cost
      from public.menu_items m where m.id::text = requested_id and m.restaurant_id = rid
        and m.is_available and not coalesce(m.is_archived, false) and m.price >= 0;
    found_line := found;
    if found_line then
      select (d->>'id')::uuid, (d->>'price')::numeric into offer_key, discounted_cost
        from jsonb_array_elements(coalesce(snapshot->'discounts', '[]'::jsonb)) d
        where d->>'dish_id' = requested_id limit 1;
      if found then unit_cost := discounted_cost; end if;
    else
      select (b->>'id')::uuid, b->>'title', (b->>'price')::numeric, b->'contents'
        into offer_key, line_name, unit_cost, component_copy
        from jsonb_array_elements(coalesce(snapshot->'bundles', '[]'::jsonb)) b
        where b->>'id' = requested_id limit 1;
      found_line := found;
    end if;
    if not found_line or line_name is null or unit_cost is null or unit_cost < 0 then
      raise exception 'An item is unavailable or has changed. Refresh your selection.' using errcode = '22023';
    end if;
    insert into zaqoota_orders.order_lines(batch_id, restaurant_id, position, menu_item_id, offer_id,
      item_name, quantity, unit_price, currency, components)
    select new_batch, rid, ordinal, item_id, offer_key, line_name, qty, round(unit_cost,2), r.currency, component_copy
      from public.restaurants r where r.id = rid;
  end loop;
  return jsonb_build_object('status', 'submitted', 'replayed', false, 'batch', zaqoota_orders.batch_summary(new_batch));
end;
$$;

revoke all on function public.submit_table_order(text,text,uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.submit_table_order(text,text,uuid,uuid,jsonb) to anon, authenticated;

commit;
