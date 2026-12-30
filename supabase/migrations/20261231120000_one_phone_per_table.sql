-- One guest phone orders for each open table visit: the first phone that sends an order.
-- Other phones can read the menu, but cannot see that visit or add to it until it closes,
-- or until an owner or manager releases the table to a new phone. Staff orders do not take the guest's place.
begin;
set local lock_timeout = '3s';

do $guard$
declare expected record;
begin
  for expected in select * from (values
    ('zaqoota_orders.ensure_session(text,text,uuid)', '2ddfcf02fd3420097f8b6312e879be85ed6d23cab2656de86bb30e692fdb53c4'),
    ('public.connect_table_order_session(text,text,uuid)', 'aaa957294f737489d397f4a0af8be6a6b1d7da23634e198e051dfc7a1b12afa5'),
    ('public.get_customer_table_order(text,text,uuid)', 'ac8ef17622bd46259a00e2a72bd3f5efa3e2e763ac08e51729194e5577f88ade'),
    ('public.submit_staff_table_order(uuid,text,uuid,uuid,jsonb)', '637ff8ce54a22fef0387e28ca3ff28a31901bb49f992526a8b2c8ff312a337dc')
  ) f(signature, hash) loop
    if encode(sha256(convert_to(pg_get_functiondef(expected.signature::regprocedure), 'UTF8')), 'hex') is distinct from expected.hash then
      raise exception 'Unexpected definition of %; migration stopped', expected.signature;
    end if;
  end loop;
end;
$guard$;

alter table zaqoota_orders.session_access
  add column is_staff boolean not null default false,
  add column released_at timestamptz;

-- The older join function gave access before any order was sent. Such access must not hold a table.
delete from zaqoota_orders.session_access a
  where not exists (select 1 from zaqoota_orders.order_batches b where b.session_id = a.session_id);
drop function public.open_table_order_session(text,text,uuid);

-- Called only while an order is being placed. Returns null when this phone may not order at the table.
create or replace function zaqoota_orders.ensure_session(p_code text, p_table text, p_access_token uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  session_key uuid;
  table_label text := btrim(p_table);
  token_digest bytea;
  by_staff boolean;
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

  -- One order at a time per table, so two phones cannot both become the first.
  perform pg_advisory_xact_lock(hashtextextended('zaqoota_orders:' || rid::text || ':' || table_label, 0));
  select s.id into session_key from zaqoota_orders.dining_sessions s
    where s.restaurant_id = rid and s.table_key = table_label and s.status = 'open' for update;
  if session_key is null then
    insert into zaqoota_orders.dining_sessions(restaurant_id, table_key)
      values (rid, table_label) returning id into session_key;
  end if;

  token_digest := sha256(uuid_send(p_access_token));
  by_staff := coalesce(current_setting('zaqoota.staff_order_restaurant', true) = rid::text, false)
    and zaqoota_service.can_work(rid);
  if by_staff then
    insert into zaqoota_orders.session_access(session_id, token_hash, is_staff) values (session_key, token_digest, true)
      on conflict (session_id, token_hash) do update set is_staff = true, released_at = null;
    return session_key;
  end if;

  if exists (select 1 from zaqoota_orders.session_access a
      where a.session_id = session_key and a.token_hash = token_digest and a.released_at is null) then
    return session_key;
  end if;
  -- Another phone has the table, or this phone was released from it.
  if exists (select 1 from zaqoota_orders.session_access a
      where a.session_id = session_key and ((not a.is_staff and a.released_at is null) or a.token_hash = token_digest)) then
    return null;
  end if;
  insert into zaqoota_orders.session_access(session_id, token_hash) values (session_key, token_digest);
  return session_key;
end;
$$;

-- Reads only. Opening a cart neither takes a table nor shows an order that another phone or staff sent.
create or replace function public.connect_table_order_session(p_code text, p_table text, p_access_token uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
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

  select s.id into session_key from zaqoota_orders.dining_sessions s
    where s.restaurant_id = rid and s.table_key = table_label and s.status = 'open';
  token_digest := sha256(uuid_send(p_access_token));
  if exists (select 1 from zaqoota_orders.session_access a
      where a.session_id = session_key and a.token_hash = token_digest and a.released_at is null) then
    return jsonb_build_object('status', 'ready', 'session_id', session_key, 'table_key', table_label);
  end if;
  if exists (select 1 from zaqoota_orders.session_access a
      where a.session_id = session_key and ((not a.is_staff and a.released_at is null) or a.token_hash = token_digest)) then
    return jsonb_build_object('status', 'in_use', 'table_key', table_label);
  end if;
  return jsonb_build_object('status', 'ready', 'table_key', table_label);
end;
$$;

-- Two one-line changes to checked definitions: a released phone no longer reads the visit (which also covers
-- its bill and feedback), and staff orders are marked for this transaction only.
do $edit$
declare
  edit record;
  definition text;
begin
  for edit in select * from (values
    ('public.get_customer_table_order(text,text,uuid)',
      'a.token_hash = token_digest', 'a.token_hash = token_digest and a.released_at is null'),
    ('public.submit_staff_table_order(uuid,text,uuid,uuid,jsonb)',
      'result := public.submit_table_order(',
      'perform set_config(''zaqoota.staff_order_restaurant'', p_restaurant::text, true);' || chr(10) || '  result := public.submit_table_order(')
  ) e(signature, old_text, new_text) loop
    definition := pg_get_functiondef(edit.signature::regprocedure);
    if (length(definition) - length(replace(definition, edit.old_text, ''))) <> length(edit.old_text) then
      raise exception 'Expected one place to change in %; migration stopped', edit.signature;
    end if;
    execute replace(definition, edit.old_text, edit.new_text);
  end loop;
end;
$edit$;

-- For a phone that is lost, empty or gone, or a stranger who ordered first. The visit and its bill continue.
create function public.allow_new_table_phone(p_restaurant uuid, p_session uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not zaqoota_service.can_manage(p_restaurant) then
    raise exception 'Manager access required' using errcode = '42501';
  end if;
  perform 1 from zaqoota_orders.dining_sessions s
    where s.id = p_session and s.restaurant_id = p_restaurant and s.status = 'open' for update;
  if not found then return false; end if;
  update zaqoota_orders.session_access set released_at = clock_timestamp()
    where session_id = p_session and not is_staff and released_at is null;
  return found;
end;
$$;
revoke all on function public.allow_new_table_phone(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.allow_new_table_phone(uuid,uuid) to authenticated;

commit;
