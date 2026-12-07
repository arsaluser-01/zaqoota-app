-- Read-only restaurant order values. These are not payment or settlement records.
create function zaqoota_support.order_value(p_restaurant uuid,p_days integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  end_at timestamptz := statement_timestamp();
  start_at timestamptz;
  result jsonb;
begin
  if auth.uid() is null or public.is_admin() is distinct from true then
    raise exception 'Operator MFA required' using errcode='42501';
  end if;
  if p_restaurant is null or p_days is null or p_days not in (7,30) then
    raise exception 'Invalid order report period' using errcode='22023';
  end if;
  if not exists(select 1 from public.restaurants r where r.id=p_restaurant) then
    raise exception 'Restaurant not found' using errcode='P0002';
  end if;
  start_at := end_at - make_interval(hours=>p_days*24);
  with batches as materialized (
    select b.id,b.status from zaqoota_orders.order_batches b
    where b.restaurant_id=p_restaurant and b.created_at>start_at and b.created_at<=end_at
  ), amounts as (
    select l.currency,
      coalesce(sum(l.quantity*l.unit_price) filter(where b.status='submitted'),0)::numeric(30,2)::text as submitted,
      coalesce(sum(l.quantity*l.unit_price) filter(where b.status='confirmed'),0)::numeric(30,2)::text as confirmed,
      coalesce(sum(l.quantity*l.unit_price) filter(where b.status='served'),0)::numeric(30,2)::text as served
    from batches b join zaqoota_orders.order_lines l on l.batch_id=b.id and l.restaurant_id=p_restaurant
    where b.status in ('submitted','confirmed','served')
    group by l.currency
  )
  select jsonb_build_object(
    'restaurant_id',p_restaurant,'days',p_days,'start_exclusive',start_at,'end_inclusive',end_at,
    'counts',(select jsonb_build_object(
      'submitted',count(*) filter(where status='submitted'),'confirmed',count(*) filter(where status='confirmed'),
      'served',count(*) filter(where status='served'),'cancelled',count(*) filter(where status='cancelled')
    ) from batches),
    'amounts',(select coalesce(jsonb_agg(to_jsonb(a) order by a.currency),'[]'::jsonb) from amounts a)
  ) into result;
  return result;
end;
$$;
revoke all on function zaqoota_support.order_value(uuid,integer) from public, anon, service_role;
grant execute on function zaqoota_support.order_value(uuid,integer) to authenticated;

create function public.get_operator_order_value(p_restaurant uuid,p_days integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select zaqoota_support.order_value(p_restaurant,p_days);
$$;
revoke all on function public.get_operator_order_value(uuid,integer) from public, anon, service_role;
grant execute on function public.get_operator_order_value(uuid,integer) to authenticated;
