alter table public.categories
  add column name_ur text check (char_length(name_ur) <= 120);

alter table public.menu_items
  add column name_ur text check (char_length(name_ur) <= 120),
  add column description_ur text check (char_length(description_ur) <= 1000);

-- The existing menu RPC decides what is public, including entitlement and AR.
-- Attach translations only to rows in that response and the same restaurant.
create function public.get_multilingual_menu(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  menu jsonb := public.get_public_menu(p_code);
  restaurant_id_for_menu uuid;
begin
  if menu is null or jsonb_typeof(menu->'restaurant') is distinct from 'object' then
    return menu;
  end if;

  select id into restaurant_id_for_menu
  from public.restaurants
  where public_code = p_code and is_published;

  menu := jsonb_set(menu, '{categories}', coalesce((
    select jsonb_agg(entry.value || jsonb_strip_nulls(jsonb_build_object(
      'name_ur', nullif(btrim(category.name_ur), '')
    )) order by entry.position)
    from jsonb_array_elements(menu->'categories') with ordinality as entry(value, position)
    left join public.categories category
      on category.id = (entry.value->>'id')::uuid
      and category.restaurant_id = restaurant_id_for_menu
  ), '[]'::jsonb));

  return jsonb_set(menu, '{items}', coalesce((
    select jsonb_agg(entry.value || jsonb_strip_nulls(jsonb_build_object(
      'name_ur', nullif(btrim(item.name_ur), ''),
      'description_ur', nullif(btrim(item.description_ur), '')
    )) order by entry.position)
    from jsonb_array_elements(menu->'items') with ordinality as entry(value, position)
    left join public.menu_items item
      on item.id = (entry.value->>'id')::uuid
      and item.restaurant_id = restaurant_id_for_menu
  ), '[]'::jsonb));
end;
$$;

revoke all on function public.get_multilingual_menu(text) from public;
grant execute on function public.get_multilingual_menu(text) to anon, authenticated;
