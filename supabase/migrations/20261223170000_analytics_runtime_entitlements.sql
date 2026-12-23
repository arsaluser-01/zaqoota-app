
begin;
-- Abort rather than move any private core with unknown catalog dependents.
do $$begin
 if exists(select 1 from pg_catalog.pg_depend d join pg_catalog.pg_proc p on d.refclassid='pg_catalog.pg_proc'::regclass and d.refobjid=p.oid join pg_catalog.pg_namespace n on p.pronamespace=n.oid where n.nspname='public' and p.proname in ('operator_assign_package','get_owner_operations_analytics','get_owner_analytics_v2','get_owner_order_history','get_owner_engagement_analytics','get_owner_activity_history','get_owner_report_details'))
 then raise exception 'Review report and assignment function dependencies before private-core migration' using errcode='23514';end if;
end$$;
-- Explicit Analytics contract. Empty tables: no existing assignment is changed.
create table zaqoota_billing.analytics_published_versions (
  request_id uuid primary key,
  plan_version_id uuid not null unique references zaqoota_billing.plan_versions(id),
  source_draft_id uuid not null unique references zaqoota_billing.plan_versions(id),
  analytics_level text not null check (analytics_level in ('none','limited','full')),
  actor uuid not null,
  reason text not null check(length(btrim(reason)) between 5 and 500),
  created_at timestamptz not null default now()
);
create table zaqoota_billing.analytics_assignment_receipts (
  request_id uuid primary key references zaqoota_billing.command_requests(id),
  restaurant_id uuid not null references public.restaurants(id),
  plan_version_id uuid not null references zaqoota_billing.analytics_published_versions(plan_version_id),
  analytics_level text not null check(analytics_level in ('none','limited','full')),
  actor uuid not null,
  payload jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  unique(request_id,restaurant_id,plan_version_id)
);
create table zaqoota_billing.analytics_current_assignments (
  restaurant_id uuid primary key references public.restaurants(id),
  plan_version_id uuid not null references zaqoota_billing.analytics_published_versions(plan_version_id),
  request_id uuid not null unique,
  foreign key(request_id,restaurant_id,plan_version_id) references zaqoota_billing.analytics_assignment_receipts(request_id,restaurant_id,plan_version_id)
);
alter table zaqoota_billing.analytics_published_versions enable row level security;
alter table zaqoota_billing.analytics_assignment_receipts enable row level security;
alter table zaqoota_billing.analytics_current_assignments enable row level security;
revoke all on zaqoota_billing.analytics_published_versions,zaqoota_billing.analytics_assignment_receipts,zaqoota_billing.analytics_current_assignments from public,anon,authenticated,service_role;
create trigger analytics_publication_immutable before update or delete on zaqoota_billing.analytics_published_versions for each row execute function zaqoota_billing.deny_history_edit();
create trigger analytics_receipt_immutable before update or delete on zaqoota_billing.analytics_assignment_receipts for each row execute function zaqoota_billing.deny_history_edit();

-- Publication creates a new immutable version: no UPDATE of draft, no assignment or rebilling.
create function public.operator_publish_analytics_package(p_draft uuid,p_level text,p_reason text,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d zaqoota_billing.plan_versions; p zaqoota_billing.plan_versions; existing zaqoota_billing.analytics_published_versions;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501'; end if;
  if p_request is null or p_draft is null or p_level is null or p_level not in ('none','limited','full') or p_reason is null or length(btrim(p_reason)) not between 5 and 500 or p_reason ~ '[[:cntrl:]]' then raise exception 'Invalid confirmed publication' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended('analytics_publish_request:'||p_request::text,0));
  select * into existing from zaqoota_billing.analytics_published_versions where request_id=p_request;
  if found then
    if existing.source_draft_id<>p_draft or existing.analytics_level<>p_level or existing.actor<>auth.uid() or existing.reason<>btrim(p_reason) then raise exception 'Publication request conflict' using errcode='23514';end if;
    select * into p from zaqoota_billing.plan_versions where id=existing.plan_version_id;
    return jsonb_build_object('id',p.id,'code',p.code,'version',p.version,'analytics_level',existing.analytics_level,'published_at',p.published_at);
  end if;
  select * into d from zaqoota_billing.plan_versions where id=p_draft and published_at is null and exists(select 1 from zaqoota_billing.package_draft_requests r where r.draft_id=p_draft);
  if not found or d.features->>'proposed_analytics_level' is distinct from p_level then raise exception 'Draft level does not match publication confirmation' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended('package_draft_code:'||d.code,0));
  if exists(select 1 from zaqoota_billing.plan_versions v where v.code=d.code and v.version>d.version) then raise exception 'Draft changed; preview latest version' using errcode='40001';end if;
  perform set_config('zaqoota.audit_reason',btrim(p_reason),true);
  insert into zaqoota_billing.plan_versions(code,version,name,monthly_price_paisa,setup_price_paisa,standard_model_price_paisa,dish_limit,ar_limit,features,published_at)
  values(d.code,d.version+1,d.name,d.monthly_price_paisa,d.setup_price_paisa,d.standard_model_price_paisa,d.dish_limit,d.ar_limit,d.features,now()) returning * into p;
  insert into zaqoota_billing.analytics_published_versions(request_id,plan_version_id,source_draft_id,analytics_level,actor,reason)
  values(p_request,p.id,d.id,p_level,auth.uid(),btrim(p_reason));
  return jsonb_build_object('id',p.id,'code',p.code,'version',p.version,'analytics_level',p_level,'published_at',p.published_at);
end$$;

-- Preserve the existing assignment transaction and all its billing/capacity rules internally.
alter function public.operator_assign_package(uuid,uuid,timestamptz,int,int,text,uuid,uuid[],uuid[]) set schema zaqoota_billing;
alter function zaqoota_billing.operator_assign_package(uuid,uuid,timestamptz,int,int,text,uuid,uuid[],uuid[]) rename to assign_package_core;
revoke all on function zaqoota_billing.assign_package_core(uuid,uuid,timestamptz,int,int,text,uuid,uuid[],uuid[]) from public,anon,authenticated,service_role;
create function public.operator_assign_package(p_restaurant uuid,p_plan uuid,p_start timestamptz,p_dish_limit int,p_ar_limit int,p_reason text,p_request uuid,p_active_items uuid[] default null,p_ar_items uuid[] default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform zaqoota_billing.begin_action(p_reason);
  if p_request is not null and exists(select 1 from zaqoota_billing.command_requests c where c.id=p_request and c.kind='assign') and not exists(select 1 from zaqoota_billing.analytics_assignment_receipts r where r.request_id=p_request) then return zaqoota_billing.assign_package_core(p_restaurant,p_plan,p_start,p_dish_limit,p_ar_limit,p_reason,p_request,p_active_items,p_ar_items);end if;
  if exists(select 1 from zaqoota_billing.analytics_published_versions v where v.plan_version_id=p_plan)
    or exists(select 1 from zaqoota_billing.analytics_current_assignments a where a.restaurant_id=p_restaurant)
    or exists(select 1 from zaqoota_billing.restaurant_subscriptions s join zaqoota_billing.analytics_published_versions v on v.plan_version_id=s.plan_version_id where s.restaurant_id=p_restaurant)
  then raise exception 'Explicit analytics package assignment requires preview and confirmation' using errcode='42501';end if;
  return zaqoota_billing.assign_package_core(p_restaurant,p_plan,p_start,p_dish_limit,p_ar_limit,p_reason,p_request,p_active_items,p_ar_items);
end$$;

-- Explicit published Analytics versions are separate from proposal metadata.
create function public.get_operator_analytics_published_versions() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'code',p.code,'version',p.version,'name',p.name,'level',v.analytics_level,'published_at',p.published_at,'monthly_price_paisa',p.monthly_price_paisa,'setup_price_paisa',p.setup_price_paisa,'standard_model_price_paisa',p.standard_model_price_paisa,'dish_limit',p.dish_limit,'ar_limit',p.ar_limit) order by p.code,p.version desc) from zaqoota_billing.analytics_published_versions v join zaqoota_billing.plan_versions p on p.id=v.plan_version_id where p.published_at is not null),'[]'::jsonb);
end$$;
revoke all on function public.get_operator_analytics_published_versions() from public,anon,service_role;
grant execute on function public.get_operator_analytics_published_versions() to authenticated;

-- Read-only confirmation payload. UI must display exact target terms + current revision before assigning.
create function public.operator_preview_analytics_assignment(p_restaurant uuid,p_plan uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare s zaqoota_billing.restaurant_subscriptions; v zaqoota_billing.analytics_published_versions; p zaqoota_billing.plan_versions;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501';end if;
  if not exists(select 1 from public.restaurants r where r.id=p_restaurant) then raise exception 'Restaurant not found' using errcode='22023';end if;
  select * into v from zaqoota_billing.analytics_published_versions where plan_version_id=p_plan;
  if not found then raise exception 'Explicit published version required' using errcode='22023';end if;
  select * into p from zaqoota_billing.plan_versions where id=p_plan and published_at is not null;
  if not found then raise exception 'Explicit published version required' using errcode='22023';end if;
  select * into s from zaqoota_billing.restaurant_subscriptions where restaurant_id=p_restaurant;
  return jsonb_build_object('restaurant_id',p_restaurant,'plan_id',p.id,'level',v.analytics_level,'code',p.code,'version',p.version,'name',p.name,
  'monthly_price_paisa',p.monthly_price_paisa,'setup_price_paisa',p.setup_price_paisa,'standard_model_price_paisa',p.standard_model_price_paisa,'dish_limit',p.dish_limit,'ar_limit',p.ar_limit,
  'current_plan_id',s.plan_version_id,'current_revision',s.revision,'current_assigned_level',coalesce((select a.analytics_level from zaqoota_billing.analytics_published_versions a where a.plan_version_id=s.plan_version_id),'legacy'),'current_effective_level',zaqoota_billing.analytics_level(p_restaurant),'current_start',s.starts_at,'current_paid_until',s.paid_until,'current_grace_until',s.grace_until,'current_status',s.status,
  'paid_period_blocks_change',coalesce(s.plan_version_id<>p_plan and s.paid_until>now(),false),
  'pending_renewal',exists(select 1 from zaqoota_billing.charges c where c.restaurant_id=p_restaurant and c.kind='subscription' and not exists(select 1 from zaqoota_billing.charge_applications a where a.charge_id=c.id) and not exists(select 1 from zaqoota_billing.void_charges x where x.charge_id=c.id)));
end$$;

create function public.operator_assign_analytics_package(p_restaurant uuid,p_plan uuid,p_confirmed_level text,p_expected_plan uuid,p_expected_revision bigint,p_start timestamptz,p_dish_limit int,p_ar_limit int,p_reason text,p_request uuid,p_active_items uuid[] default null,p_ar_items uuid[] default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v zaqoota_billing.analytics_published_versions; s zaqoota_billing.restaurant_subscriptions; r zaqoota_billing.analytics_assignment_receipts; payload jsonb; result jsonb;
begin
  if auth.uid() is null then raise exception 'Operator MFA required' using errcode='42501';end if;
  -- Exact existing global billing xact lock must precede receipt replay and stale/null-row checks.
  perform zaqoota_billing.begin_action(p_reason);
  if p_request is null or p_restaurant is null or p_plan is null or p_confirmed_level is null or p_confirmed_level not in ('none','limited','full') then raise exception 'Confirmed package assignment required' using errcode='22023';end if;
  payload:=jsonb_build_array(p_restaurant,p_plan,p_confirmed_level,p_expected_plan,p_expected_revision,p_start,p_dish_limit,p_ar_limit,btrim(p_reason),p_active_items,p_ar_items);
  select * into r from zaqoota_billing.analytics_assignment_receipts where request_id=p_request;
  if found then
    if r.actor<>auth.uid() or r.payload is distinct from payload then raise exception 'Assignment request conflict' using errcode='23514';end if;
    return r.result;
  end if;
  -- Never reuse a request from the older assignment, billing or payment flows.
  if exists(select 1 from zaqoota_billing.command_requests c where c.id=p_request) then raise exception 'Assignment request conflict' using errcode='23514';end if;
  select * into v from zaqoota_billing.analytics_published_versions where plan_version_id=p_plan;
  if not found or v.analytics_level is distinct from p_confirmed_level then raise exception 'Published Analytics level differs from confirmation' using errcode='22023';end if;
  select * into s from zaqoota_billing.restaurant_subscriptions where restaurant_id=p_restaurant for update;
  if s.revision is distinct from p_expected_revision or s.plan_version_id is distinct from p_expected_plan then raise exception 'Subscription changed; preview again' using errcode='40001';end if;
  -- Existing transaction validates paid period, start date, unsettled renewal, capacity and tenant dish selection.
  result:=zaqoota_billing.assign_package_core(p_restaurant,p_plan,p_start,p_dish_limit,p_ar_limit,p_reason,p_request,p_active_items,p_ar_items);
  result:=result||jsonb_build_object('analytics_level',v.analytics_level,'plan_version_id',p_plan);
  insert into zaqoota_billing.analytics_assignment_receipts(request_id,restaurant_id,plan_version_id,analytics_level,actor,payload,result)
  values(p_request,p_restaurant,p_plan,v.analytics_level,auth.uid(),payload,result);
  insert into zaqoota_billing.analytics_current_assignments(restaurant_id,plan_version_id,request_id) values(p_restaurant,p_plan,p_request)
  on conflict(restaurant_id) do update set plan_version_id=excluded.plan_version_id,request_id=excluded.request_id;
  return result;
end$$;

-- Private runtime lookup. A missing marker on an existing legacy plan retains its historical behavior.
-- A marker mismatch or inactive explicit agreement fails closed, not back to legacy.
create function zaqoota_billing.analytics_level(rid uuid) returns text
language plpgsql stable security definer set search_path='' as $$
declare s zaqoota_billing.restaurant_subscriptions; a zaqoota_billing.analytics_current_assignments; v zaqoota_billing.analytics_published_versions; r zaqoota_billing.analytics_assignment_receipts;
begin
  select * into s from zaqoota_billing.restaurant_subscriptions where restaurant_id=rid;
  select * into a from zaqoota_billing.analytics_current_assignments where restaurant_id=rid;
  select * into v from zaqoota_billing.analytics_published_versions where plan_version_id=s.plan_version_id;
  if a.restaurant_id is null and v.plan_version_id is null then return 'legacy';end if;
  if a.restaurant_id is null or v.plan_version_id is null or a.plan_version_id is distinct from s.plan_version_id then return 'none';end if;
  select * into r from zaqoota_billing.analytics_assignment_receipts where request_id=a.request_id and restaurant_id=rid and plan_version_id=s.plan_version_id;
  if not found or r.analytics_level is distinct from v.analytics_level or not exists(select 1 from zaqoota_billing.plan_versions p where p.id=v.plan_version_id and p.published_at is not null) then return 'none';end if;
  if not coalesce(s.status in ('active','suspended') and s.starts_at<=now() and s.paid_until>s.starts_at and coalesce(s.grace_until,s.paid_until)>now() and not(s.status='suspended' and s.suspension_scope='full'),false) then return 'none';end if;
  return v.analytics_level;
end$$;

create function public.get_owner_analytics_access(p_restaurant uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or p_restaurant is null or not(public.is_admin() or exists(select 1 from public.restaurant_members m where m.restaurant_id=p_restaurant and m.user_id=auth.uid() and m.role::text='owner')) then raise exception 'Restaurant analytics access denied' using errcode='42501';end if;
  return jsonb_build_object('restaurant_id',p_restaurant,'level',case when public.is_admin() then 'full' else zaqoota_billing.analytics_level(p_restaurant) end);
end$$;
create function zaqoota_billing.assert_analytics_full(p_restaurant uuid) returns void
language plpgsql stable security definer set search_path='' as $$
begin
 if public.get_owner_analytics_access(p_restaurant)->>'level' not in ('legacy','full') then raise exception 'Full Analytics is not included in this agreement' using errcode='42501';end if;
end$$;
-- Preserve old SECURITY INVOKER menu analytics behavior for legacy, including original member/RLS check.
create function public.assert_legacy_analytics_full(p_restaurant uuid) returns void
language plpgsql stable security definer set search_path='' as $$
declare level text;
begin
 if auth.uid() is null or p_restaurant is null or not(public.is_admin() or public.is_member(p_restaurant)) then raise exception 'Restaurant analytics access denied' using errcode='42501';end if;
 if public.is_admin() then return;end if;
 level:=zaqoota_billing.analytics_level(p_restaurant);
 if level='legacy' then return;end if;
 if level<>'full' or not exists(select 1 from public.restaurant_members m where m.restaurant_id=p_restaurant and m.user_id=auth.uid() and m.role::text='owner') then raise exception 'Full Analytics is not included in this agreement' using errcode='42501';end if;
end$$;
revoke all on function zaqoota_billing.analytics_level(uuid),zaqoota_billing.assert_analytics_full(uuid) from public,anon,authenticated,service_role;
revoke all on function public.operator_publish_analytics_package(uuid,text,text,uuid),public.operator_preview_analytics_assignment(uuid,uuid),public.operator_assign_analytics_package(uuid,uuid,text,uuid,bigint,timestamptz,int,int,text,uuid,uuid[],uuid[]),public.operator_assign_package(uuid,uuid,timestamptz,int,int,text,uuid,uuid[],uuid[]),public.get_owner_analytics_access(uuid),public.assert_legacy_analytics_full(uuid) from public,anon,service_role;
grant execute on function public.operator_publish_analytics_package(uuid,text,text,uuid),public.operator_preview_analytics_assignment(uuid,uuid),public.operator_assign_analytics_package(uuid,uuid,text,uuid,bigint,timestamptz,int,int,text,uuid,uuid[],uuid[]),public.operator_assign_package(uuid,uuid,timestamptz,int,int,text,uuid,uuid[],uuid[]),public.get_owner_analytics_access(uuid),public.assert_legacy_analytics_full(uuid) to authenticated;

create or replace function public.get_owner_analytics(p_restaurant uuid, p_days integer default 7)
returns jsonb
language plpgsql stable security invoker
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
  if (select auth.uid()) is null or p_restaurant is null or
     not (public.is_member(p_restaurant) or public.is_admin()) then
    raise exception 'Restaurant analytics access denied' using errcode = '42501';
  end if;
  perform public.assert_legacy_analytics_full(p_restaurant);
  first_day := today - (p_days - 1);
  with recent as materialized (
    select e.event_type, e.item_id, (e.created_at at time zone 'UTC')::date as day
    from public.menu_events e
    where e.restaurant_id = p_restaurant
      and e.created_at >= (first_day::timestamp at time zone 'UTC')
      and e.created_at <= now()
  ), per_day as (
    select day,
      count(*) filter (where event_type = 'menu_open') as menu_open,
      count(*) filter (where event_type = 'item_view') as item_view,
      count(*) filter (where event_type = 'ar_start') as ar_start,
      count(*) filter (where event_type = 'ar_failed') as ar_failed
    from recent group by day
  ), days as (
    select first_day + n as date,
      coalesce(d.menu_open, 0) as menu_open, coalesce(d.item_view, 0) as item_view,
      coalesce(d.ar_start, 0) as ar_start, coalesce(d.ar_failed, 0) as ar_failed
    from pg_catalog.generate_series(0, p_days - 1) n
    left join per_day d on d.day = first_day + n
  ), dishes as (
    select m.id as item_id, coalesce(nullif(btrim(m.name), ''), 'Unavailable or deleted dish') as name,
      count(*) as views
    from recent r left join public.menu_items m
      on m.id = r.item_id and m.restaurant_id = p_restaurant
    where r.event_type = 'item_view'
    group by m.id, m.name
  ), top_dishes as (
    select * from dishes order by views desc, name, item_id nulls last limit 10
  )
  select jsonb_build_object(
    'restaurant_id', p_restaurant, 'days', p_days,
    'start_date', first_day, 'end_date', today, 'generated_at', now(), 'time_zone', 'UTC',
    'totals', (select jsonb_build_object('menu_open', sum(menu_open), 'item_view', sum(item_view),
      'ar_start', sum(ar_start), 'ar_failed', sum(ar_failed)) from days),
    'daily', (select jsonb_agg(to_jsonb(d) order by d.date) from days d),
    'popular_dishes', coalesce((select jsonb_agg(to_jsonb(t) order by views desc, name, item_id nulls last) from top_dishes t), '[]'::jsonb),
    'unattributed_dish_views', coalesce((select sum(views) from dishes where item_id is null), 0)
  ) into report;
  return report;
end;
$$;

alter function public.get_owner_operations_analytics(uuid,integer) set schema zaqoota_billing;
revoke all on function zaqoota_billing.get_owner_operations_analytics(uuid,integer) from public,anon,authenticated,service_role;
create function public.get_owner_operations_analytics(p_restaurant uuid,p_days integer default 7) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform zaqoota_billing.assert_analytics_full(p_restaurant);
  return zaqoota_billing.get_owner_operations_analytics(p_restaurant,p_days);
end$$;
revoke all on function public.get_owner_operations_analytics(uuid,integer) from public,anon,service_role;
grant execute on function public.get_owner_operations_analytics(uuid,integer) to authenticated;
alter function public.get_owner_analytics_v2(uuid,integer,date) set schema zaqoota_billing;
revoke all on function zaqoota_billing.get_owner_analytics_v2(uuid,integer,date) from public,anon,authenticated,service_role;
create function public.get_owner_analytics_v2(p_restaurant uuid,p_days integer default 7,p_end date default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform zaqoota_billing.assert_analytics_full(p_restaurant);
  return zaqoota_billing.get_owner_analytics_v2(p_restaurant,p_days,p_end);
end$$;
revoke all on function public.get_owner_analytics_v2(uuid,integer,date) from public,anon,service_role;
grant execute on function public.get_owner_analytics_v2(uuid,integer,date) to authenticated;
alter function public.get_owner_order_history(uuid,integer,date,integer,text,text,integer) set schema zaqoota_billing;
revoke all on function zaqoota_billing.get_owner_order_history(uuid,integer,date,integer,text,text,integer) from public,anon,authenticated,service_role;
create function public.get_owner_order_history(p_restaurant uuid,p_days integer,p_end date,p_page integer default 1,p_status text default null,p_table text default null,p_order_no integer default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform zaqoota_billing.assert_analytics_full(p_restaurant);
  return zaqoota_billing.get_owner_order_history(p_restaurant,p_days,p_end,p_page,p_status,p_table,p_order_no);
end$$;
revoke all on function public.get_owner_order_history(uuid,integer,date,integer,text,text,integer) from public,anon,service_role;
grant execute on function public.get_owner_order_history(uuid,integer,date,integer,text,text,integer) to authenticated;
alter function public.get_owner_engagement_analytics(uuid,integer,date) set schema zaqoota_billing;
revoke all on function zaqoota_billing.get_owner_engagement_analytics(uuid,integer,date) from public,anon,authenticated,service_role;
create function public.get_owner_engagement_analytics(p_restaurant uuid,p_days integer,p_end date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform zaqoota_billing.assert_analytics_full(p_restaurant);
  return zaqoota_billing.get_owner_engagement_analytics(p_restaurant,p_days,p_end);
end$$;
revoke all on function public.get_owner_engagement_analytics(uuid,integer,date) from public,anon,service_role;
grant execute on function public.get_owner_engagement_analytics(uuid,integer,date) to authenticated;
alter function public.get_owner_activity_history(uuid,integer,date,boolean,text,timestamptz,timestamptz,text) set schema zaqoota_billing;
revoke all on function zaqoota_billing.get_owner_activity_history(uuid,integer,date,boolean,text,timestamptz,timestamptz,text) from public,anon,authenticated,service_role;
create function public.get_owner_activity_history(p_restaurant uuid,p_days integer,p_end date,p_all_time boolean default true,p_action text default null,p_snapshot timestamptz default null,p_before_time timestamptz default null,p_before_id text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform zaqoota_billing.assert_analytics_full(p_restaurant);
  return zaqoota_billing.get_owner_activity_history(p_restaurant,p_days,p_end,p_all_time,p_action,p_snapshot,p_before_time,p_before_id);
end$$;
revoke all on function public.get_owner_activity_history(uuid,integer,date,boolean,text,timestamptz,timestamptz,text) from public,anon,service_role;
grant execute on function public.get_owner_activity_history(uuid,integer,date,boolean,text,timestamptz,timestamptz,text) to authenticated;
alter function public.get_owner_report_details(uuid,integer,date,text,integer) set schema zaqoota_billing;
revoke all on function zaqoota_billing.get_owner_report_details(uuid,integer,date,text,integer) from public,anon,authenticated,service_role;
create function public.get_owner_report_details(p_restaurant uuid,p_days integer,p_end date,p_report text,p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform zaqoota_billing.assert_analytics_full(p_restaurant);
  return zaqoota_billing.get_owner_report_details(p_restaurant,p_days,p_end,p_report,p_page);
end$$;
revoke all on function public.get_owner_report_details(uuid,integer,date,text,integer) from public,anon,service_role;
grant execute on function public.get_owner_report_details(uuid,integer,date,text,integer) to authenticated;

-- Overview-only payload uses the same bounded full aggregation privately. No extra report fields cross the API boundary.
create function public.get_owner_analytics_overview(p_restaurant uuid,p_days integer default 7,p_end date default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare data jsonb; access text;
begin
 access:=public.get_owner_analytics_access(p_restaurant)->>'level';
 if access not in ('legacy','full','limited') then raise exception 'Analytics is not included in this agreement' using errcode='42501';end if;
 data:=zaqoota_billing.get_owner_analytics_v2(p_restaurant,p_days,p_end);
 return jsonb_build_object(
  'restaurant_id',data->'restaurant_id','days',data->'days','start_date',data->'start_date','end_date',data->'end_date','previous_start',data->'previous_start',
  'time_zone',data->'time_zone','generated_at',data->'generated_at','today_included',data->'today_included',
  'daily',(select jsonb_agg(jsonb_build_object('day',d->'day','batches',d->'batches','served',d->'served','cancelled',d->'cancelled','submitted',d->'submitted','confirmed',d->'confirmed','order_value_pkr',d->'order_value_pkr','attested_minor',d->'attested_minor') order by i) from jsonb_array_elements(data->'daily') with ordinality as x(d,i)),
  'breakdowns',jsonb_build_object('hours',coalesce((select jsonb_agg(jsonb_build_object('label',b->'label','value',b->'value') order by i) from jsonb_array_elements(data->'breakdowns'->'hours') with ordinality as p(b,i)),'[]'::jsonb),'items',coalesce((select jsonb_agg(jsonb_build_object('label',b->'label','value',b->'value') order by i) from jsonb_array_elements(data->'breakdowns'->'items') with ordinality as p(b,i)),'[]'::jsonb),'tables',coalesce((select jsonb_agg(jsonb_build_object('label',b->'label','value',b->'value') order by i) from jsonb_array_elements(data->'breakdowns'->'tables') with ordinality as p(b,i)),'[]'::jsonb)));
end$$;
revoke all on function public.get_owner_analytics_overview(uuid,integer,date) from public,anon,service_role;
grant execute on function public.get_owner_analytics_overview(uuid,integer,date) to authenticated;
-- menu_events is analytics-only telemetry; operational table and feature policies stay unchanged.
-- Preserve legacy permissive policies exactly; add an AND restriction only for explicit tiers.
do $$begin
  if not exists(select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='menu_events' and c.relrowsecurity)
  then raise exception 'Existing menu_events RLS must be verified before Analytics entitlement release' using errcode='23514';end if;
  if pg_catalog.has_schema_privilege('authenticated','zaqoota_billing','USAGE') then raise exception 'Billing helpers must remain private' using errcode='23514';end if;
end$$;
create function zaqoota_billing.analytics_raw_events_allowed(rid uuid) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare level text;
begin
 if auth.uid() is not null and public.is_admin() then return true;end if;
 level:=zaqoota_billing.analytics_level(rid);
 if level='legacy' then return true;end if;
 return level='full' and auth.uid() is not null and exists(select 1 from public.restaurant_members m where m.restaurant_id=rid and m.user_id=auth.uid() and m.role::text='owner');
end$$;
revoke all on function zaqoota_billing.analytics_raw_events_allowed(uuid) from public,anon,service_role;
-- PostgreSQL stored policy invokes its function OID; no schema USAGE is granted to the browser role.
grant execute on function zaqoota_billing.analytics_raw_events_allowed(uuid) to authenticated;
create policy analytics_explicit_event_read_scope on public.menu_events as restrictive for select to authenticated
using((select zaqoota_billing.analytics_raw_events_allowed(restaurant_id)));
commit;
