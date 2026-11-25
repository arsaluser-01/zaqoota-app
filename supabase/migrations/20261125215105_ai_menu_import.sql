begin;
create schema zaqoota_menu_import;
revoke all on schema zaqoota_menu_import from public, anon, authenticated;

create table zaqoota_menu_import.settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  restaurant_daily integer not null default 3 check (restaurant_daily between 1 and 20),
  global_daily integer not null default 30 check (global_daily between 1 and 200)
);
insert into zaqoota_menu_import.settings default values;

create table zaqoota_menu_import.extractions (
  id uuid primary key default gen_random_uuid(),
  -- A restaurant deletion must not erase reservations that count toward the global limit.
  restaurant_id uuid not null,
  utc_day date not null,
  source_hash text not null check (source_hash ~ '^[a-f0-9]{64}$'),
  state text not null default 'pending' check (state in ('pending', 'done', 'failed')),
  items jsonb,
  model text,
  input_tokens integer check (input_tokens between 0 and 1000000),
  output_tokens integer check (output_tokens between 0 and 1000000),
  estimated_usd numeric generated always as ((input_tokens * 0.1 + output_tokens * 0.5) / 1000000) stored,
  unique (utc_day, restaurant_id, source_hash)
);
create table zaqoota_menu_import.commits (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  request_id uuid not null,
  input_hash bytea not null,
  result jsonb not null,
  primary key (restaurant_id, request_id)
);
alter table zaqoota_menu_import.settings enable row level security;
alter table zaqoota_menu_import.extractions enable row level security;
alter table zaqoota_menu_import.commits enable row level security;

create function zaqoota_menu_import.require_owner(p_restaurant uuid, p_user uuid)
returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from public.restaurant_members m where
    m.restaurant_id = p_restaurant and m.user_id = p_user and m.role::text = 'owner') then
    raise exception 'Restaurant owner access required' using errcode = '42501';
  end if;
end;
$$;
revoke all on function zaqoota_menu_import.require_owner(uuid, uuid) from public, anon, authenticated;

create function public.menu_import_available(p_restaurant uuid, p_user uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  perform zaqoota_menu_import.require_owner(p_restaurant, p_user);
  return (select enabled from zaqoota_menu_import.settings where singleton) is true;
end;
$$;

create function public.reserve_menu_import(p_restaurant uuid, p_user uuid, p_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  today date := (timezone('UTC', clock_timestamp()))::date;
  config zaqoota_menu_import.settings%rowtype;
  existing zaqoota_menu_import.extractions%rowtype;
  request_id uuid;
begin
  perform zaqoota_menu_import.require_owner(p_restaurant, p_user);
  select * into config from zaqoota_menu_import.settings where singleton for update;
  if not coalesce(config.enabled, false) then return jsonb_build_object('state', 'disabled'); end if;
  delete from zaqoota_menu_import.extractions where utc_day < today - 30;
  update zaqoota_menu_import.extractions set items = null where utc_day < today and items is not null;
  select * into existing from zaqoota_menu_import.extractions
    where utc_day = today and restaurant_id = p_restaurant and source_hash = p_hash;
  if found then
    return case when existing.state = 'done' then jsonb_build_object('state', 'cached', 'items', existing.items)
      else jsonb_build_object('state', 'duplicate') end;
  end if;
  if (select count(*) from zaqoota_menu_import.extractions where utc_day = today) >= config.global_daily
    or (select count(*) from zaqoota_menu_import.extractions where utc_day = today and restaurant_id = p_restaurant) >= config.restaurant_daily
  then return jsonb_build_object('state', 'limit'); end if;
  insert into zaqoota_menu_import.extractions (restaurant_id, utc_day, source_hash)
    values (p_restaurant, today, p_hash) returning id into request_id;
  return jsonb_build_object('state', 'reserved', 'id', request_id);
end;
$$;

create function public.finish_menu_import(p_id uuid, p_items jsonb, p_model text, p_input integer, p_output integer)
returns void language sql security definer set search_path = '' as $$
  update zaqoota_menu_import.extractions set
    state = case when p_items is null then 'failed' else 'done' end,
    items = p_items, model = p_model, input_tokens = p_input, output_tokens = p_output
  where id = p_id and state = 'pending';
$$;

create function zaqoota_menu_import.normalized(p_name text)
returns text language sql immutable strict set search_path = '' as $$
  select lower(regexp_replace(btrim(normalize(p_name, NFKC)), '[[:space:]]+', ' ', 'g'));
$$;
revoke all on function zaqoota_menu_import.normalized(text) from public, anon, authenticated;

create function public.commit_menu_import(p_restaurant uuid, p_request uuid, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  cached zaqoota_menu_import.commits%rowtype;
  row jsonb;
  target_category public.categories.id%type;
  category_name text;
  dish_name text;
  dish_price numeric;
  dish_description text;
  imported integer := 0;
  skipped integer := 0;
  category_count integer := 0;
  summary jsonb;
  digest bytea;
begin
  perform zaqoota_menu_import.require_owner(p_restaurant, auth.uid());
  if p_request is null or p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Invalid import data' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) not between 1 and 80 or octet_length(p_rows::text) > 220000 then
    raise exception 'Invalid import size' using errcode = '22023';
  end if;
  digest := sha256(convert_to(p_rows::text, 'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('menu_import:' || p_restaurant::text, 0));
  select * into cached from zaqoota_menu_import.commits
    where restaurant_id = p_restaurant and request_id = p_request;
  if found then
    if cached.input_hash <> digest then raise exception 'Import request already used' using errcode = '22023'; end if;
    return cached.result;
  end if;
  if not exists (select 1 from zaqoota_menu_import.settings where singleton and enabled) then
    raise exception 'Menu import is disabled' using errcode = '42501';
  end if;

  for row in select value from jsonb_array_elements(p_rows) loop
    category_name := btrim(row->>'category');
    dish_name := btrim(row->>'name');
    dish_description := concat_ws(E'\n\n', nullif(btrim(row->>'description'), ''),
      case when nullif(btrim(row->>'dietary'), '') is not null then 'Dietary information: ' || btrim(row->>'dietary') end);
    if jsonb_typeof(row->'category') is distinct from 'string'
      or jsonb_typeof(row->'name') is distinct from 'string'
      or length(category_name) not between 1 and 100 or length(dish_name) not between 1 and 120
      or coalesce(jsonb_typeof(row->'description'), 'null') not in ('null', 'string')
      or coalesce(jsonb_typeof(row->'dietary'), 'null') not in ('null', 'string')
      or coalesce(length(row->>'description'), 0) > 1000 or coalesce(length(row->>'dietary'), 0) > 240
      or jsonb_typeof(row->'price') is distinct from 'number' or row->>'currency' is distinct from 'PKR'
    then raise exception 'Invalid approved dish' using errcode = '22023'; end if;
    dish_price := (row->>'price')::numeric;
    if dish_price < 0 or dish_price > 10000000 or round(dish_price, 2) <> dish_price then
      raise exception 'Invalid approved price' using errcode = '22023';
    end if;

    select c.id into target_category from public.categories c where c.restaurant_id = p_restaurant
      and zaqoota_menu_import.normalized(c.name) = zaqoota_menu_import.normalized(category_name)
      order by c.sort_order, c.id limit 1;
    if not found then
      insert into public.categories(restaurant_id, name, sort_order)
      select p_restaurant, category_name, coalesce(max(sort_order) + 1, 0)
        from public.categories where restaurant_id = p_restaurant returning id into target_category;
      category_count := category_count + 1;
    end if;
    if exists (select 1 from public.menu_items i where i.restaurant_id = p_restaurant and i.category_id = target_category
      and zaqoota_menu_import.normalized(i.name) = zaqoota_menu_import.normalized(dish_name)) then
      skipped := skipped + 1;
      continue;
    end if;
    insert into public.menu_items (restaurant_id, category_id, name, description, price, sort_order, is_available, is_archived)
    select p_restaurant, target_category, dish_name, nullif(dish_description, ''), dish_price,
      coalesce(max(i.sort_order) + 1, 0), false, false
      from public.menu_items i where i.restaurant_id = p_restaurant;
    imported := imported + 1;
  end loop;
  summary := jsonb_build_object('imported', imported, 'skipped', skipped, 'categories', category_count);
  insert into zaqoota_menu_import.commits values (p_restaurant, p_request, digest, summary);
  return summary;
end;
$$;

revoke all on function public.menu_import_available(uuid, uuid), public.reserve_menu_import(uuid, uuid, text),
  public.finish_menu_import(uuid, jsonb, text, integer, integer), public.commit_menu_import(uuid, uuid, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.menu_import_available(uuid, uuid), public.reserve_menu_import(uuid, uuid, text),
  public.finish_menu_import(uuid, jsonb, text, integer, integer) to service_role;
grant execute on function public.commit_menu_import(uuid, uuid, jsonb) to authenticated;
commit;
