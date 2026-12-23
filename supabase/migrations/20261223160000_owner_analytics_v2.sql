-- Local candidate; not applied. Aggregate-only report; scope every join to tenant.
-- Date cohorts use Asia/Karachi; current/prior are disjoint and incomplete today is labelled.
create or replace function public.get_owner_analytics_v2(p_restaurant uuid, p_days integer default 7, p_end date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Karachi')::date;
  last_day date := coalesce(p_end,today);
  first_day date;
  prior_day date;
  from_at timestamptz;
  to_at timestamptz;
  report jsonb;
begin
  if p_days is null or p_days not in (7,30,90) or last_day > today or last_day < today - 365 then
    raise exception 'Invalid report period' using errcode='22023';
  end if;
  if (select auth.uid()) is null or p_restaurant is null or not (
    public.is_admin() or exists (select 1 from public.restaurant_members m where m.restaurant_id=p_restaurant and m.user_id=(select auth.uid()) and m.role::text='owner')
  ) then raise exception 'Restaurant analytics access denied' using errcode='42501'; end if;
  first_day := last_day - (p_days-1);
  prior_day := first_day - p_days;
  from_at := prior_day::timestamp at time zone 'Asia/Karachi';
  to_at := least(now(),(last_day+1)::timestamp at time zone 'Asia/Karachi');

  with
  days as (select prior_day+n as day from pg_catalog.generate_series(0,2*p_days-1) n),
  menu as materialized (
    select e.item_id,e.event_type,(e.created_at at time zone 'Asia/Karachi')::date as day
    from public.menu_events e where e.restaurant_id=p_restaurant and e.created_at>=from_at and e.created_at<to_at
  ),
  batches as materialized (
    select b.id,b.session_id,b.status,b.created_at,b.confirmed_at,b.served_at,b.cancelled_at,b.confirmed_by,b.served_by,
      (b.created_at at time zone 'Asia/Karachi')::date as day
    from zaqoota_orders.order_batches b where b.restaurant_id=p_restaurant and b.created_at>=from_at and b.created_at<to_at
  ),
  lines as materialized (
    select l.item_name,l.menu_item_id,l.offer_id,l.quantity,l.unit_price,l.listed_unit_price,l.currency,l.components,b.day,b.status
    from batches b join zaqoota_orders.order_lines l on l.batch_id=b.id and l.restaurant_id=p_restaurant
  ),
  visits as materialized (
    select s.id,s.table_key,s.status,s.opened_at,s.closed_at,(s.opened_at at time zone 'Asia/Karachi')::date as day
    from zaqoota_orders.dining_sessions s where s.restaurant_id=p_restaurant and s.opened_at>=from_at and s.opened_at<to_at
  ),
  bills as materialized (
    select b.session_id,b.total_minor,b.discounts_minor,b.tax_minor,(b.recorded_at at time zone 'Asia/Karachi')::date as day
    from zaqoota_visit_billing.bills b where b.restaurant_id=p_restaurant and b.recorded_at>=from_at and b.recorded_at<to_at
  ),
  payments as materialized (
    select p.session_id,(p.confirmed_at at time zone 'Asia/Karachi')::date as day,b.total_minor
    from zaqoota_visit_billing.payments p join zaqoota_visit_billing.bills b on b.session_id=p.session_id and b.restaurant_id=p_restaurant
    where p.restaurant_id=p_restaurant and p.confirmed_at>=from_at and p.confirmed_at<to_at
  ),
  checkout as materialized (
    select r.requested_at,r.mismatch_at,r.mismatch_resolved_at,
      (r.requested_at at time zone 'Asia/Karachi')::date as day
    from zaqoota_visit_billing.bill_requests r where r.restaurant_id=p_restaurant and r.requested_at>=from_at and r.requested_at<to_at
  ),
  requests as materialized (
    select r.kind,r.status,r.created_at,r.accepted_at,r.completed_at,r.escalated_at,r.accepted_by,
      (r.created_at at time zone 'Asia/Karachi')::date as day
    from public.table_service_requests r where r.restaurant_id=p_restaurant and r.created_at>=from_at and r.created_at<to_at
  ),
  feedback as materialized (
    select f.overall,f.food,f.service,f.cleanliness,f.value,f.reviewed_at,f.waiter_rating,
      (f.created_at at time zone 'Asia/Karachi')::date as day
    from zaqoota_feedback.responses f where f.restaurant_id=p_restaurant and f.created_at>=from_at and f.created_at<to_at
  ),
  loyalty as materialized (
    select l.kind,l.delta,(l.created_at at time zone 'Asia/Karachi')::date as day
    from zaqoota_loyalty.ledger l where l.restaurant_id=p_restaurant and l.created_at>=from_at and l.created_at<to_at
  ),
  rewards as materialized (
    select r.status,r.dish_name,(r.created_at at time zone 'Asia/Karachi')::date as day
    from zaqoota_loyalty.reward_tickets r where r.restaurant_id=p_restaurant and r.created_at>=from_at and r.created_at<to_at
  ),
  events as materialized (
    select e.action,e.created_at,(e.created_at at time zone 'Asia/Karachi')::date as day
    from zaqoota_orders.activity_events e where e.restaurant_id=p_restaurant and e.created_at>=from_at and e.created_at<to_at
  ),
  menu_day as (
    select day,count(*) filter(where event_type='menu_open') as menu_opens,count(*) filter(where event_type='item_view') as dish_views,
    count(*) filter(where event_type='ar_start') as ar_starts,count(*) filter(where event_type='ar_failed') as ar_failures from menu group by day
  ),
  batch_day as (
    select day,count(*) as batches,count(*) filter(where status='served') as served,count(*) filter(where status='cancelled') as cancelled,
      count(*) filter(where status='submitted') as submitted,count(*) filter(where status='confirmed') as confirmed,
      count(*) filter(where confirmed_at>=created_at) as confirm_samples,
      coalesce(sum(extract(epoch from confirmed_at-created_at)/60) filter(where confirmed_at>=created_at),0) as confirm_minutes,
      count(*) filter(where served_at>=confirmed_at and confirmed_at>=created_at) as serve_samples,
      coalesce(sum(extract(epoch from served_at-confirmed_at)/60) filter(where served_at>=confirmed_at and confirmed_at>=created_at),0) as serve_minutes
    from batches group by day
  ),
  line_day as (
    select day,coalesce(sum(quantity) filter(where status in ('submitted','confirmed','served')),0) as units,
      coalesce(sum(quantity) filter(where offer_id is not null and status in ('submitted','confirmed','served')),0) as offer_units,
      coalesce(sum(quantity*greatest(listed_unit_price-unit_price,0)) filter(where offer_id is not null and listed_unit_price is not null and currency='PKR' and status='served'),0) as offer_savings_pkr,
      count(*) filter(where offer_id is not null and listed_unit_price is not null and currency='PKR' and status='served') as offer_savings_samples
    from lines group by day
  ),
  visit_day as (
    select day,count(*) as visits,count(*) filter(where status='closed') as closed_visits,
      count(*) filter(where closed_at>=opened_at) as visit_samples,
      coalesce(sum(extract(epoch from closed_at-opened_at)/60) filter(where closed_at>=opened_at),0) as visit_minutes from visits group by day
  ),
  bill_day as (select day,count(*) as bills,sum(total_minor) as bill_minor,sum(discounts_minor) as discount_minor,sum(tax_minor) as tax_minor from bills group by day),
  pay_day as (select day,count(*) as payments,sum(total_minor) as attested_minor from payments group by day),
  checkout_day as (
    select day,count(*) as bill_requests,count(*) filter(where mismatch_at is not null and mismatch_resolved_at is null) as unresolved_mismatches
    from checkout group by day
  ),
  request_day as (
    select day,count(*) as requests,count(*) filter(where status='completed') as completed_requests,
      count(*) filter(where status='pending') as pending_requests,count(*) filter(where escalated_at is not null) as escalated_requests,
      count(*) filter(where accepted_at>=created_at) as request_samples,
      coalesce(sum(extract(epoch from accepted_at-created_at)/60) filter(where accepted_at>=created_at),0) as request_minutes
    from requests group by day
  ),
  feedback_day as (
    select day,count(*) as feedback,count(*) filter(where overall<=2) as low_ratings,coalesce(sum(overall),0) as rating_sum,
      count(*) filter(where reviewed_at is not null) as reviewed from feedback group by day
  ),
  loyalty_day as (
    select day,count(*) filter(where kind='award') as awards,count(*) filter(where kind='redeem') as redemptions,
      coalesce(sum(delta) filter(where kind='award'),0) as points_awarded,coalesce(-sum(delta) filter(where kind='redeem'),0) as points_redeemed from loyalty group by day
  ),
  reward_day as (select day,count(*) as reward_tickets,count(*) filter(where status='served') as completed_rewards from rewards group by day),
  event_day as (select day,count(*) as activity_count from events group by day),
  daily as (
    select d.day,
      coalesce(m.menu_opens,0) menu_opens,coalesce(m.dish_views,0) dish_views,coalesce(m.ar_starts,0) ar_starts,coalesce(m.ar_failures,0) ar_failures,
      coalesce(b.batches,0) batches,coalesce(b.served,0) served,coalesce(b.cancelled,0) cancelled,coalesce(b.submitted,0) submitted,coalesce(b.confirmed,0) confirmed,
      coalesce(b.confirm_samples,0) confirm_samples,coalesce(b.confirm_minutes,0) confirm_minutes,coalesce(b.serve_samples,0) serve_samples,coalesce(b.serve_minutes,0) serve_minutes,
      coalesce(l.units,0) units,coalesce(l.offer_units,0) offer_units,coalesce(l.offer_savings_pkr,0) offer_savings_pkr,coalesce(l.offer_savings_samples,0) offer_savings_samples,
      coalesce(v.visits,0) visits,coalesce(v.closed_visits,0) closed_visits,coalesce(v.visit_samples,0) visit_samples,coalesce(v.visit_minutes,0) visit_minutes,
      coalesce(i.bills,0) bills,coalesce(i.bill_minor,0) bill_minor,coalesce(i.discount_minor,0) discount_minor,coalesce(i.tax_minor,0) tax_minor,
      coalesce(p.payments,0) payments,coalesce(p.attested_minor,0) attested_minor,coalesce(q.bill_requests,0) bill_requests,coalesce(q.unresolved_mismatches,0) unresolved_mismatches,
      coalesce(r.requests,0) requests,coalesce(r.completed_requests,0) completed_requests,coalesce(r.pending_requests,0) pending_requests,coalesce(r.escalated_requests,0) escalated_requests,
      coalesce(r.request_samples,0) request_samples,coalesce(r.request_minutes,0) request_minutes,
      coalesce(f.feedback,0) feedback,coalesce(f.low_ratings,0) low_ratings,coalesce(f.rating_sum,0) rating_sum,coalesce(f.reviewed,0) reviewed,
      coalesce(y.awards,0) awards,coalesce(y.redemptions,0) redemptions,coalesce(y.points_awarded,0) points_awarded,coalesce(y.points_redeemed,0) points_redeemed,
      coalesce(w.reward_tickets,0) reward_tickets,coalesce(w.completed_rewards,0) completed_rewards,coalesce(e.activity_count,0) activity_count
    from days d left join menu_day m using(day) left join batch_day b using(day) left join line_day l using(day)
    left join visit_day v using(day) left join bill_day i using(day) left join pay_day p using(day) left join checkout_day q using(day) left join request_day r using(day)
    left join feedback_day f using(day) left join loyalty_day y using(day) left join reward_day w using(day) left join event_day e using(day)
  ),
  ranked_items as (
    select item_name as label,sum(quantity) as value from lines where day>=first_day and status in ('submitted','confirmed','served') group by item_name order by value desc,label limit 20
  ),
  ranked_categories as (
    select coalesce(c.name,'Unattributed / offer') as label,sum(l.quantity) as value from lines l
    left join public.menu_items m on m.id=l.menu_item_id and m.restaurant_id=p_restaurant
    left join public.categories c on c.id=m.category_id and c.restaurant_id=p_restaurant
    where l.day>=first_day and l.status in ('submitted','confirmed','served') group by 1 order by value desc,label limit 20
  ),
  ranked_views as (
    select coalesce(m.name,'Unavailable / deleted dish') as label,count(*) as value from menu e
    left join public.menu_items m on m.id=e.item_id and m.restaurant_id=p_restaurant
    where e.day>=first_day and e.event_type='item_view' group by 1 order by value desc,label limit 20
  ),
  ranked_ar as (
    select coalesce(m.name,'Unavailable / deleted dish') as label,count(*) as value from menu e
    left join public.menu_items m on m.id=e.item_id and m.restaurant_id=p_restaurant
    where e.day>=first_day and e.event_type='ar_start' group by 1 order by value desc,label limit 20
  ),
  ranked_offers as (
    select item_name as label,sum(quantity) as value from lines where day>=first_day and status in ('submitted','confirmed','served') and offer_id is not null group by 1 order by value desc,label limit 20
  ),
  ranked_options as (
    select l.item_name || ' · ' || (c->>'name') as label,count(*) as value
    from lines l cross join lateral jsonb_array_elements(l.components) c
    where l.day>=first_day and l.status in ('submitted','confirmed','served')
      and c->>'kind' in ('size','modifier') and nullif(c->>'name','') is not null
    group by 1 order by value desc,label limit 30
  ),
  hour_counts as (
    select to_char(b.created_at at time zone 'Asia/Karachi','HH24')||':00' as label,count(*) as value
    from batches b where day>=first_day group by 1 order by 1
  ),
  ranked_tables as (
    select table_key as label,count(*) as value from visits where day>=first_day group by 1 order by value desc,label limit 30
  ),
  ranked_requests as (
    select kind as label,count(*) as value from requests where day>=first_day group by 1 order by value desc,label limit 10
  ),
  ranked_events as (
    select action as label,count(*) as value from events where day>=first_day group by 1 order by value desc,label limit 30
  ),
  ratings as (
    select overall::text as label,count(*) as value from feedback where day>=first_day group by overall order by overall
  ),
  rating_dimensions as (
    select 'Food' as label,count(food) as samples,avg(food) as value from feedback where day>=first_day
    union all select 'Service',count(service),avg(service) from feedback where day>=first_day
    union all select 'Cleanliness',count(cleanliness),avg(cleanliness) from feedback where day>=first_day
    union all select 'Value',count(value),avg(value) from feedback where day>=first_day
    union all select 'Waiter',count(waiter_rating),avg(waiter_rating) from feedback where day>=first_day
  ),
  reward_dishes as (
    select dish_name as label,count(*) as value from rewards where day>=first_day group by 1 order by value desc,label limit 20
  ),
  visit_explorer as (
    select v.id::text as visit_id,v.table_key,v.status,v.opened_at,v.closed_at,
      (select count(*) from zaqoota_orders.order_batches x where x.restaurant_id=p_restaurant and x.session_id=v.id) as batches,
      (select i.total_minor from zaqoota_visit_billing.bills i where i.restaurant_id=p_restaurant and i.session_id=v.id) as bill_minor
    from visits v where v.day>=first_day order by v.opened_at desc,v.id limit 100
  ),
  recent_activity as (select action,created_at from events where day>=first_day order by created_at desc,action limit 100),
  team as (
    select count(distinct confirmed_by) filter(where day>=first_day) as confirmers,
      count(distinct served_by) filter(where day>=first_day) as servers from batches
  ),
  request_team as (select count(distinct accepted_by) filter(where day>=first_day) as responders from requests)
  select jsonb_build_object(
    'restaurant_id',p_restaurant,'days',p_days,'start_date',first_day,'end_date',last_day,'previous_start',prior_day,
    'time_zone','Asia/Karachi','generated_at',now(),'today_included',last_day=today,
    'daily',(select jsonb_agg(to_jsonb(d) order by day) from daily d),
    'breakdowns',jsonb_build_object(
      'items',coalesce((select jsonb_agg(to_jsonb(t) order by value desc,label) from ranked_items t),'[]'::jsonb),
      'categories',coalesce((select jsonb_agg(to_jsonb(t) order by value desc,label) from ranked_categories t),'[]'::jsonb),
      'ar_dishes',coalesce((select jsonb_agg(to_jsonb(t) order by value desc,label) from ranked_ar t),'[]'::jsonb),
      'viewed',coalesce((select jsonb_agg(to_jsonb(t) order by value desc,label) from ranked_views t),'[]'::jsonb),
      'offers',coalesce((select jsonb_agg(to_jsonb(t) order by value desc,label) from ranked_offers t),'[]'::jsonb),
      'options',coalesce((select jsonb_agg(to_jsonb(t) order by value desc,label) from ranked_options t),'[]'::jsonb),
      'hours',coalesce((select jsonb_agg(to_jsonb(t) order by label) from hour_counts t),'[]'::jsonb),
      'tables',coalesce((select jsonb_agg(to_jsonb(t) order by value desc,label) from ranked_tables t),'[]'::jsonb),
      'requests',coalesce((select jsonb_agg(to_jsonb(t) order by value desc,label) from ranked_requests t),'[]'::jsonb),
      'events',coalesce((select jsonb_agg(to_jsonb(t) order by value desc,label) from ranked_events t),'[]'::jsonb),
      'ratings',coalesce((select jsonb_agg(to_jsonb(t) order by label) from ratings t),'[]'::jsonb),
      'reward_dishes',coalesce((select jsonb_agg(to_jsonb(t) order by value desc,label) from reward_dishes t),'[]'::jsonb)
    ),
    'visit_explorer',coalesce((select jsonb_agg(to_jsonb(v) order by opened_at desc,visit_id) from visit_explorer v),'[]'::jsonb),
    'recent_activity',coalesce((select jsonb_agg(to_jsonb(e) order by created_at desc,action) from recent_activity e),'[]'::jsonb),
    'rating_dimensions',(select jsonb_agg(to_jsonb(t) order by label) from rating_dimensions t),
    'promotions',jsonb_build_object('active',(select count(*) from public.promotions o where o.restaurant_id=p_restaurant and o.is_active),'total',(select count(*) from public.promotions o where o.restaurant_id=p_restaurant)),
    'team',jsonb_build_object('confirmers',(select confirmers from team),'servers',(select servers from team),'responders',(select responders from request_team))
  ) into report;
  return report;
end;
$$;
revoke all on function public.get_owner_analytics_v2(uuid,integer,date) from public, anon;
grant execute on function public.get_owner_analytics_v2(uuid,integer,date) to authenticated;
