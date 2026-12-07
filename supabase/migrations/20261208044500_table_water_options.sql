begin;

create table zaqoota_service.water_options (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  complimentary boolean not null default false,
  bottled_item_id uuid references public.menu_items(id) on delete set null
);
alter table zaqoota_service.water_options enable row level security;
revoke all on zaqoota_service.water_options from public, anon, authenticated, service_role;

-- Before this release, every service-enabled table already offered unpriced water.
-- Preserve that existing entitlement; never infer a bottled item or turn on service.
insert into zaqoota_service.water_options(restaurant_id, complimentary)
select restaurant_id, true from zaqoota_service.settings where enabled
on conflict (restaurant_id) do nothing;

create function public.get_owner_water_options(p_restaurant uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform zaqoota_service.require_owner(p_restaurant);
  return jsonb_build_object(
    'complimentary', coalesce((select complimentary from zaqoota_service.water_options where restaurant_id=p_restaurant), false),
    'bottled_item_id', (select bottled_item_id from zaqoota_service.water_options where restaurant_id=p_restaurant));
end;
$$;

create function public.set_owner_water_options(p_restaurant uuid, p_complimentary boolean, p_bottled_item uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform zaqoota_service.require_owner(p_restaurant);
  if p_complimentary is null then raise exception 'Select a complimentary water setting' using errcode='22023'; end if;
  perform zaqoota_service.lock_restaurant(p_restaurant);
  if p_bottled_item is not null and not exists (
    select 1 from public.menu_items where id=p_bottled_item and restaurant_id=p_restaurant and not is_archived and is_available and price>0
  ) then raise exception 'Choose an available priced menu item in this restaurant' using errcode='22023'; end if;
  insert into zaqoota_service.water_options(restaurant_id, complimentary, bottled_item_id)
  values(p_restaurant, p_complimentary, p_bottled_item)
  on conflict(restaurant_id) do update set complimentary=excluded.complimentary, bottled_item_id=excluded.bottled_item_id;
  return jsonb_build_object('complimentary', p_complimentary, 'bottled_item_id', p_bottled_item);
end;
$$;

create function public.get_table_water_options(p_code text, p_table text) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce((select jsonb_build_object(
    'complimentary', w.complimentary and coalesce(zaqoota_service.active_context(p_code,p_table)=r.id,false),
    'bottled_item_id', case when i.id is not null then i.id end
  ) from public.restaurants r join zaqoota_service.water_options w on w.restaurant_id=r.id
  left join public.menu_items i on i.id=w.bottled_item_id and i.restaurant_id=r.id and not i.is_archived and i.is_available and i.price>0
  where r.public_code=p_code and r.is_published and length(p_code) between 1 and 128 and length(btrim(p_table)) between 1 and 64
  limit 1), jsonb_build_object('complimentary',false,'bottled_item_id',null));
$$;

-- Preserve the established submit behavior, limits and token handling. The public entry point only
-- adds water's explicit availability check; all other request types pass straight through.
alter function public.service_submit(text,text,text,uuid) set schema zaqoota_service;
revoke all on function zaqoota_service.service_submit(text,text,text,uuid) from public, anon, authenticated, service_role;
create function public.service_submit(p_code text, p_table text, p_kind text, p_token uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare rid uuid; original_receipt jsonb;
begin
  if p_kind='water' and p_token is not null then
    original_receipt := public.service_status(p_token);
    if original_receipt->>'kind'='water' then
      return jsonb_build_object('status','sent','receipt',original_receipt);
    end if;
    rid := zaqoota_service.active_context(p_code,p_table);
    if rid is null then return jsonb_build_object('status','unavailable'); end if;
    perform zaqoota_service.lock_restaurant(rid);
    if not exists(select 1 from zaqoota_service.water_options where restaurant_id=rid and complimentary) then
      return jsonb_build_object('status','unavailable');
    end if;
  end if;
  return zaqoota_service.service_submit(p_code,p_table,p_kind,p_token);
end;
$$;

revoke all on function public.get_owner_water_options(uuid), public.set_owner_water_options(uuid,boolean,uuid)
  from public, anon, service_role;
grant execute on function public.get_owner_water_options(uuid), public.set_owner_water_options(uuid,boolean,uuid)
  to authenticated;
revoke all on function public.get_table_water_options(text,text), public.service_submit(text,text,text,uuid)
  from public, service_role;
grant execute on function public.get_table_water_options(text,text), public.service_submit(text,text,text,uuid)
  to anon, authenticated;
commit;
