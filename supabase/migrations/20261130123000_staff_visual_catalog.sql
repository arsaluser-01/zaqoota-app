begin;

-- Keep staff ordering on the existing menu and central pricing path, while
-- returning the minimum catalog presentation data needed for fast selection.
create or replace function public.get_staff_order_catalog(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null or not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'currency', r.currency,
    'tables', coalesce((
      select jsonb_agg(t.table_key order by t.table_key)
      from zaqoota_service.active_tables t
      where t.restaurant_id = r.id and (
        zaqoota_service.can_manage(r.id) or exists (
          select 1 from zaqoota_service.staff_table_assignments a
          where a.restaurant_id = t.restaurant_id and a.table_key = t.table_key
            and a.user_id = (select auth.uid())
        )
      )
    ), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'name_ur', c.name_ur, 'sort_order', c.sort_order
      ) order by c.sort_order, c.name, c.id)
      from public.categories c where c.restaurant_id = r.id
        and exists (select 1 from public.menu_items m where m.restaurant_id = r.id and m.category_id = c.id
          and m.is_available and not coalesce(m.is_archived, false) and m.price >= 0)
    ), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'category_id', m.category_id, 'category_name', c.name,
        'name', m.name, 'name_ur', m.name_ur, 'description', m.description,
        'price', m.price, 'poster_path', m.poster_path,
        'order_options', coalesce(m.order_options, '[]'::jsonb)
      ) order by c.sort_order, m.sort_order, m.name, m.id)
      from public.menu_items m
      join public.categories c on c.id = m.category_id and c.restaurant_id = m.restaurant_id
      where m.restaurant_id = r.id and m.is_available and not coalesce(m.is_archived, false)
        and m.price >= 0
    ), '[]'::jsonb),
    'bundles', coalesce(zaqoota_offers.snapshot(r.id, clock_timestamp())->'bundles', '[]'::jsonb)
  ) into result
  from public.restaurants r where r.id = p_restaurant;

  if result is null then raise exception 'Restaurant not found' using errcode = '22023'; end if;
  return result;
end;
$$;

revoke all on function public.get_staff_order_catalog(uuid) from public, anon, authenticated;
grant execute on function public.get_staff_order_catalog(uuid) to authenticated;

commit;
