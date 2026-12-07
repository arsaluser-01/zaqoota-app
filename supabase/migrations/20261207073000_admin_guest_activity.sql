begin;
-- Selected-restaurant aggregate counts only: no event rows, identifiers or visits inferred.
create function zaqoota_support.guest_activity(p_restaurant uuid)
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
      'menu_opens', count(*) filter (where e.event_type = 'menu_open'),
      'dish_views', count(*) filter (where e.event_type = 'item_view'),
      'ar_starts', count(*) filter (where e.event_type = 'ar_start'),
      'ar_failures', count(*) filter (where e.event_type = 'ar_failed')
    )
    from public.menu_events e
    where e.restaurant_id = p_restaurant
      and e.created_at >= statement_timestamp() - interval '168 hours'
      and e.created_at <= statement_timestamp()
  );
end $$;
revoke all on function zaqoota_support.guest_activity(uuid) from public, anon, authenticated, service_role;
grant execute on function zaqoota_support.guest_activity(uuid) to authenticated;

create function public.get_operator_guest_activity(p_restaurant uuid)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select zaqoota_support.guest_activity(p_restaurant);
$$;
revoke all on function public.get_operator_guest_activity(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_operator_guest_activity(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
