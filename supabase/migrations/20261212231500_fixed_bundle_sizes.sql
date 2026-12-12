-- Meal bundles capture fixed size IDs, not client-provided names or prices.
-- Existing unsized dishes keep their current behavior; old bundles with sized
-- dishes need an explicit owner choice before they can be offered again.
create function zaqoota_offers.resolve_bundle_size(p_price numeric, p_options jsonb, p_choice text)
returns table(unit_price numeric, variant text, variant_ur text)
language plpgsql immutable set search_path = '' as $$
declare
  options jsonb := coalesce(p_options, '[]'::jsonb);
  size_group jsonb;
  choice jsonb;
begin
  if not coalesce(zaqoota_menu_import.valid_order_options(options), false) then return; end if;
  if exists (select 1 from jsonb_array_elements(options) g
      where g->>'kind' = 'modifier' and (g->>'is_available')::boolean and (g->>'required')::boolean) then
    return;
  end if;
  select g into size_group from jsonb_array_elements(options) g
  where g->>'kind' = 'size' and (g->>'is_available')::boolean;
  if size_group is null then
    if p_choice is null then return query select round(p_price, 2), null::text, null::text; end if;
    return;
  end if;
  if p_choice is null then return; end if;
  select c into choice from jsonb_array_elements(size_group->'choices') c
  where c->>'id' = p_choice and (c->>'is_available')::boolean;
  if choice is not null then
    return query select round((choice->>'price_override')::numeric, 2),
      btrim(choice->>'name'), nullif(btrim(choice->>'name_ur'), '');
  end if;
end;
$$;
revoke all on function zaqoota_offers.resolve_bundle_size(numeric,jsonb,text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.save_menu_offer(p_restaurant uuid, p_id uuid, p_offer jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  label text := btrim(p_offer->>'title');
  badge_text text := nullif(btrim(p_offer->>'badge'), '');
  k text := p_offer->>'kind';
  value numeric := (p_offer->>'amount')::numeric;
  tz text := p_offer->>'timezone';
  parts jsonb := p_offer->'components';
  begins timestamptz;
  finishes timestamptz;
  from_time time := nullif(p_offer->>'daily_from', '')::time;
  until_time time := nullif(p_offer->>'daily_until', '')::time;
  turn_on boolean := coalesce((p_offer->>'enabled')::boolean, false);
  component jsonb;
  count_items integer;
  quoted_items integer;
  regular numeric;
  result uuid;
begin
  perform zaqoota_offers.require_owner(p_restaurant);
  if label is null or length(label) not between 1 and 100 or length(badge_text) > 40 or k is null or k not in ('percent','fixed','bundle')
    or value is null or value <= 0 or value > 10000000 or (k = 'percent' and value > 100)
    or value <> round(value, 2) or jsonb_typeof(parts) is distinct from 'array'
    or not exists (select 1 from pg_timezone_names where name = tz)
  then raise exception 'Invalid offer details' using errcode = '22023'; end if;
  if (p_offer->>'start_local' <> '' and p_offer->>'start_local' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$')
    or (p_offer->>'end_local' <> '' and p_offer->>'end_local' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$')
  then raise exception 'Invalid local date' using errcode = '22023'; end if;
  begins := nullif(p_offer->>'start_local', '')::timestamp at time zone tz;
  finishes := nullif(p_offer->>'end_local', '')::timestamp at time zone tz;
  if (begins is not null and to_char(begins at time zone tz, 'YYYY-MM-DD"T"HH24:MI') <> p_offer->>'start_local')
    or (finishes is not null and to_char(finishes at time zone tz, 'YYYY-MM-DD"T"HH24:MI') <> p_offer->>'end_local')
    or (begins is not null and finishes is not null and begins >= finishes)
    or ((from_time is null) <> (until_time is null)) or from_time = until_time
    or from_time = '24:00'::time or until_time = '24:00'::time
  then raise exception 'Invalid offer schedule' using errcode = '22023'; end if;
  count_items := jsonb_array_length(parts);
  if (k <> 'bundle' and count_items <> 1) or (k = 'bundle' and count_items not between 1 and 10)
    or (select count(distinct c->>'id') from jsonb_array_elements(parts) c) <> count_items
  then raise exception 'Invalid offer contents' using errcode = '22023'; end if;
  for component in select c from jsonb_array_elements(parts) c loop
    if jsonb_typeof(component->'quantity') is distinct from 'number'
      or component->>'quantity' !~ '^([1-9]|1[0-9]|20)$'
      or (k <> 'bundle' and (component->>'quantity' <> '1' or component ? 'size_choice_id'))
      or (component ? 'size_choice_id' and (jsonb_typeof(component->'size_choice_id') is distinct from 'string'
        or length(component->>'size_choice_id') not between 1 and 80))
      or not exists (select 1 from public.menu_items m where m.restaurant_id = p_restaurant and m.id::text = component->>'id')
    then raise exception 'Invalid offer dish or quantity' using errcode = '22023'; end if;
  end loop;
  -- Rebuild the component objects to drop extraneous client data.
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id', c->>'id', 'quantity', (c->>'quantity')::integer, 'size_choice_id', c->>'size_choice_id')) order by ord)
  into parts from jsonb_array_elements(parts) with ordinality as src(c, ord);
  if k = 'bundle' then
    select count(*), sum(size.unit_price * (c->>'quantity')::integer) into quoted_items, regular
    from jsonb_array_elements(parts) c join public.menu_items m on m.id::text = c->>'id' and m.restaurant_id = p_restaurant
    cross join lateral zaqoota_offers.resolve_bundle_size(m.price::numeric, m.order_options, c->>'size_choice_id') size;
    if quoted_items <> count_items then
      raise exception 'Choose an available size for each sized dish. Dishes with required extras cannot be added to a fixed bundle.' using errcode = '22023';
    end if;
  else
    select sum(round(m.price::numeric, 2) * (c->>'quantity')::integer) into regular
    from jsonb_array_elements(parts) c join public.menu_items m on m.id::text = c->>'id' and m.restaurant_id = p_restaurant;
  end if;
  if regular is null or regular <= 0 or (k = 'fixed' and value > regular) or (k = 'bundle' and value >= regular)
  then raise exception 'Offer must reduce the regular price' using errcode = '22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended('zaqoota_offers:' || p_restaurant::text, 0));
  if p_id is null then
    if (select count(*) from zaqoota_offers.offers where restaurant_id = p_restaurant and not archived) >= 100
    then raise exception 'Archive an offer before creating another' using errcode = '22023'; end if;
    insert into zaqoota_offers.offers(restaurant_id,title,badge,kind,amount,components,timezone,starts_at,ends_at,daily_from,daily_until,enabled)
      values(p_restaurant,label,badge_text,k,value,parts,tz,begins,finishes,from_time,until_time,turn_on) returning id into result;
  else
    update zaqoota_offers.offers set title=label,badge=badge_text,kind=k,amount=value,components=parts,timezone=tz,
      starts_at=begins,ends_at=finishes,daily_from=from_time,daily_until=until_time,enabled=turn_on
    where id=p_id and restaurant_id=p_restaurant and not archived returning id into result;
  end if;
  if result is null then raise exception 'Offer not found' using errcode = '42501'; end if;
  return result;
end;
$function$;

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
    select m.id::text as id, m.name, m.name_ur, m.order_options, m.poster_path, round(m.price::numeric,2) as price
    from public.menu_items m where m.restaurant_id = rid and m.is_available and not coalesce(m.is_archived,false) and m.price >= 0
  ), potential as (
    select e.id, e.title, e.kind, e.amount, m.id as dish_id, m.price as original,
      greatest(0, round(case when e.kind = 'percent' then m.price * (100-e.amount)/100 else m.price-e.amount end, 2)) as price
    from eligible e join menu m on m.id = e.components->0->>'id'
    where (e.kind = 'percent' or (e.kind = 'fixed' and e.amount <= m.price)) and e.kind <> 'bundle'
  ), discounts as (
    select distinct on (dish_id) * from potential where price < original order by dish_id, price, id
  ), bundle_quotes as (
    select e.id, e.title, e.badge, e.amount as price, sum(size.unit_price*q.qty) as original,
      sum(case
        when d.kind = 'percent' then round(size.unit_price * (100-d.amount) / 100, 2)
        when d.kind = 'fixed' then greatest(0, size.unit_price-d.amount)
        else size.unit_price
      end * q.qty) as separate,
      (array_agg(m.poster_path order by j.ord) filter (where m.poster_path is not null))[1] as poster_path,
      jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id',m.id, 'name', m.name || coalesce(' (' || size.variant || ')', ''),
        'name_ur', case when nullif(btrim(m.name_ur), '') is not null or size.variant_ur is not null
          then coalesce(nullif(btrim(m.name_ur), ''),m.name) || coalesce(' (' || coalesce(size.variant_ur,size.variant) || ')','')
          else null end,
        'size_choice_id',j.component->>'size_choice_id','quantity',q.qty)) order by j.ord) as contents
    from eligible e
    cross join lateral jsonb_array_elements(e.components) with ordinality as j(component,ord)
    cross join lateral (select (j.component->>'quantity')::integer as qty) q
    join menu m on m.id = j.component->>'id'
    cross join lateral zaqoota_offers.resolve_bundle_size(m.price,m.order_options,j.component->>'size_choice_id') size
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
