-- Read-only, bounded owner reporting. Existing table RLS remains authoritative.
create function public.get_owner_analytics(p_restaurant uuid, p_days integer default 7)
returns jsonb
language plpgsql stable security invoker
set search_path = ''
as $$
declare
  today date := (now() at time zone 'UTC')::date;
  first_day date;
  report jsonb;
begin
  if p_days is null or p_days not in (7, 30) then
    raise exception 'Reporting period must be 7 or 30 days' using errcode = '22023';
  end if;
  if (select auth.uid()) is null or p_restaurant is null or
     not (public.is_member(p_restaurant) or public.is_admin()) then
    raise exception 'Restaurant analytics access denied' using errcode = '42501';
  end if;
  first_day := today - (p_days - 1);
  with recent as materialized (
    select e.event_type, e.item_id, (e.created_at at time zone 'UTC')::date as day
    from public.menu_events e
    where e.restaurant_id = p_restaurant
      and e.created_at >= (first_day::timestamp at time zone 'UTC')
      and e.created_at <= now()
  ), per_day as (
    select day,
      count(*) filter (where event_type = 'menu_open') as menu_open,
      count(*) filter (where event_type = 'item_view') as item_view,
      count(*) filter (where event_type = 'ar_start') as ar_start,
      count(*) filter (where event_type = 'ar_failed') as ar_failed
    from recent group by day
  ), days as (
    select first_day + n as date,
      coalesce(d.menu_open, 0) as menu_open, coalesce(d.item_view, 0) as item_view,
      coalesce(d.ar_start, 0) as ar_start, coalesce(d.ar_failed, 0) as ar_failed
    from pg_catalog.generate_series(0, p_days - 1) n
    left join per_day d on d.day = first_day + n
  ), dishes as (
    select m.id as item_id, coalesce(nullif(btrim(m.name), ''), 'Unavailable or deleted dish') as name,
      count(*) as views
    from recent r left join public.menu_items m
      on m.id = r.item_id and m.restaurant_id = p_restaurant
    where r.event_type = 'item_view'
    group by m.id, m.name
  ), top_dishes as (
    select * from dishes order by views desc, name, item_id nulls last limit 10
  )
  select jsonb_build_object(
    'restaurant_id', p_restaurant, 'days', p_days,
    'start_date', first_day, 'end_date', today, 'generated_at', now(), 'time_zone', 'UTC',
    'totals', (select jsonb_build_object('menu_open', sum(menu_open), 'item_view', sum(item_view),
      'ar_start', sum(ar_start), 'ar_failed', sum(ar_failed)) from days),
    'daily', (select jsonb_agg(to_jsonb(d) order by d.date) from days d),
    'popular_dishes', coalesce((select jsonb_agg(to_jsonb(t) order by views desc, name, item_id nulls last) from top_dishes t), '[]'::jsonb),
    'unattributed_dish_views', coalesce((select sum(views) from dishes where item_id is null), 0)
  ) into report;
  return report;
end;
$$;
revoke all on function public.get_owner_analytics(uuid, integer) from public, anon;
grant execute on function public.get_owner_analytics(uuid, integer) to authenticated;
comment on function public.get_owner_analytics(uuid, integer) is
  'Owner-only 7/30 UTC calendar-day aggregates of retained events; repeats count, incomplete tracking, no sales or placement inference.';
