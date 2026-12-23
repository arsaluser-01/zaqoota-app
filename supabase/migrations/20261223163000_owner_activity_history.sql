-- Full, paginated order-event history; read-only and scoped to the owner/admin's restaurant.
-- No actor identity or free-text reason is returned.
create function public.get_owner_activity_history(
 p_restaurant uuid,p_days integer,p_end date,p_all_time boolean default true,
 p_action text default null,p_snapshot timestamptz default null,
 p_before_time timestamptz default null,p_before_id text default null
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date:=(now() at time zone 'Asia/Karachi')::date;
 snapshot_at timestamptz:=coalesce(p_snapshot,now());
 lower_at timestamptz;
 upper_at timestamptz;
 before_id bigint;
 result jsonb;
begin
 if (select auth.uid()) is null or p_restaurant is null or not(public.is_admin() or exists(select 1 from public.restaurant_members m where m.restaurant_id=p_restaurant and m.user_id=(select auth.uid()) and m.role::text='owner')) then raise exception 'Restaurant analytics access denied' using errcode='42501'; end if;
 if p_days is null or p_days not in (7,30,90) or p_end is null or p_end>today or p_end<today-365 or p_all_time is null
 or snapshot_at>now() or (p_action is not null and (length(p_action)>240 or length(p_action)=0))
 or ((p_before_time is null)<>(p_before_id is null))
 or (p_before_id is not null and (p_before_id !~ '^[0-9]{1,19}$' or length(p_before_id)>19))
 then raise exception 'Invalid activity history filter' using errcode='22023'; end if;
 if p_before_id is not null then
   if p_before_id::numeric>9223372036854775807 or p_before_id::numeric<1 or p_before_time>snapshot_at then raise exception 'Invalid activity cursor' using errcode='22023'; end if;
   before_id:=p_before_id::bigint;
 end if;
 lower_at:=(p_end-(p_days-1))::timestamp at time zone 'Asia/Karachi';
 upper_at:=least(snapshot_at,(p_end+1)::timestamp at time zone 'Asia/Karachi');
 with scope as not materialized (
   select e.id,e.session_id,e.batch_id,e.action,e.created_at from zaqoota_orders.activity_events e
   where e.restaurant_id=p_restaurant and e.created_at<snapshot_at and (p_all_time or (e.created_at>=lower_at and e.created_at<upper_at))
 ), action_counts as materialized (
   select action as label,count(*) as value from scope group by action order by value desc,label
 ), matching as (
   select * from scope where p_action is null or action=p_action
 ), page_plus as (
   select * from matching
   where p_before_time is null or (created_at,id)<(p_before_time,before_id)
   order by created_at desc,id desc limit 26
 ), page as (
   select * from page_plus order by created_at desc,id desc limit 25
 ), items as (
   select p.id::text as activity_id,p.action,p.created_at,coalesce(s.table_key,bs.table_key) as table_key,
      b.batch_no as order_no,b.id::text as order_reference
   from page p
   left join zaqoota_orders.order_batches b on b.id=p.batch_id and b.restaurant_id=p_restaurant
   left join zaqoota_orders.dining_sessions s on s.id=p.session_id and s.restaurant_id=p_restaurant
   left join zaqoota_orders.dining_sessions bs on bs.id=b.session_id and bs.restaurant_id=p_restaurant
 )
 select jsonb_build_object('restaurant_id',p_restaurant,'days',p_days,'end_date',p_end,'all_time',p_all_time,
    'snapshot_at',snapshot_at,'total_all_time',case when p_all_time then (select coalesce(sum(value),0) from action_counts) else (select count(*) from zaqoota_orders.activity_events e where e.restaurant_id=p_restaurant and e.created_at<snapshot_at) end,
    'scope_total',(select coalesce(sum(value),0) from action_counts),
    'filtered_total',(select coalesce(sum(value),0) from action_counts where p_action is null or label=p_action),
    'actions',coalesce((select jsonb_agg(to_jsonb(a) order by value desc,label) from action_counts a),'[]'::jsonb),
    'events',coalesce((select jsonb_agg(to_jsonb(i) order by created_at desc,activity_id::bigint desc) from items i),'[]'::jsonb),
    'next_cursor',case when (select count(*) from page_plus)>25 then (select jsonb_build_object('time',created_at,'id',id::text) from page order by created_at asc,id asc limit 1) end
 ) into result;
 return result;
end $$;
revoke all on function public.get_owner_activity_history(uuid,integer,date,boolean,text,timestamptz,timestamptz,text) from public,anon;
grant execute on function public.get_owner_activity_history(uuid,integer,date,boolean,text,timestamptz,timestamptz,text) to authenticated;
