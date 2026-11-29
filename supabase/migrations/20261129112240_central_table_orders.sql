begin;

create schema zaqoota_orders;
revoke all on schema zaqoota_orders from public, anon, authenticated;

create table zaqoota_orders.dining_sessions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  table_key text not null check (table_key = btrim(table_key) and length(table_key) between 1 and 64),
  status text not null default 'open' check (status in ('open','closed')),
  opened_at timestamptz not null default clock_timestamp(),
  closed_at timestamptz,
  unique (id, restaurant_id),
  check ((status = 'open' and closed_at is null) or (status = 'closed' and closed_at is not null))
);
create unique index dining_sessions_one_open_table
  on zaqoota_orders.dining_sessions (restaurant_id, table_key) where status = 'open';
create index dining_sessions_restaurant_recent
  on zaqoota_orders.dining_sessions (restaurant_id, opened_at desc);

create table zaqoota_orders.session_access (
  session_id uuid not null references zaqoota_orders.dining_sessions(id) on delete cascade,
  token_hash bytea not null check (octet_length(token_hash) = 32),
  created_at timestamptz not null default clock_timestamp(),
  primary key (session_id, token_hash)
);

create table zaqoota_orders.order_batches (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  batch_no integer not null check (batch_no > 0),
  idempotency_key uuid not null,
  request_fingerprint bytea not null check (octet_length(request_fingerprint) = 32),
  status text not null default 'submitted' check (status in ('submitted','confirmed','served','cancelled')),
  created_at timestamptz not null default clock_timestamp(),
  confirmed_at timestamptz,
  confirmed_by uuid,
  served_at timestamptz,
  served_by uuid,
  cancelled_at timestamptz,
  cancelled_by uuid,
  cancellation_reason text,
  unique (id, restaurant_id),
  unique (session_id, batch_no),
  unique (idempotency_key),
  foreign key (session_id, restaurant_id)
    references zaqoota_orders.dining_sessions(id, restaurant_id) on delete restrict,
  check ((status = 'submitted' and confirmed_at is null and served_at is null and cancelled_at is null)
    or (status = 'confirmed' and confirmed_at is not null and served_at is null and cancelled_at is null)
    or (status = 'served' and confirmed_at is not null and served_at is not null and cancelled_at is null)
    or (status = 'cancelled' and cancelled_at is not null and cancellation_reason is not null))
);
create index order_batches_restaurant_recent on zaqoota_orders.order_batches (restaurant_id, created_at desc);
create index order_batches_session_recent on zaqoota_orders.order_batches (session_id, batch_no);

create table zaqoota_orders.order_lines (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  restaurant_id uuid not null,
  position smallint not null check (position > 0),
  menu_item_id uuid,
  offer_id uuid,
  item_name text not null check (length(item_name) between 1 and 160),
  quantity smallint not null check (quantity between 1 and 20),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  components jsonb not null default '[]'::jsonb check (jsonb_typeof(components) = 'array'),
  unique (batch_id, position),
  foreign key (batch_id, restaurant_id)
    references zaqoota_orders.order_batches(id, restaurant_id) on delete restrict
);
create index order_lines_batch on zaqoota_orders.order_lines (batch_id, position);

create table zaqoota_orders.activity_events (
  id bigint generated always as identity primary key,
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  session_id uuid references zaqoota_orders.dining_sessions(id) on delete restrict,
  batch_id uuid references zaqoota_orders.order_batches(id) on delete restrict,
  actor_user_id uuid,
  action text not null check (action in ('accepted','served','cancelled','session_closed')),
  reason text check (reason is null or length(reason) <= 240),
  created_at timestamptz not null default clock_timestamp(),
  foreign key (session_id, restaurant_id)
    references zaqoota_orders.dining_sessions(id, restaurant_id) on delete restrict,
  foreign key (batch_id, restaurant_id)
    references zaqoota_orders.order_batches(id, restaurant_id) on delete restrict
);
create index order_events_restaurant_recent on zaqoota_orders.activity_events (restaurant_id, created_at desc);

alter table zaqoota_orders.dining_sessions enable row level security;
alter table zaqoota_orders.session_access enable row level security;
alter table zaqoota_orders.order_batches enable row level security;
alter table zaqoota_orders.order_lines enable row level security;
alter table zaqoota_orders.activity_events enable row level security;
revoke all on all tables in schema zaqoota_orders from public, anon, authenticated, service_role;
revoke all on all sequences in schema zaqoota_orders from public, anon, authenticated, service_role;

create function zaqoota_orders.deny_history_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Order lines and events are immutable history' using errcode = '23514';
end;
$$;
create trigger order_lines_immutable before update or delete on zaqoota_orders.order_lines
  for each row execute function zaqoota_orders.deny_history_edit();
create trigger order_events_immutable before update or delete on zaqoota_orders.activity_events
  for each row execute function zaqoota_orders.deny_history_edit();

create function zaqoota_orders.ensure_session(p_code text, p_table text, p_access_token uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  session_key uuid;
  table_label text := btrim(p_table);
  token_digest bytea;
begin
  if p_access_token is null or p_code is null or length(p_code) not between 1 and 128
     or p_table is null or length(table_label) not between 1 and 64 then
    return null;
  end if;

  select r.id into rid
  from public.restaurants r
  join zaqoota_service.active_tables t on t.restaurant_id = r.id and t.table_key = table_label
  where r.public_code = p_code and r.is_published
    and coalesce((zaqoota_billing.entitlement(r.id)->>'menu')::boolean, false);
  if rid is null then return null; end if;

  perform pg_advisory_xact_lock(hashtextextended('zaqoota_orders:' || rid::text || ':' || table_label, 0));
  select s.id into session_key from zaqoota_orders.dining_sessions s
    where s.restaurant_id = rid and s.table_key = table_label and s.status = 'open' for update;
  if session_key is null then
    insert into zaqoota_orders.dining_sessions(restaurant_id, table_key)
      values (rid, table_label) returning id into session_key;
  end if;

  token_digest := sha256(uuid_send(p_access_token));
  if not exists (select 1 from zaqoota_orders.session_access a where a.session_id = session_key and a.token_hash = token_digest) then
    if (select count(*) from zaqoota_orders.session_access a where a.session_id = session_key
        and a.created_at > clock_timestamp() - interval '12 hours') >= 30 then
      return null;
    end if;
    insert into zaqoota_orders.session_access(session_id, token_hash) values (session_key, token_digest);
  end if;
  return session_key;
end;
$$;

create function zaqoota_orders.batch_summary(p_batch uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', b.id, 'session_id', b.session_id, 'batch_no', b.batch_no, 'table_key', s.table_key,
    'status', b.status, 'created_at', b.created_at, 'confirmed_at', b.confirmed_at,
    'served_at', b.served_at, 'cancelled_at', b.cancelled_at, 'cancellation_reason', b.cancellation_reason,
    'currency', r.currency,
    'estimated_total', coalesce((select sum(l.unit_price * l.quantity) from zaqoota_orders.order_lines l where l.batch_id = b.id), 0),
    'lines', coalesce((select jsonb_agg(jsonb_build_object(
      'id', l.id, 'menu_item_id', l.menu_item_id, 'offer_id', l.offer_id, 'name', l.item_name,
      'quantity', l.quantity, 'unit_price', l.unit_price, 'line_total', l.unit_price * l.quantity,
      'currency', l.currency, 'components', l.components
    ) order by l.position) from zaqoota_orders.order_lines l where l.batch_id = b.id), '[]'::jsonb)
  )
  from zaqoota_orders.order_batches b
  join zaqoota_orders.dining_sessions s on s.id = b.session_id
  join public.restaurants r on r.id = b.restaurant_id
  where b.id = p_batch;
$$;

create function public.open_table_order_session(p_code text, p_table text, p_access_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare sid uuid; table_label text := btrim(p_table);
begin
  sid := zaqoota_orders.ensure_session(p_code, p_table, p_access_token);
  if sid is null then return jsonb_build_object('status', 'unavailable'); end if;
  return jsonb_build_object('status', 'ready', 'session_id', sid, 'table_key', table_label);
end;
$$;

create function public.get_customer_table_order(p_code text, p_table text, p_access_token uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb; token_digest bytea := case when p_access_token is null then null else sha256(uuid_send(p_access_token)) end;
begin
  if token_digest is null or p_code is null or p_table is null then return null; end if;
  select jsonb_build_object(
    'session_id', s.id, 'table_key', s.table_key, 'session_status', s.status, 'opened_at', s.opened_at,
    'currency', r.currency,
    'estimated_total', coalesce((select sum(l.unit_price * l.quantity) from zaqoota_orders.order_batches b
      join zaqoota_orders.order_lines l on l.batch_id = b.id
      where b.session_id = s.id and b.status <> 'cancelled'), 0),
    'batches', coalesce((select jsonb_agg(zaqoota_orders.batch_summary(b.id) order by b.batch_no)
      from zaqoota_orders.order_batches b where b.session_id = s.id), '[]'::jsonb)
  ) into result
  from public.restaurants r
  join zaqoota_orders.dining_sessions s on s.restaurant_id = r.id and s.table_key = btrim(p_table)
  join zaqoota_orders.session_access a on a.session_id = s.id and a.token_hash = token_digest
  where r.public_code = p_code and r.is_published
    and exists (select 1 from zaqoota_service.active_tables t where t.restaurant_id = r.id and t.table_key = s.table_key)
    and coalesce((zaqoota_billing.entitlement(r.id)->>'menu')::boolean, false)
  order by s.opened_at desc limit 1;
  return result;
end;
$$;

create function public.submit_table_order(p_code text, p_table text, p_access_token uuid, p_idempotency_key uuid, p_lines jsonb)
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
  component_copy jsonb;
  found_line boolean;
  line_count integer;
  total_quantity integer;
  existing_fingerprint bytea;
  new_batch uuid;
  new_batch_no integer;
begin
  if p_idempotency_key is null or jsonb_typeof(p_lines) is distinct from 'array'
     then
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
    component_copy := '[]'::jsonb;

    select m.id, m.name, round(m.price::numeric, 2) into item_id, line_name, unit_cost
      from public.menu_items m where m.id::text = requested_id and m.restaurant_id = rid
        and m.is_available and not coalesce(m.is_archived, false) and m.price >= 0;
    found_line := found;
    if found_line then
      select (d->>'id')::uuid, (d->>'price')::numeric into offer_key, unit_cost
        from jsonb_array_elements(coalesce(snapshot->'discounts', '[]'::jsonb)) d
        where d->>'dish_id' = requested_id limit 1;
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

create function public.get_staff_order_queue(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'orders', (select coalesce(jsonb_agg(zaqoota_orders.batch_summary(b.id) order by b.created_at desc, b.batch_no desc), '[]'::jsonb)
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

create function public.transition_table_order(p_restaurant uuid, p_batch uuid, p_action text, p_reason text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target_session uuid;
  target_table text;
  current_status text;
  clean_reason text := nullif(btrim(p_reason), '');
begin
  if actor is null or not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('accept','serve','cancel') then
    raise exception 'Invalid order action' using errcode = '22023';
  end if;
  if p_action = 'cancel' and (clean_reason is null or length(clean_reason) > 240) then
    raise exception 'A cancellation reason of at most 240 characters is required' using errcode = '22023';
  end if;
  select b.session_id, s.table_key, b.status into target_session, target_table, current_status
    from zaqoota_orders.order_batches b
    join zaqoota_orders.dining_sessions s on s.id = b.session_id
    where b.id = p_batch and b.restaurant_id = p_restaurant for update of b;
  if target_session is null then return false; end if;
  if not zaqoota_service.can_manage(p_restaurant) and not exists (
      select 1 from zaqoota_service.staff_table_assignments a
      where a.restaurant_id = p_restaurant and a.table_key = target_table and a.user_id = actor
    ) then
    raise exception 'This table is not assigned to your account' using errcode = '42501';
  end if;

  if p_action = 'accept' and current_status = 'submitted' then
    update zaqoota_orders.order_batches set status = 'confirmed', confirmed_at = clock_timestamp(), confirmed_by = actor
      where id = p_batch and restaurant_id = p_restaurant and status = 'submitted';
    if found then insert into zaqoota_orders.activity_events(restaurant_id,session_id,batch_id,actor_user_id,action)
      values(p_restaurant,target_session,p_batch,actor,'accepted'); end if;
  elsif p_action = 'serve' and current_status = 'confirmed' then
    update zaqoota_orders.order_batches set status = 'served', served_at = clock_timestamp(), served_by = actor
      where id = p_batch and restaurant_id = p_restaurant and status = 'confirmed';
    if found then insert into zaqoota_orders.activity_events(restaurant_id,session_id,batch_id,actor_user_id,action)
      values(p_restaurant,target_session,p_batch,actor,'served'); end if;
  elsif p_action = 'cancel' and current_status in ('submitted','confirmed') then
    update zaqoota_orders.order_batches set status = 'cancelled', cancelled_at = clock_timestamp(), cancelled_by = actor,
      cancellation_reason = clean_reason
      where id = p_batch and restaurant_id = p_restaurant and status = current_status;
    if found then insert into zaqoota_orders.activity_events(restaurant_id,session_id,batch_id,actor_user_id,action,reason)
      values(p_restaurant,target_session,p_batch,actor,'cancelled',clean_reason); end if;
  else
    return false;
  end if;
  return found;
end;
$$;

create function public.close_table_order_session(p_restaurant uuid, p_session uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare table_label text;
begin
  if auth.uid() is null or not zaqoota_service.can_manage(p_restaurant) then
    raise exception 'Owner or manager access required' using errcode = '42501';
  end if;
  select s.table_key into table_label from zaqoota_orders.dining_sessions s
    where s.id = p_session and s.restaurant_id = p_restaurant and s.status = 'open' for update;
  if table_label is null then return false; end if;
  if exists (select 1 from zaqoota_orders.order_batches b where b.session_id = p_session and b.status in ('submitted','confirmed')) then
    raise exception 'Serve or cancel open orders before closing this table session' using errcode = '23514';
  end if;
  update zaqoota_orders.dining_sessions set status = 'closed', closed_at = clock_timestamp()
    where id = p_session and restaurant_id = p_restaurant and status = 'open';
  if found then insert into zaqoota_orders.activity_events(restaurant_id,session_id,actor_user_id,action)
    values(p_restaurant,p_session,auth.uid(),'session_closed'); end if;
  return found;
end;
$$;

revoke all on function zaqoota_orders.ensure_session(text,text,uuid), zaqoota_orders.batch_summary(uuid) from public, anon, authenticated;
revoke all on function public.open_table_order_session(text,text,uuid), public.get_customer_table_order(text,text,uuid),
  public.submit_table_order(text,text,uuid,uuid,jsonb), public.get_staff_order_queue(uuid),
  public.transition_table_order(uuid,uuid,text,text), public.close_table_order_session(uuid,uuid)
  from public, anon, authenticated;
grant execute on function public.open_table_order_session(text,text,uuid), public.get_customer_table_order(text,text,uuid),
  public.submit_table_order(text,text,uuid,uuid,jsonb) to anon, authenticated;
grant execute on function public.get_staff_order_queue(uuid), public.transition_table_order(uuid,uuid,text,text),
  public.close_table_order_session(uuid,uuid) to authenticated;

commit;
