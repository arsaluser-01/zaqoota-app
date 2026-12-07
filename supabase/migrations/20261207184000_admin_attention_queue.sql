-- A bounded, read-only attention list under the existing operator MFA gate.
create function zaqoota_support.admin_attention()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() is distinct from true then
    raise exception 'Operator MFA required' using errcode = '42501';
  end if;

  return (
    with source as materialized (
      select j from zaqoota_billing.operator_restaurant_rows() j
    ), flagged as materialized (
      select j->>'id' id, j->>'name' name, (j->>'paid_until')::timestamptz due,
        array_remove(array[
          case when j->>'status' = 'expired' then 'expired' end,
          case when (j->>'active_dishes')::bigint > (j->>'dish_limit')::int
                 or (j->>'active_ar')::bigint > (j->>'ar_limit')::int then 'capacity' end,
          case when (j->>'is_published')::boolean and (j->>'active_dishes')::bigint = 0 then 'empty_menu' end,
          case when j->>'status' in ('active', 'grace')
                 and (j->>'paid_until')::timestamptz between statement_timestamp() and statement_timestamp() + interval '7 days'
                 then 'renewal' end,
          case when (j->>'is_published')::boolean and (j->>'effective_ar')::boolean
                 and exists (
                   select 1 from public.menu_items i
                   where i.restaurant_id = (j->>'id')::uuid and i.is_available and not i.is_archived and i.ar_enabled
                     and not exists (
                       select 1 from public.models m where m.id = i.active_model_id and m.restaurant_id = i.restaurant_id
                         and m.item_id = i.id and m.review_status = 'approved'
                     )
                 ) then 'ar_setup' end,
          case when j->>'status' = 'unassigned' then 'no_agreement' end
        ]::text[], null) issues
      from source
    ), ordered as (
      select id, name, issues,
        row_number() over (order by
          case issues[1] when 'expired' then 1 when 'capacity' then 2 when 'empty_menu' then 3
            when 'renewal' then 4 when 'ar_setup' then 5 else 6 end,
          due nulls last, lower(name), id) as position
      from flagged where cardinality(issues) > 0
    )
    select jsonb_build_object(
      'total', count(*),
      'rows', coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'issues', issues)
        order by position) filter (where position <= 20), '[]'::jsonb))
    from ordered
  );
end;
$$;

create function public.get_operator_attention()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select zaqoota_support.admin_attention();
$$;

revoke all on function zaqoota_support.admin_attention() from public, anon, service_role;
revoke all on function public.get_operator_attention() from public, anon, service_role;
grant execute on function zaqoota_support.admin_attention() to authenticated;
grant execute on function public.get_operator_attention() to authenticated;
