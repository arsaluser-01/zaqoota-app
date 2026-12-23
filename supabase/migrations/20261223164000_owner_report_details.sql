-- Prototype report-specific details, read-only, bounded and tenant scoped.
-- No customer identifiers, raw actor IDs, private comment, purchase reference or credentials.
create function public.get_owner_report_details(p_restaurant uuid,p_days integer,p_end date,p_report text,p_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date:=(now() at time zone 'Asia/Karachi')::date; from_at timestamptz; to_at timestamptz; result jsonb;
begin
 if (select auth.uid()) is null or p_restaurant is null or not(public.is_admin() or exists(select 1 from public.restaurant_members m where m.restaurant_id=p_restaurant and m.user_id=(select auth.uid()) and m.role::text='owner')) then raise exception 'Restaurant analytics access denied' using errcode='42501'; end if;
 if p_days is null or p_days not in(7,30,90) or p_end is null or p_end>today or p_end<today-365 or p_page is null or p_page not between 1 and 100000 or p_report is null or p_report not in('bills','cancellations','offers','dishes','variants','engagement','3d','kitchen','requests','team','feedback','loyalty') then raise exception 'Invalid report details filter' using errcode='22023'; end if;
 from_at:=(p_end-(p_days-1))::timestamp at time zone 'Asia/Karachi';
 to_at:=least(now(),(p_end+1)::timestamp at time zone 'Asia/Karachi');
 with batches as not materialized(
  select b.id,b.batch_no,b.session_id,b.status,b.created_at,b.confirmed_at,b.served_at,b.cancelled_at,b.cancellation_reason,b.confirmed_by,b.served_by,s.table_key
  from zaqoota_orders.order_batches b left join zaqoota_orders.dining_sessions s on s.id=b.session_id and s.restaurant_id=p_restaurant
  where b.restaurant_id=p_restaurant and b.created_at>=from_at and b.created_at<to_at
 ), lines as not materialized(
  select l.*,b.batch_no,b.status,b.created_at,b.table_key from batches b join zaqoota_orders.order_lines l on l.batch_id=b.id and l.restaurant_id=p_restaurant
 ), views as (
  select e.item_id,count(*) filter(where e.event_type='item_view') as views,count(*) filter(where e.event_type='ar_start') as ar_starts,
    count(*) filter(where e.event_type='ar_failed') as ar_errors,count(distinct (e.created_at at time zone 'Asia/Karachi')::date) filter(where e.event_type='item_view') as view_days
  from public.menu_events e where e.restaurant_id=p_restaurant and e.created_at>=from_at and e.created_at<to_at and e.item_id is not null group by e.item_id
 ), inline_views as (
  select subject_id,sum(views) as total from zaqoota_traffic.engagement_daily
  where restaurant_id=p_restaurant and event_kind='inline_3d_view' and day between p_end-(p_days-1) and p_end group by subject_id
 ), inline_coverage as (
  select installed_at from zaqoota_traffic.engagement_coverage where singleton
 ), dish_groups as (
  select l.menu_item_id,l.offer_id,l.item_name,coalesce(c.name,'Unattributed / offer') category,sum(l.quantity) qty,
    sum(l.quantity*l.unit_price) filter(where l.currency='PKR') val
  from lines l left join public.menu_items m on m.id=l.menu_item_id and m.restaurant_id=p_restaurant
  left join public.categories c on c.id=m.category_id and c.restaurant_id=p_restaurant
  where l.status<>'cancelled' group by l.menu_item_id,l.offer_id,l.item_name,c.name
 ), variants as (
  select l.item_name,coalesce(c->>'kind','Unknown') kind,coalesce(nullif(c->>'name',''),'Unknown') option,sum(l.quantity) qty,count(*) selections
  from lines l cross join lateral jsonb_array_elements(l.components) c where l.status<>'cancelled' and c->>'kind' in('size','modifier')
  group by l.item_name,c->>'kind',coalesce(nullif(c->>'name',''),'Unknown')
 ), requests as not materialized(
  select * from public.table_service_requests r where restaurant_id=p_restaurant and created_at>=from_at and created_at<to_at
 ), actors as (
  select served_by actor from batches where served_by is not null and status='served'
  union select confirmed_by from batches where confirmed_by is not null
  union select accepted_by from requests where accepted_by is not null
 ), served_stats as (
  select served_by actor,count(*) served,percentile_cont(.5) within group(order by extract(epoch from served_at-confirmed_at)/60) filter(where served_at>=confirmed_at and confirmed_at>=created_at) median
  from batches where served_by is not null and status='served' group by served_by
 ), request_stats as (
  select accepted_by actor,count(*) filter(where status='completed') completed from requests where accepted_by is not null group by accepted_by
 ), team_named as (
  select coalesce(nullif(btrim(s.display_name),''),'Unnamed team member '||row_number() over(order by a.actor)) label,
    coalesce(s.role,m.role::text,'Former / unassigned') role,
    coalesce(z.served,0) served,z.median,coalesce(r.completed,0) completed,a.actor
  from actors a left join zaqoota_service.staff s on s.user_id=a.actor and s.restaurant_id=p_restaurant
  left join public.restaurant_members m on m.user_id=a.actor and m.restaurant_id=p_restaurant
  left join served_stats z on z.actor=a.actor left join request_stats r on r.actor=a.actor
 ), data as materialized (
  select b.recorded_at sort_time,0::numeric sort_rank,b.session_id::text sort_key,
   jsonb_build_array(to_char(b.recorded_at at time zone 'Asia/Karachi','YYYY-MM-DD HH24:MI'),s.table_key,b.menu_subtotal_minor::numeric/100,b.discounts_minor::numeric/100,b.tax_minor::numeric/100,b.total_minor::numeric/100,
    case when exists(select 1 from zaqoota_visit_billing.payments p where p.session_id=b.session_id and p.restaurant_id=p_restaurant) then 'Staff confirmed' else 'Not confirmed' end) cells
  from zaqoota_visit_billing.bills b left join zaqoota_orders.dining_sessions s on s.id=b.session_id and s.restaurant_id=p_restaurant
  where p_report='bills' and b.restaurant_id=p_restaurant and b.recorded_at>=from_at and b.recorded_at<to_at
  union all
  select b.created_at,0,b.id::text,jsonb_build_array(b.batch_no,to_char(b.created_at at time zone 'Asia/Karachi','YYYY-MM-DD HH24:MI'),b.table_key,
    (select left(string_agg(l.item_name||' × '||l.quantity,', ' order by l.item_name),400) from zaqoota_orders.order_lines l where l.batch_id=b.id and l.restaurant_id=p_restaurant),
    coalesce(nullif(left(b.cancellation_reason,400),''),'No reason recorded'),
    (select sum(l.quantity*l.unit_price) from zaqoota_orders.order_lines l where l.batch_id=b.id and l.restaurant_id=p_restaurant and l.currency='PKR'))
  from batches b where p_report='cancellations' and b.status='cancelled'
  union all
  select l.created_at,0,l.id::text,jsonb_build_array(l.item_name,l.batch_no,to_char(l.created_at at time zone 'Asia/Karachi','YYYY-MM-DD HH24:MI'),l.table_key,l.quantity,
    case when l.status='served' and l.listed_unit_price is not null and l.currency='PKR' then l.quantity*greatest(l.listed_unit_price-l.unit_price,0) end,
    case when l.currency='PKR' then l.quantity*l.unit_price end)
  from lines l where p_report='offers' and l.offer_id is not null and l.status<>'cancelled'
  union all
  select null::timestamptz,g.qty::numeric,coalesce(g.menu_item_id::text,g.offer_id::text,'')||g.item_name,jsonb_build_array(g.item_name,g.category,g.qty,g.val,case when g.menu_item_id is not null then coalesce(v.views,0) end)
  from dish_groups g left join views v on v.item_id=g.menu_item_id where p_report='dishes'
  union all
  select null::timestamptz,v.qty::numeric,v.item_name||v.kind||v.option,jsonb_build_array(v.item_name,v.kind,v.option,v.qty,v.selections) from variants v where p_report='variants'
  union all
  select null::timestamptz,v.views::numeric,v.item_id::text,jsonb_build_array(coalesce(m.name,'Unavailable / deleted dish'),coalesce(c.name,'Unattributed'),v.views,v.view_days)
  from views v left join public.menu_items m on m.id=v.item_id and m.restaurant_id=p_restaurant left join public.categories c on c.id=m.category_id and c.restaurant_id=p_restaurant where p_report='engagement' and v.views>0
  union all
  select null::timestamptz,coalesce(v.ar_starts,0)::numeric+coalesce(i.total,0),coalesce(v.item_id,i.subject_id)::text,jsonb_build_array(coalesce(m.name,'Unavailable / deleted dish'),coalesce(v.ar_starts,0),coalesce(v.ar_errors,0),coalesce(v.views,0),
   case when (select (installed_at at time zone 'Asia/Karachi')::date from inline_coverage)<=p_end then coalesce(i.total,0) end)
  from views v full join inline_views i on i.subject_id=v.item_id left join public.menu_items m on m.id=coalesce(v.item_id,i.subject_id) and m.restaurant_id=p_restaurant
  where p_report='3d' and (coalesce(v.ar_starts,0)>0 or coalesce(v.ar_errors,0)>0 or coalesce(i.total,0)>0)
  union all
  select b.created_at,0,b.id::text,jsonb_build_array(b.batch_no,b.table_key,
    (select left(string_agg(l.item_name||' × '||l.quantity,', ' order by l.item_name),400) from zaqoota_orders.order_lines l where l.batch_id=b.id and l.restaurant_id=p_restaurant),
    case when b.confirmed_at>=b.created_at then round(extract(epoch from b.confirmed_at-b.created_at)/60,1) end,
    case when b.served_at>=b.confirmed_at and b.confirmed_at>=b.created_at then round(extract(epoch from b.served_at-b.confirmed_at)/60,1) end,
    case when b.served_at>=b.created_at then round(extract(epoch from b.served_at-b.created_at)/60,1) end,
    to_char(b.created_at at time zone 'Asia/Karachi','YYYY-MM-DD HH24:MI'))
  from batches b where p_report='kitchen' and b.status='served'
  union all
  select r.created_at,0,r.id::text,jsonb_build_array(to_char(r.created_at at time zone 'Asia/Karachi','YYYY-MM-DD HH24:MI'),r.table_key,r.kind,r.status,
    case when r.accepted_at>=r.created_at then round(extract(epoch from r.accepted_at-r.created_at)/60,1) end,
    case when r.completed_at>=r.created_at then round(extract(epoch from r.completed_at-r.created_at)/60,1) end)
  from requests r where p_report='requests'
  union all
  select null::timestamptz,t.served::numeric,t.actor::text,jsonb_build_array(t.label,t.role,t.served,t.median,t.completed) from team_named t where p_report='team'
  union all
  select f.created_at,0,f.id::text,jsonb_build_array(to_char(f.created_at at time zone 'Asia/Karachi','YYYY-MM-DD HH24:MI'),f.table_label,f.overall,f.food,f.service,f.cleanliness,f.value,
    case when f.archived_at is not null then 'Archived' when f.reviewed_at is not null then 'Reviewed' else 'Needs review' end)
  from zaqoota_feedback.responses f where p_report='feedback' and f.restaurant_id=p_restaurant and f.created_at>=from_at and f.created_at<to_at
  union all
  select l.created_at,0,l.id::text,jsonb_build_array(to_char(l.created_at at time zone 'Asia/Karachi','YYYY-MM-DD HH24:MI'),l.kind,l.delta,l.balance_after,l.source)
  from zaqoota_loyalty.ledger l where p_report='loyalty' and l.restaurant_id=p_restaurant and l.created_at>=from_at and l.created_at<to_at
 ), page as (
  select * from data order by sort_time desc nulls last,sort_rank desc,sort_key limit 25 offset (p_page-1)*25
 )
 select jsonb_build_object('restaurant_id',p_restaurant,'days',p_days,'end_date',p_end,'report',p_report,'page',p_page,'total',(select count(*) from data),
    'rows',coalesce((select jsonb_agg(cells order by sort_time desc nulls last,sort_rank desc,sort_key) from page),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.get_owner_report_details(uuid,integer,date,text,integer) from public,anon;
grant execute on function public.get_owner_report_details(uuid,integer,date,text,integer) to authenticated;
