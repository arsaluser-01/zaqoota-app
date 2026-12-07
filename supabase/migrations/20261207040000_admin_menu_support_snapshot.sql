begin;

-- Keep the aggregate read behind the existing operator/MFA gate. No raw rows,
-- customer details, table labels, import contents, or write privileges.
create schema if not exists zaqoota_support;
revoke all on schema zaqoota_support from public, anon, authenticated, service_role;
grant usage on schema zaqoota_support to authenticated;

create function zaqoota_support.menu_diagnostics(p_restaurant uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  published boolean;
  service_enabled boolean;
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
  return jsonb_build_object(
    'checked_at', statement_timestamp(),
    'published', published,
    'table_service_configured', service_enabled,
    'configured_service_tables', (
      select count(*) from zaqoota_service.active_tables t where t.restaurant_id = p_restaurant
    ),
    'active_menu_items', (
      select count(*) from public.menu_items d where d.restaurant_id = p_restaurant
        and d.is_available and not d.is_archived
    ),
    'saved_menu_imports', (
      select count(*) from zaqoota_menu_import.commits c where c.restaurant_id = p_restaurant
    )
  );
end $$;

revoke all on function zaqoota_support.menu_diagnostics(uuid) from public, anon, authenticated, service_role;
grant execute on function zaqoota_support.menu_diagnostics(uuid) to authenticated;

create function public.get_operator_menu_diagnostics(p_restaurant uuid)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select zaqoota_support.menu_diagnostics(p_restaurant);
$$;
revoke all on function public.get_operator_menu_diagnostics(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_operator_menu_diagnostics(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
