begin;

create schema if not exists foodlantern_category_placements;

create table foodlantern_category_placements.links (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  item_id uuid not null references public.menu_items(id) on delete cascade,
  primary key (restaurant_id, category_id, item_id)
);
create index category_placement_category on foodlantern_category_placements.links(category_id);
create index category_placement_item on foodlantern_category_placements.links(item_id);
alter table foodlantern_category_placements.links enable row level security;
revoke all on schema foodlantern_category_placements from public, anon, authenticated;
revoke all on table foodlantern_category_placements.links from public, anon, authenticated;

create function public.foodlantern_owner_category_placements(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.restaurant_members
    where restaurant_id=p_restaurant and user_id=auth.uid() and role::text='owner'
  ) then raise exception 'Restaurant owner access required' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('category_id', l.category_id, 'item_id', l.item_id)
    order by l.category_id, l.item_id)
    from foodlantern_category_placements.links l
    join public.categories c on c.id=l.category_id and c.restaurant_id=l.restaurant_id
    join public.menu_items i on i.id=l.item_id and i.restaurant_id=l.restaurant_id
    where l.restaurant_id=p_restaurant and i.category_id is distinct from l.category_id),'[]'::jsonb);
end;
$$;

create function public.foodlantern_set_category_placement(p_restaurant uuid, p_category uuid, p_item uuid, p_add boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item public.menu_items%rowtype;
begin
  if auth.uid() is null or not exists (
    select 1 from public.restaurant_members
    where restaurant_id=p_restaurant and user_id=auth.uid() and role::text='owner'
  ) then raise exception 'Restaurant owner access required' using errcode='42501'; end if;
  if p_add is null then raise exception 'Choose add or remove' using errcode='22023'; end if;
  perform 1 from public.categories where id=p_category and restaurant_id=p_restaurant for share;
  if not found then raise exception 'Category unavailable for this restaurant' using errcode='22023'; end if;
  select * into item from public.menu_items where id=p_item and restaurant_id=p_restaurant for share;
  if not found then raise exception 'Dish unavailable for this restaurant' using errcode='22023'; end if;
  if p_add then
    if item.is_archived is true or item.category_id is not distinct from p_category then
      raise exception 'Choose an existing, non-archived dish from a different category' using errcode='22023';
    end if;
    insert into foodlantern_category_placements.links(restaurant_id, category_id, item_id)
    values(p_restaurant,p_category,p_item) on conflict do nothing;
  else
    delete from foodlantern_category_placements.links
    where restaurant_id=p_restaurant and category_id=p_category and item_id=p_item;
  end if;
  return jsonb_build_object('category_id',p_category,'item_id',p_item,'added',p_add);
end;
$$;

-- Reuse the established publication gate and never widen the set of guest-visible dishes or categories.
create function public.foodlantern_public_menu_with_placements(p_code text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare menu jsonb; placements jsonb; venue uuid;
begin
  menu:=public.get_multilingual_menu(p_code)::jsonb;
  if menu is null or jsonb_typeof(menu->'items') is distinct from 'array'
    or jsonb_typeof(menu->'categories') is distinct from 'array' then return menu; end if;
  select r.id into venue from public.restaurants r where r.public_code=p_code and r.is_published;
  if not exists(select 1 from foodlantern_category_placements.links where restaurant_id=venue) then return menu; end if;
  select coalesce(jsonb_agg(jsonb_build_object('category_id',l.category_id,'item_id',l.item_id)
    order by l.category_id,l.item_id),'[]'::jsonb) into placements
  from foodlantern_category_placements.links l
  join public.categories c on c.id=l.category_id and c.restaurant_id=l.restaurant_id
  join public.menu_items i on i.id=l.item_id and i.restaurant_id=l.restaurant_id
  where l.restaurant_id=venue and i.category_id is distinct from l.category_id and i.is_archived is not true
  and exists(select 1 from jsonb_array_elements(menu->'categories') c where c->>'id'=l.category_id::text)
  and exists(select 1 from jsonb_array_elements(menu->'items') m where m->>'id'=l.item_id::text);
  return jsonb_set(menu,'{category_placements}',placements);
end;
$$;
revoke all on function public.foodlantern_owner_category_placements(uuid) from public,anon,authenticated,service_role;
revoke all on function public.foodlantern_set_category_placement(uuid,uuid,uuid,boolean) from public,anon,authenticated,service_role;
revoke all on function public.foodlantern_public_menu_with_placements(text) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_owner_category_placements(uuid),public.foodlantern_set_category_placement(uuid,uuid,uuid,boolean) to authenticated;
grant execute on function public.foodlantern_public_menu_with_placements(text) to anon,authenticated;
commit;
