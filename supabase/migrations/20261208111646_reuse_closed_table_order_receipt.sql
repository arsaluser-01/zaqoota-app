-- Check the exact installed function, replace only its definition, and verify within one transaction.
do $guard_foodlantern$
declare
  target oid := pg_catalog.to_regprocedure('public.submit_table_order(text,text,uuid,uuid,jsonb)');
  old_metadata record;
  new_metadata record;
begin
  perform pg_catalog.set_config('lock_timeout','3s',true);
  select oid, proowner, proacl, prosecdef, provolatile, proconfig
  into old_metadata from pg_catalog.pg_proc where oid = target;
  if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.pg_get_functiondef(target), 'UTF8')), 'hex')
     is distinct from '5b8a40af75496a5f3aa4b5ecb9d3075634c51c148d08963eb850a877d7e0481a' then
    raise exception 'Unexpected table-order function definition; migration stopped';
  end if;

  execute $order_definition$create or replace function public.submit_table_order(
  p_code text, p_table text, p_access_token uuid, p_idempotency_key uuid, p_lines jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  sid uuid;
  batch_key uuid;
  table_label text := btrim(p_table);
  normalized jsonb := '[]'::jsonb;
  fingerprint bytea;
  snapshot jsonb;
  entry jsonb;
  raw_selection jsonb;
  normalized_selection jsonb;
  selection_group jsonb;
  choice_entry jsonb;
  option_group jsonb;
  option_choice jsonb;
  selection_ids jsonb;
  group_id text;
  choice_id text;
  group_name text;
  choice_name text;
  group_kind text;
  requested_id text;
  qty integer;
  ordinal integer := 0;
  item_id uuid;
  offer_key uuid;
  line_name text;
  dish_base_price numeric(12,2);
  selected_base numeric(12,2);
  unit_cost numeric(12,2);
  discounted_cost numeric(12,2);
  discount_factor numeric(12,8);
  discount_kind text;
  discount_amount numeric(12,2);
  modifier_total numeric(12,2);
  item_options jsonb;
  component_copy jsonb;
  option_names text[];
  group_required boolean;
  group_available boolean;
  min_select integer;
  max_select integer;
  choice_count integer;
  selected_count integer;
  found_line boolean;
  line_count integer := 0;
  total_quantity integer := 0;
  existing_fingerprint bytea;
  new_batch uuid;
  new_batch_no integer;
begin
  if p_access_token is null or p_idempotency_key is null or jsonb_typeof(p_lines) is distinct from 'array' then
    raise exception 'Invalid order payload' using errcode = '22023';
  end if;
  if jsonb_array_length(p_lines) not between 1 and 20 then
    raise exception 'Order must contain between 1 and 20 items' using errcode = '22023';
  end if;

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
    if qty > 20 then raise exception 'Invalid or repeated order items' using errcode = '22023'; end if;

    raw_selection := coalesce(entry->'selections', '[]'::jsonb);
    if jsonb_typeof(raw_selection) is distinct from 'array' or jsonb_array_length(raw_selection) > 12 then
      raise exception 'Invalid dish options' using errcode = '22023';
    end if;
    normalized_selection := '[]'::jsonb;
    for selection_group in select s.value from jsonb_array_elements(raw_selection) s(value) loop
      if jsonb_typeof(selection_group) is distinct from 'object'
        or coalesce(selection_group->>'group_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        or jsonb_typeof(selection_group->'choice_ids') is distinct from 'array'
        or jsonb_array_length(selection_group->'choice_ids') not between 1 and 24
        or exists (select 1 from jsonb_array_elements(normalized_selection) prior
          where prior->>'group_id' = selection_group->>'group_id') then
        raise exception 'Invalid dish options' using errcode = '22023';
      end if;
      group_id := selection_group->>'group_id';
      selection_ids := '[]'::jsonb;
      for choice_entry in select c.value from jsonb_array_elements(selection_group->'choice_ids') c(value) loop
        if jsonb_typeof(choice_entry) is distinct from 'string'
          or coalesce(choice_entry #>> '{}', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
          or exists (select 1 from jsonb_array_elements(selection_ids) prior where prior #>> '{}' = choice_entry #>> '{}') then
          raise exception 'Invalid dish options' using errcode = '22023';
        end if;
        selection_ids := selection_ids || jsonb_build_array(choice_entry #>> '{}');
      end loop;
      select coalesce(jsonb_agg(c.value order by c.value #>> '{}'), '[]'::jsonb)
        into selection_ids from jsonb_array_elements(selection_ids) c(value);
      normalized_selection := normalized_selection || jsonb_build_array(
        jsonb_build_object('group_id', group_id, 'choice_ids', selection_ids));
    end loop;
    select coalesce(jsonb_agg(s.value order by s.value->>'group_id'), '[]'::jsonb)
      into normalized_selection from jsonb_array_elements(normalized_selection) s(value);

    if exists (select 1 from jsonb_array_elements(normalized) prior
      where prior->>'id' = requested_id and prior->'selections' = normalized_selection) then
      raise exception 'Repeated order item configuration' using errcode = '22023';
    end if;
    normalized := normalized || jsonb_build_array(jsonb_build_object(
      'id', requested_id, 'quantity', qty, 'selections', normalized_selection));
    line_count := line_count + 1;
    total_quantity := total_quantity + qty;
  end loop;
  if total_quantity > 50 then raise exception 'Order contains too many units' using errcode = '22023'; end if;
  fingerprint := sha256(convert_to(normalized::text, 'UTF8'));

  -- A retry for an existing receipt must not join or create a table visit.
  -- Preserve the regular active-menu/table gate and the existing per-table serialization.
  if p_code is null or length(p_code) not between 1 and 128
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
  sid := zaqoota_orders.ensure_session(p_code, p_table, p_access_token);
  if sid is null then return jsonb_build_object('status', 'unavailable'); end if;
  select s.restaurant_id into rid from zaqoota_orders.dining_sessions s where s.id = sid for update;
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
    raw_selection := entry->'selections';
    item_id := null; offer_key := null; line_name := null; unit_cost := null; discounted_cost := null;
    dish_base_price := null; selected_base := null; modifier_total := 0; discount_kind := null; discount_amount := 0;
    item_options := '[]'::jsonb; component_copy := '[]'::jsonb; option_names := array[]::text[];

    select m.id, m.name, round(m.price::numeric, 2), coalesce(m.order_options, '[]'::jsonb)
      into item_id, line_name, dish_base_price, item_options
      from public.menu_items m where m.id::text = requested_id and m.restaurant_id = rid
        and m.is_available and not coalesce(m.is_archived, false) and m.price >= 0
      for share;
    found_line := found;

    if found_line then
      if jsonb_typeof(item_options) is distinct from 'array' or jsonb_array_length(item_options) > 12 then
        raise exception 'Dish options need owner review' using errcode = '22023';
      end if;
      selected_base := dish_base_price;

      for selection_group in select s.value from jsonb_array_elements(raw_selection) s(value) loop
        group_id := selection_group->>'group_id';
        if not exists (select 1 from jsonb_array_elements(item_options) g(value) where g.value->>'id' = group_id) then
          raise exception 'A selected option has changed. Refresh the menu.' using errcode = '22023';
        end if;
      end loop;

      if not zaqoota_menu_import.valid_order_options(item_options) then
        raise exception 'Dish options need owner review' using errcode = '22023';
      end if;
      for option_group in select g.value from jsonb_array_elements(item_options) g(value) loop
        group_id := option_group->>'id';
        group_name := btrim(option_group->>'name');
        group_kind := option_group->>'kind';
        group_required := (option_group->>'required')::boolean;
        group_available := (option_group->>'is_available')::boolean;
        min_select := (option_group->>'min_select')::integer;
        max_select := (option_group->>'max_select')::integer;
        select coalesce((s.value->'choice_ids'), '[]'::jsonb) into selection_ids
          from jsonb_array_elements(raw_selection) s(value) where s.value->>'group_id' = group_id;
        selection_ids := coalesce(selection_ids, '[]'::jsonb);
        selected_count := jsonb_array_length(selection_ids);
        select count(*) into choice_count from jsonb_array_elements(option_group->'choices') c(value)
          where jsonb_typeof(c.value) = 'object' and jsonb_typeof(c.value->'is_available') = 'boolean'
            and (c.value->>'is_available')::boolean;
        if min_select < 0 or max_select < 1 or min_select > max_select or max_select > jsonb_array_length(option_group->'choices')
          or group_required <> (min_select > 0) or (group_kind = 'size' and (not group_required or min_select <> 1 or max_select <> 1)) then
          raise exception 'Dish options need owner review' using errcode = '22023';
        end if;
        if not group_available then
          if selected_count > 0 then raise exception 'A selected option is no longer available.' using errcode = '22023'; end if;
          continue;
        end if;
        if choice_count < min_select then raise exception 'Dish options need owner review' using errcode = '22023'; end if;
        if selected_count < min_select or selected_count > max_select then
          raise exception 'Choose the required dish options.' using errcode = '22023';
        end if;

        for choice_entry in select c.value from jsonb_array_elements(selection_ids) c(value) loop
          choice_id := choice_entry #>> '{}';
          select c.value into option_choice from jsonb_array_elements(option_group->'choices') c(value)
            where c.value->>'id' = choice_id and jsonb_typeof(c.value->'is_available') = 'boolean'
              and (c.value->>'is_available')::boolean limit 1;
          if option_choice is null or jsonb_typeof(option_choice->'name') is distinct from 'string'
            or length(btrim(option_choice->>'name')) not between 1 and 80 then
            raise exception 'A selected option is no longer available.' using errcode = '22023';
          end if;
          choice_name := btrim(option_choice->>'name');
          if group_kind = 'size' then
            if jsonb_typeof(option_choice->'price_override') is distinct from 'number'
              or (option_choice->>'price_override')::numeric < 0 then
              raise exception 'Dish options need owner review' using errcode = '22023';
            end if;
            selected_base := (option_choice->>'price_override')::numeric;
            component_copy := component_copy || jsonb_build_array(jsonb_build_object(
              'id', choice_id, 'name', group_name || ': ' || choice_name, 'quantity', 1,
              'group_id', group_id, 'choice_id', choice_id, 'kind', 'size'));
          else
            if jsonb_typeof(option_choice->'price_adjustment') is distinct from 'number'
              or (option_choice->>'price_adjustment')::numeric < 0 then
              raise exception 'Dish options need owner review' using errcode = '22023';
            end if;
            modifier_total := modifier_total + (option_choice->>'price_adjustment')::numeric;
            component_copy := component_copy || jsonb_build_array(jsonb_build_object(
              'id', choice_id, 'name', group_name || ': ' || choice_name, 'quantity', 1,
              'group_id', group_id, 'choice_id', choice_id, 'kind', 'modifier',
              'price_adjustment', (option_choice->>'price_adjustment')::numeric));
          end if;
          option_names := array_append(option_names, choice_name);
        end loop;
      end loop;

      if cardinality(option_names) > 0 then
        line_name := line_name || ' — ' || array_to_string(option_names, ', ');
      end if;
      select (d->>'id')::uuid, (d->>'price')::numeric, d->>'kind', (d->>'amount')::numeric
        into offer_key, discounted_cost, discount_kind, discount_amount
        from jsonb_array_elements(coalesce(snapshot->'discounts', '[]'::jsonb)) d
        where d->>'dish_id' = requested_id limit 1;
      if found then
        if discount_kind = 'percent' and discount_amount between 0 and 100 then
          if round(dish_base_price * (100 - discount_amount) / 100, 2) <> discounted_cost then
            raise exception 'The current offer changed. Refresh the menu.' using errcode = '22023';
          end if;
          unit_cost := round(selected_base * (100 - discount_amount) / 100 + modifier_total, 2);
        elsif discount_kind = 'fixed' and discount_amount >= 0 then
          if round(greatest(0, dish_base_price - discount_amount), 2) <> discounted_cost then
            raise exception 'The current offer changed. Refresh the menu.' using errcode = '22023';
          end if;
          unit_cost := round(greatest(0, selected_base - discount_amount) + modifier_total, 2);
        else
          raise exception 'The current offer needs review.' using errcode = '22023';
        end if;
      else
        unit_cost := round(selected_base + modifier_total, 2);
      end if;
    else
      if jsonb_array_length(raw_selection) > 0 then
        raise exception 'Bundles do not accept dish options.' using errcode = '22023';
      end if;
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
$order_definition$;

  select oid, proowner, proacl, prosecdef, provolatile, proconfig
  into new_metadata from pg_catalog.pg_proc where oid = pg_catalog.to_regprocedure('public.submit_table_order(text,text,uuid,uuid,jsonb)');
  if new_metadata is distinct from old_metadata
     or pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.pg_get_functiondef(target), 'UTF8')), 'hex')
     is distinct from '2d99b52310a18073e80ece27622044ca8d7ed2a6c762ad8e32af9c10b8b2cc1c' then
    raise exception 'Table-order function verification failed; migration rolled back';
  end if;
end;
$guard_foodlantern$;
