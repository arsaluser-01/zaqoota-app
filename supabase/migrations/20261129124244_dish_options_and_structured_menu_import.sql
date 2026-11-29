begin;

alter table public.menu_items
  add column order_options jsonb not null default '[]'::jsonb
    check (jsonb_typeof(order_options) = 'array' and jsonb_array_length(order_options) <= 12);

comment on column public.menu_items.order_options is
  'Restaurant-owned size and modifier groups; final selections and prices are validated by submit_table_order.';

create or replace function zaqoota_menu_import.valid_order_options(p_options jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  option_group jsonb;
  option_choice jsonb;
  group_count integer := 0;
  choice_count integer;
  available_count integer;
  min_count integer;
  max_count integer;
  size_count integer := 0;
  group_ids text[] := array[]::text[];
  choice_ids text[];
  kind text;
  group_enabled boolean;
  required_group boolean;
begin
  if p_options is null or jsonb_typeof(p_options) is distinct from 'array'
    or jsonb_array_length(p_options) > 12 then return false; end if;
  for option_group in select g.value from jsonb_array_elements(p_options) g(value) loop
    group_count := group_count + 1;
    if jsonb_typeof(option_group) is distinct from 'object'
      or coalesce(option_group->>'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      or jsonb_typeof(option_group->'name') is distinct from 'string'
      or length(btrim(option_group->>'name')) not between 1 and 80
      or (option_group->'name_ur' is not null and jsonb_typeof(option_group->'name_ur') not in ('null','string'))
      or coalesce(length(option_group->>'name_ur'), 0) > 120
      or jsonb_typeof(option_group->'kind') is distinct from 'string'
      or option_group->>'kind' not in ('size','modifier')
      or jsonb_typeof(option_group->'required') is distinct from 'boolean'
      or jsonb_typeof(option_group->'is_available') is distinct from 'boolean'
      or jsonb_typeof(option_group->'min_select') is distinct from 'number'
      or jsonb_typeof(option_group->'max_select') is distinct from 'number'
      or (option_group->>'min_select') !~ '^[0-9]+$'
      or (option_group->>'max_select') !~ '^[0-9]+$'
      or jsonb_typeof(option_group->'choices') is distinct from 'array'
      or jsonb_array_length(option_group->'choices') not between 1 and 24
      or option_group->>'id' = any(group_ids) then return false; end if;
    group_ids := array_append(group_ids, option_group->>'id');
    kind := option_group->>'kind';
    group_enabled := (option_group->>'is_available')::boolean;
    required_group := (option_group->>'required')::boolean;
    min_count := (option_group->>'min_select')::integer;
    max_count := (option_group->>'max_select')::integer;
    choice_count := jsonb_array_length(option_group->'choices');
    if min_count < 0 or max_count < 1 or min_count > max_count or max_count > choice_count
      or required_group <> (min_count > 0) then return false; end if;
    if kind = 'size' then
      size_count := size_count + 1;
      if size_count > 1 or not required_group or min_count <> 1 or max_count <> 1 then return false; end if;
    end if;
    available_count := 0;
    choice_ids := array[]::text[];
    for option_choice in select c.value from jsonb_array_elements(option_group->'choices') c(value) loop
      if jsonb_typeof(option_choice) is distinct from 'object'
        or coalesce(option_choice->>'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        or option_choice->>'id' = any(choice_ids)
        or jsonb_typeof(option_choice->'name') is distinct from 'string'
        or length(btrim(option_choice->>'name')) not between 1 and 80
        or (option_choice->'name_ur' is not null and jsonb_typeof(option_choice->'name_ur') not in ('null','string'))
        or coalesce(length(option_choice->>'name_ur'), 0) > 120
        or jsonb_typeof(option_choice->'is_available') is distinct from 'boolean' then return false; end if;
      choice_ids := array_append(choice_ids, option_choice->>'id');
      if kind = 'size' then
        if jsonb_typeof(option_choice->'price_override') is distinct from 'number'
          or (option_choice->>'price_override')::numeric < 0
          or (option_choice->>'price_override')::numeric > 10000000
          or round((option_choice->>'price_override')::numeric, 2) <> (option_choice->>'price_override')::numeric then return false; end if;
      else
        if jsonb_typeof(option_choice->'price_adjustment') is distinct from 'number'
          or (option_choice->>'price_adjustment')::numeric < 0
          or (option_choice->>'price_adjustment')::numeric > 10000000
          or round((option_choice->>'price_adjustment')::numeric, 2) <> (option_choice->>'price_adjustment')::numeric then return false; end if;
      end if;
      if (option_choice->>'is_available')::boolean then available_count := available_count + 1; end if;
    end loop;
    if group_enabled and available_count < min_count then return false; end if;
  end loop;
  return group_count <= 12;
exception when others then return false;
end;
$$;
revoke all on function zaqoota_menu_import.valid_order_options(jsonb) from public, anon, authenticated, service_role;

-- Expose the existing offer kind and fixed amount to the same client and
-- order-validation paths so a fixed deal stays fixed across dish sizes.
create or replace function zaqoota_offers.snapshot(rid uuid, at_time timestamptz)
returns jsonb language sql stable set search_path = '' as $$
  with candidates as (
    select o.*, (at_time at time zone o.timezone)::date as local_day
    from zaqoota_offers.offers o
    where o.restaurant_id = rid and o.enabled and not o.archived and (o.ends_at is null or o.ends_at > at_time)
  ), eligible as (
    select o.id, o.title, o.badge, o.kind, o.amount, o.components
    from zaqoota_offers.offers o join candidates c on c.id = o.id
    where zaqoota_offers.scheduled(o, at_time)
  ), menu as (
    select m.id::text as id, m.name, m.poster_path, round(m.price::numeric,2) as price
    from public.menu_items m where m.restaurant_id = rid and m.is_available and not coalesce(m.is_archived,false) and m.price >= 0
  ), potential as (
    select e.id, e.title, e.kind, e.amount, m.id as dish_id, m.price as original,
      greatest(0, round(case when e.kind = 'percent' then m.price * (100-e.amount)/100 else m.price-e.amount end, 2)) as price
    from eligible e join menu m on m.id = e.components->0->>'id'
    where (e.kind = 'percent' or (e.kind = 'fixed' and e.amount <= m.price)) and e.kind <> 'bundle'
  ), discounts as (
    select distinct on (dish_id) * from potential where price < original order by dish_id, price, id
  ), bundle_quotes as (
    select e.id, e.title, e.badge, e.amount as price, sum(m.price*q.qty) as original,
      sum(coalesce(d.price,m.price)*q.qty) as separate,
      (array_agg(m.poster_path order by j.ord) filter (where m.poster_path is not null))[1] as poster_path,
      jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'quantity',q.qty) order by j.ord) as contents
    from eligible e
    cross join lateral jsonb_array_elements(e.components) with ordinality as j(component,ord)
    cross join lateral (select (j.component->>'quantity')::integer as qty) q
    join menu m on m.id = j.component->>'id'
    left join discounts d on d.dish_id=m.id
    where e.kind = 'bundle'
    group by e.id,e.title,e.badge,e.amount,e.components
    having count(*) = jsonb_array_length(e.components)
  ), boundaries as (
    select boundary from candidates c cross join lateral (values
      (c.starts_at),(c.ends_at),((c.local_day+c.daily_from) at time zone c.timezone),
      ((c.local_day+c.daily_until) at time zone c.timezone),
      ((c.local_day+1+c.daily_from) at time zone c.timezone),((c.local_day+1+c.daily_until) at time zone c.timezone)
    ) as dates(boundary)
    where boundary > at_time and (c.ends_at is null or boundary <= c.ends_at)
      and (c.starts_at is null or boundary >= c.starts_at)
  )
  select jsonb_build_object('as_of',at_time,'refresh_at',(select min(boundary) from boundaries),
    'discounts',coalesce((select jsonb_agg(to_jsonb(d) order by d.title,d.id) from discounts d),'[]'::jsonb),
    'bundles',coalesce((select jsonb_agg(to_jsonb(b) order by b.title,b.id) from bundle_quotes b where b.price < b.separate),'[]'::jsonb));
$$;

-- The existing public menu function explicitly selects dish fields, so add the
-- option config only to its already publication/availability-filtered output.
create or replace function zaqoota_billing.original_public_menu(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'restaurant', jsonb_build_object(
      'name', r.name, 'logo_path', r.logo_path, 'currency', r.currency,
      'slogan', r.slogan, 'cover_path', r.cover_path, 'branding_mode', r.branding_mode
    ),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'name_ur', c.name_ur) order by c.sort_order)
      from public.categories c where c.restaurant_id = r.id
    ), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'category_id', i.category_id, 'name', i.name, 'name_ur', i.name_ur,
        'description', i.description, 'description_ur', i.description_ur,
        'price', i.price, 'poster_path', i.poster_path, 'ingredients', i.ingredients,
        'preparation_time_minutes', i.preparation_time_minutes, 'portion_size', i.portion_size,
        'order_options', coalesce(i.order_options, '[]'::jsonb),
        'glb_path', m.glb_path, 'usdz_path', m.usdz_path,
        'photos', coalesce((
          select jsonb_agg(jsonb_build_object('id', ip.id, 'storage_path', ip.storage_path, 'sort_order', ip.sort_order)
            order by ip.sort_order, ip.created_at, ip.id)
          from public.item_photos ip where ip.item_id = i.id and ip.restaurant_id = r.id
        ), '[]'::jsonb)
      ) order by i.sort_order, i.created_at, i.id)
      from public.menu_items i
      left join public.models m on m.id = i.active_model_id and m.review_status = 'approved'
        and m.restaurant_id = i.restaurant_id and m.item_id = i.id
      where i.restaurant_id = r.id and i.is_available and not i.is_archived
    ), '[]'::jsonb),
    'promotions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'title', p.title, 'subtitle', p.subtitle, 'image_path', p.image_path,
        'menu_item_id', p.menu_item_id, 'sort_order', p.sort_order
      ) order by p.sort_order, p.created_at, p.id)
      from public.promotions p
      left join public.menu_items pi on pi.id = p.menu_item_id and pi.restaurant_id = p.restaurant_id
      where p.restaurant_id = r.id and p.is_active
        and (p.menu_item_id is null or (pi.is_available and not pi.is_archived))
    ), '[]'::jsonb)
  )
  from public.restaurants r where r.public_code = p_code and r.is_published;
$$;

-- Reuse the existing owner-only, idempotent import transaction for both the
-- mock/AI review workflow and the guided structured JSON review workflow.
create or replace function public.commit_menu_import(p_restaurant uuid, p_request uuid, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  cached zaqoota_menu_import.commits%rowtype;
  row jsonb;
  target_category public.categories.id%type;
  category_name text;
  category_ur text;
  dish_name text;
  dish_name_ur text;
  dish_price numeric;
  dish_description text;
  dish_description_ur text;
  dish_options jsonb;
  structured boolean;
  imported integer := 0;
  skipped integer := 0;
  category_count integer := 0;
  summary jsonb;
  digest bytea;
begin
  perform zaqoota_menu_import.require_owner(p_restaurant, auth.uid());
  if p_request is null or p_rows is null or jsonb_typeof(p_rows) <> 'array'
    or jsonb_array_length(p_rows) not between 1 and 80 or octet_length(p_rows::text) > 220000 then
    raise exception 'Invalid import data' using errcode = '22023';
  end if;
  structured := coalesce(p_rows->0->>'import_source' = 'structured', false);
  digest := sha256(convert_to(p_rows::text, 'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('menu_import:' || p_restaurant::text, 0));
  select * into cached from zaqoota_menu_import.commits
    where restaurant_id = p_restaurant and request_id = p_request;
  if found then
    if cached.input_hash <> digest then raise exception 'Import request already used' using errcode = '22023'; end if;
    return cached.result;
  end if;
  if not structured and not exists (select 1 from zaqoota_menu_import.settings where singleton and enabled) then
    raise exception 'Menu import is disabled' using errcode = '42501';
  end if;

  for row in select value from jsonb_array_elements(p_rows) loop
    if (row->>'import_source' is not null and row->>'import_source' <> 'structured')
      or (structured and row->>'import_source' is distinct from 'structured') then
      raise exception 'Invalid import source' using errcode = '22023';
    end if;
    category_name := btrim(row->>'category');
    category_ur := nullif(btrim(row->>'category_ur'), '');
    dish_name := btrim(row->>'name');
    dish_name_ur := nullif(btrim(row->>'name_ur'), '');
    dish_description := concat_ws(E'\n\n', nullif(btrim(row->>'description'), ''),
      case when nullif(btrim(row->>'dietary'), '') is not null then 'Dietary information: ' || btrim(row->>'dietary') end);
    dish_description_ur := nullif(btrim(row->>'description_ur'), '');
    dish_options := coalesce(row->'order_options', '[]'::jsonb);
    if jsonb_typeof(row) is distinct from 'object'
      or jsonb_typeof(row->'category') is distinct from 'string'
      or jsonb_typeof(row->'name') is distinct from 'string'
      or length(category_name) not between 1 and 100 or length(dish_name) not between 1 and 120
      or coalesce(jsonb_typeof(row->'category_ur'), 'null') not in ('null','string') or coalesce(length(row->>'category_ur'),0)>120
      or coalesce(jsonb_typeof(row->'name_ur'), 'null') not in ('null','string') or coalesce(length(row->>'name_ur'),0)>120
      or coalesce(jsonb_typeof(row->'description'), 'null') not in ('null','string')
      or coalesce(jsonb_typeof(row->'description_ur'), 'null') not in ('null','string')
      or coalesce(jsonb_typeof(row->'dietary'), 'null') not in ('null','string')
      or coalesce(length(row->>'description'), 0) > 1000 or coalesce(length(row->>'description_ur'),0)>1000
      or coalesce(length(row->>'dietary'), 0) > 240
      or jsonb_typeof(row->'price') is distinct from 'number' or row->>'currency' is distinct from 'PKR'
      or not zaqoota_menu_import.valid_order_options(dish_options) then
      raise exception 'Invalid approved dish or options' using errcode = '22023';
    end if;
    dish_price := (row->>'price')::numeric;
    if dish_price < 0 or dish_price > 10000000 or round(dish_price, 2) <> dish_price then
      raise exception 'Invalid approved price' using errcode = '22023';
    end if;

    select c.id into target_category from public.categories c where c.restaurant_id = p_restaurant
      and zaqoota_menu_import.normalized(c.name) = zaqoota_menu_import.normalized(category_name)
      order by c.sort_order, c.id limit 1;
    if not found then
      insert into public.categories(restaurant_id, name, name_ur, sort_order)
      select p_restaurant, category_name, category_ur, coalesce(max(sort_order) + 1, 0)
        from public.categories where restaurant_id = p_restaurant returning id into target_category;
      category_count := category_count + 1;
    elsif category_ur is not null then
      update public.categories set name_ur = category_ur
        where id = target_category and restaurant_id = p_restaurant and name_ur is null;
    end if;
    if exists (select 1 from public.menu_items i where i.restaurant_id = p_restaurant and i.category_id = target_category
      and zaqoota_menu_import.normalized(i.name) = zaqoota_menu_import.normalized(dish_name)) then
      skipped := skipped + 1;
      continue;
    end if;
    insert into public.menu_items (restaurant_id, category_id, name, name_ur, description, description_ur,
      price, order_options, sort_order, is_available, is_archived)
    select p_restaurant, target_category, dish_name, dish_name_ur, nullif(dish_description, ''), dish_description_ur,
      dish_price, dish_options, coalesce(max(i.sort_order) + 1, 0), false, false
      from public.menu_items i where i.restaurant_id = p_restaurant;
    imported := imported + 1;
  end loop;
  summary := jsonb_build_object('imported', imported, 'skipped', skipped, 'categories', category_count);
  insert into zaqoota_menu_import.commits values (p_restaurant, p_request, digest, summary);
  return summary;
end;
$$;

create or replace function public.submit_table_order(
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

revoke all on function public.submit_table_order(text,text,uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.submit_table_order(text,text,uuid,uuid,jsonb) to anon, authenticated;
revoke all on function public.commit_menu_import(uuid,uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.commit_menu_import(uuid,uuid,jsonb) to authenticated;

commit;
