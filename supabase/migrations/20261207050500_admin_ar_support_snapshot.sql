begin;
-- Count linked approvals only. No model identifiers, paths, media or tenant edits.
create function zaqoota_support.ar_diagnostics(p_restaurant uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() is distinct from true then
    raise exception 'Operator MFA required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.restaurants r where r.id = p_restaurant) then
    raise exception 'Restaurant not found' using errcode = 'P0002';
  end if;

  return (
    select jsonb_build_object(
      'checked_at', statement_timestamp(),
      'ar_switched_on', count(*),
      'approved_active_models', count(m.id)
    )
    from public.menu_items i
    left join public.models m on m.id = i.active_model_id
      and m.restaurant_id = i.restaurant_id
      and m.item_id = i.id
      and m.review_status = 'approved'
    where i.restaurant_id = p_restaurant
      and i.is_available and not i.is_archived and i.ar_enabled
  );
end $$;
revoke all on function zaqoota_support.ar_diagnostics(uuid) from public, anon, authenticated, service_role;
grant execute on function zaqoota_support.ar_diagnostics(uuid) to authenticated;

create function public.get_operator_ar_diagnostics(p_restaurant uuid)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select zaqoota_support.ar_diagnostics(p_restaurant);
$$;
revoke all on function public.get_operator_ar_diagnostics(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_operator_ar_diagnostics(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
