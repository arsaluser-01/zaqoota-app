-- Bounded operational aggregates for the existing owner analytics page.
-- No event tracking or raw customer/order records are added to the client API.
create or replace function public.get_owner_operations_analytics(p_restaurant uuid, p_days integer default 7)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'UTC')::date;
  first_day date;
  report jsonb;
begin
  if p_days is null or p_days not in (7, 30) then
    raise exception 'Reporting period must be 7 or 30 days' using errcode = '22023';
  end if;
  if (select auth.uid()) is null or p_restaurant is null or not (
    public.is_admin() or exists (
      select 1 from public.restaurant_members m
      where m.restaurant_id = p_restaurant and m.user_id = (select auth.uid()) and m.role::text = 'owner'
    )
  ) then
    raise exception 'Restaurant analytics access denied' using errcode = '42501';
  end if;
  first_day := today - (p_days - 1);

  with bounds as (
    select first_day::timestamp at time zone 'UTC' as starts_at,
           (today + 1)::timestamp at time zone 'UTC' as ends_at
  ), batches as materialized (
    select b.id, b.status, b.created_at
    from zaqoota_orders.order_batches b cross join bounds x
    where b.restaurant_id = p_restaurant and b.created_at >= x.starts_at and b.created_at < x.ends_at
  ), order_totals as (
    select count(*)::integer as batches,
      count(*) filter (where status = 'submitted')::integer as submitted,
      count(*) filter (where status = 'confirmed')::integer as confirmed,
      count(*) filter (where status = 'served')::integer as served,
      count(*) filter (where status = 'cancelled')::integer as cancelled
    from batches
  ), best_items as (
    select l.item_name as name, sum(l.quantity)::integer as quantity
    from batches b join zaqoota_orders.order_lines l on l.batch_id = b.id and l.restaurant_id = p_restaurant
    where b.status in ('submitted', 'confirmed', 'served')
    group by l.item_name
    order by sum(l.quantity) desc, l.item_name
    limit 5
  ), service_rows as materialized (
    select r.kind, r.status, r.created_at, r.accepted_at
    from public.table_service_requests r cross join bounds x
    where r.restaurant_id = p_restaurant and r.created_at >= x.starts_at and r.created_at < x.ends_at
  ), service_summary as (
    select count(*)::integer as total,
      count(*) filter (where status = 'completed')::integer as completed,
      count(*) filter (where status = 'accepted')::integer as accepted,
      count(*) filter (where status = 'pending')::integer as awaiting_acceptance,
      count(*) filter (where accepted_at >= created_at)::integer as response_sample_count,
      round((avg(extract(epoch from (accepted_at - created_at)) / 60) filter (where accepted_at >= created_at))::numeric, 1) as average_acceptance_minutes
    from service_rows
  ), service_kinds as (
    select kind, count(*)::integer as requests,
      count(*) filter (where status = 'completed')::integer as completed,
      count(*) filter (where status = 'accepted')::integer as accepted,
      count(*) filter (where status = 'pending')::integer as awaiting_acceptance,
      count(*) filter (where accepted_at >= created_at)::integer as response_sample_count,
      round((avg(extract(epoch from (accepted_at - created_at)) / 60) filter (where accepted_at >= created_at))::numeric, 1) as average_acceptance_minutes
    from service_rows group by kind
  ), feedback_summary as (
    select count(*)::integer as responses,
      round(avg(f.overall)::numeric, 2) as average_rating,
      count(*) filter (where f.overall <= 2)::integer as low_ratings
    from zaqoota_feedback.responses f cross join bounds x
    where f.restaurant_id = p_restaurant and f.created_at >= x.starts_at and f.created_at < x.ends_at
  ), loyalty_summary as (
    select count(*) filter (where l.kind = 'award')::integer as awards,
      count(*) filter (where l.kind = 'redeem')::integer as redemptions,
      coalesce(sum(l.delta) filter (where l.kind = 'award'), 0)::integer as points_awarded,
      coalesce(-sum(l.delta) filter (where l.kind = 'redeem'), 0)::integer as points_redeemed
    from zaqoota_loyalty.ledger l cross join bounds x
    where l.restaurant_id = p_restaurant and l.created_at >= x.starts_at and l.created_at < x.ends_at
  )
  select jsonb_build_object(
    'restaurant_id', p_restaurant, 'days', p_days, 'start_date', first_day, 'end_date', today,
    'generated_at', now(), 'time_zone', 'UTC',
    'orders', (select to_jsonb(o) from order_totals o),
    'best_ordered_items', coalesce((select jsonb_agg(to_jsonb(i) order by i.quantity desc, i.name) from best_items i), '[]'::jsonb),
    'service', jsonb_build_object(
      'total', (select total from service_summary),
      'completed', (select completed from service_summary),
      'accepted', (select accepted from service_summary),
      'awaiting_acceptance', (select awaiting_acceptance from service_summary),
      'response_sample_count', (select response_sample_count from service_summary),
      'average_acceptance_minutes', (select average_acceptance_minutes from service_summary),
      'by_kind', coalesce((select jsonb_agg(to_jsonb(k) order by k.kind) from service_kinds k), '[]'::jsonb)
    ),
    'feedback', (select to_jsonb(f) from feedback_summary f),
    'loyalty', (select to_jsonb(l) from loyalty_summary l)
  ) into report;
  return report;
end;
$$;

revoke all on function public.get_owner_operations_analytics(uuid, integer) from public, anon;
grant execute on function public.get_owner_operations_analytics(uuid, integer) to authenticated;
comment on function public.get_owner_operations_analytics(uuid, integer) is
  'Owner/admin-only 7/30 UTC bounded operational aggregates. Order status counts are current states of batches created in range, not transition counts. Acceptance averages exclude unanswered requests. No customer-level records or revenue claims are returned.';
