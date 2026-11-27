begin;
create schema zaqoota_offers;
revoke all on schema zaqoota_offers from public, anon, authenticated;

create table zaqoota_offers.offers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  title text not null check (length(title) between 1 and 100),
  badge text check (length(badge) <= 40),
  kind text not null check (kind in ('percent','fixed','bundle')),
  amount numeric(12,2) not null check (amount > 0 and (kind <> 'percent' or amount <= 100)),
  components jsonb not null,
  timezone text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  daily_from time,
  daily_until time,
  enabled boolean not null default false,
  archived boolean not null default false,
  check (starts_at is null or ends_at is null or starts_at < ends_at),
  check ((daily_from is null and daily_until is null) or
    (daily_from is not null and daily_until is not null and daily_from <> daily_until))
);
create index menu_offers_restaurant on zaqoota_offers.offers(restaurant_id);
alter table zaqoota_offers.offers enable row level security;
revoke all on zaqoota_offers.offers from public, anon, authenticated;

create function zaqoota_offers.require_owner(rid uuid)
returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from public.restaurant_members m where m.restaurant_id = rid
    and m.user_id = (select auth.uid()) and m.role::text = 'owner') then
    raise exception 'Restaurant owner access required' using errcode = '42501';
  end if;
end;
$$;

create function zaqoota_offers.scheduled(o zaqoota_offers.offers, at_time timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select o.enabled and not o.archived
    and (o.starts_at is null or at_time >= o.starts_at)
    and (o.ends_at is null or at_time < o.ends_at)
    and (o.daily_from is null or exists (
      select 1 from (values ((at_time at time zone o.timezone)::date), ((at_time at time zone o.timezone)::date-1)) days(local_day)
      where at_time >= (days.local_day + o.daily_from) at time zone o.timezone
        and at_time < (days.local_day + case when o.daily_from > o.daily_until then 1 else 0 end + o.daily_until) at time zone o.timezone
    ));
$$;

create function public.owner_menu_offers(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform zaqoota_offers.require_owner(p_restaurant);
  return (select coalesce(jsonb_agg(
    to_jsonb(o) - 'restaurant_id' - 'starts_at' - 'ends_at' || jsonb_build_object(
      'start_local', to_char(o.starts_at at time zone o.timezone, 'YYYY-MM-DD"T"HH24:MI'),
      'end_local', to_char(o.ends_at at time zone o.timezone, 'YYYY-MM-DD"T"HH24:MI'),
      'status', case when o.archived then 'Archived' when o.ends_at <= now() then 'Expired'
        when not o.enabled then 'Inactive' when zaqoota_offers.scheduled(o, now()) then 'Active' else 'Upcoming' end
    ) order by o.archived, o.title, o.id), '[]'::jsonb)
    from zaqoota_offers.offers o where o.restaurant_id = p_restaurant);
end;
$$;

create function public.save_menu_offer(p_restaurant uuid, p_id uuid, p_offer jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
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
      or (k <> 'bundle' and component->>'quantity' <> '1')
      or not exists (select 1 from public.menu_items m where m.restaurant_id = p_restaurant and m.id::text = component->>'id')
    then raise exception 'Invalid offer dish or quantity' using errcode = '22023'; end if;
  end loop;
  -- Rebuild the component objects to drop extraneous client data.
  select jsonb_agg(jsonb_build_object('id', c->>'id', 'quantity', (c->>'quantity')::integer) order by ord)
  into parts from jsonb_array_elements(parts) with ordinality as src(c, ord);
  select sum(round(m.price::numeric, 2) * (c->>'quantity')::integer) into regular
  from jsonb_array_elements(parts) c join public.menu_items m on m.id::text = c->>'id' and m.restaurant_id = p_restaurant;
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
$$;

create function public.change_menu_offer(p_restaurant uuid, p_id uuid, p_action text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform zaqoota_offers.require_owner(p_restaurant);
  if p_action is null or p_action not in ('enable','disable','archive') then
    raise exception 'Invalid offer action' using errcode = '22023';
  end if;
  update zaqoota_offers.offers set enabled = p_action = 'enable', archived = p_action = 'archive'
    where id = p_id and restaurant_id = p_restaurant and not archived;
  return found;
end;
$$;

create function zaqoota_offers.snapshot(rid uuid, at_time timestamptz)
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
    select e.id, coalesce(e.badge,'Offer') as title, m.id as dish_id, m.price as original,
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

create function public.get_menu_offers(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select zaqoota_offers.snapshot(r.id,statement_timestamp()) from public.restaurants r
  where r.public_code = p_code and r.is_published;
$$;

revoke all on all functions in schema zaqoota_offers from public, anon, authenticated;
revoke all on function public.get_menu_offers(text), public.owner_menu_offers(uuid), public.save_menu_offer(uuid,uuid,jsonb),
  public.change_menu_offer(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.get_menu_offers(text) to anon,authenticated;
grant execute on function public.owner_menu_offers(uuid), public.save_menu_offer(uuid,uuid,jsonb),
  public.change_menu_offer(uuid,uuid,text) to authenticated;
commit;
