begin;
-- Extend the existing guarded report with counts only. No authorization or tenant changes.
create or replace function zaqoota_support.menu_diagnostics(p_restaurant uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  published boolean;
  service_enabled boolean;
  catalog jsonb;
begin
  if auth.uid() is null or public.is_admin() is distinct from true then
    raise exception 'Operator MFA required' using errcode = '42501';
  end if;
  select r.is_published into published from public.restaurants r where r.id = p_restaurant;
  if not found then
    raise exception 'Restaurant not found' using errcode = 'P0002';
  end if;
  select s.enabled into service_enabled
    from zaqoota_service.settings s where s.restaurant_id = p_restaurant;
  select jsonb_build_object(
    'active_menu_items', count(*),
    'items_without_configured_photo', count(*) filter (where
      not coalesce(d.poster_path ~ '[^[:space:]]', false) and not exists (
        select 1 from public.item_photos ip
        where ip.item_id = d.id and ip.restaurant_id = d.restaurant_id
          and ip.storage_path ~ '[^[:space:]]'
      )
    ),
    'items_using_original_name_in_urdu', count(*) filter (where
      not coalesce(d.name_ur ~ '[^[:space:]]', false)
    )
  ) into catalog
  from public.menu_items d
  where d.restaurant_id = p_restaurant and d.is_available and not d.is_archived;

  return catalog || jsonb_build_object(
    'checked_at', statement_timestamp(),
    'published', published,
    'table_service_configured', service_enabled,
    'configured_service_tables', (
      select count(*) from zaqoota_service.active_tables t where t.restaurant_id = p_restaurant
    ),
    'saved_menu_imports', (
      select count(*) from zaqoota_menu_import.commits c where c.restaurant_id = p_restaurant
    )
  );
end $$;
notify pgrst, 'reload schema';
commit;
