begin;
-- Read-only selected-restaurant snapshot. No employee names, request contents,
-- review URL, loyalty balances, recommendation rules, or individual feedback.
create function zaqoota_support.guest_diagnostics(p_restaurant uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  checked_at timestamptz := statement_timestamp();
begin
  if auth.uid() is null or public.is_admin() is distinct from true then
    raise exception 'Operator MFA required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.restaurants r where r.id = p_restaurant) then
    raise exception 'Restaurant not found' using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'checked_at', checked_at,
    'loyalty_enabled', (select l.enabled from zaqoota_loyalty.programs l where l.restaurant_id = p_restaurant),
    'feedback_enabled', (select f.enabled from zaqoota_feedback.settings f where f.restaurant_id = p_restaurant),
    'review_link_configured', (select nullif(btrim(f.google_review_url),'') is not null from zaqoota_feedback.settings f where f.restaurant_id = p_restaurant),
    'recommendations_enabled', (select r.enabled from zaqoota_recommendations.settings r where r.restaurant_id = p_restaurant),
    'offers_switched_on', (select count(*) from zaqoota_offers.offers o where o.restaurant_id = p_restaurant and o.enabled and not o.archived)
  );
end $$;
revoke all on function zaqoota_support.guest_diagnostics(uuid) from public, anon, authenticated, service_role;
grant execute on function zaqoota_support.guest_diagnostics(uuid) to authenticated;

create function public.get_operator_guest_diagnostics(p_restaurant uuid)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select zaqoota_support.guest_diagnostics(p_restaurant);
$$;
revoke all on function public.get_operator_guest_diagnostics(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_operator_guest_diagnostics(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
