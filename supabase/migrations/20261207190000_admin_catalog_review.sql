-- Read-only review of the diner-facing catalog. Never return storage paths.
create function zaqoota_support.catalog_review(p_restaurant uuid, p_search text, p_offset integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r record;
begin
  if auth.uid() is null or public.is_admin() is distinct from true then
    raise exception 'Operator MFA required' using errcode = '42501';
  end if;
  if p_restaurant is null or p_search is null or length(p_search) > 100 or p_offset is null
      or p_offset < 0 or p_offset > 100000 or p_offset % 25 <> 0 then
    raise exception 'Invalid catalog filters' using errcode = '22023';
  end if;
  select t.is_published, t.public_code, t.currency into r from public.restaurants t where t.id = p_restaurant;
  if not found then raise exception 'Restaurant not found' using errcode = 'P0002'; end if;
  if r.is_published is distinct from true then
    return jsonb_build_object('restaurant_id', p_restaurant, 'published', false, 'total', 0, 'rows', '[]'::jsonb);
  end if;
  return (
    with matching as materialized (
      select i.id, i.name, i.name_ur, i.description, i.description_ur, i.price,
        i.poster_path, i.ar_enabled, i.active_model_id
      from public.menu_items i
      where i.restaurant_id = p_restaurant and i.is_available and not i.is_archived
        and (btrim(p_search) = '' or position(lower(btrim(p_search)) in lower(coalesce(i.name, ''))) > 0
          or position(lower(btrim(p_search)) in lower(coalesce(i.name_ur, ''))) > 0
          or position(lower(btrim(p_search)) in lower(coalesce(i.description, ''))) > 0
          or position(lower(btrim(p_search)) in lower(coalesce(i.description_ur, ''))) > 0)
    ), current_page as materialized (
      select * from matching order by lower(name), id offset p_offset limit 25
    )
    select jsonb_build_object(
      'restaurant_id', p_restaurant, 'published', true, 'public_code', r.public_code, 'currency', r.currency,
      'total', (select count(*) from matching),
      'rows', coalesce((select jsonb_agg(jsonb_build_object(
        'id', i.id, 'name', i.name, 'name_ur', i.name_ur,
        'description', i.description, 'description_ur', i.description_ur, 'price', i.price,
        'has_poster', coalesce(i.poster_path ~ '[^[:space:]]', false),
        'photo_count', (select count(*) from public.item_photos f where
          f.restaurant_id = p_restaurant and f.item_id = i.id and f.storage_path ~ '[^[:space:]]'),
        'ar', case when i.ar_enabled is distinct from true then 'off'
          when exists (select 1 from public.models m where m.id = i.active_model_id
            and m.restaurant_id = p_restaurant and m.item_id = i.id and m.review_status = 'approved') then 'approved'
          else 'unlinked' end
      ) order by lower(i.name), i.id) from current_page i), '[]'::jsonb)
    )
  );
end;
$$;

create function public.get_operator_catalog_review(p_restaurant uuid, p_search text, p_offset integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select zaqoota_support.catalog_review(p_restaurant, p_search, p_offset);
$$;

revoke all on function zaqoota_support.catalog_review(uuid,text,integer) from public, anon, service_role;
revoke all on function public.get_operator_catalog_review(uuid,text,integer) from public, anon, service_role;
grant execute on function zaqoota_support.catalog_review(uuid,text,integer) to authenticated;
grant execute on function public.get_operator_catalog_review(uuid,text,integer) to authenticated;
