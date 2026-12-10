begin;
set local lock_timeout = '5s';

-- This is intentionally separate from the manager path and paid checkout.
-- A waiter closes an eligible visit without recording payment or a stamp.
create function public.foodlantern_waiter_close_visit(p_restaurant uuid,p_session uuid)
returns boolean language plpgsql security definer set search_path='' as $close$
declare actor uuid:=auth.uid(); table_label text; floor_mode text;
begin
  if actor is null or not exists(
    select 1 from zaqoota_service.staff s where s.restaurant_id=p_restaurant and s.user_id=actor
      and s.role='waiter' and s.availability='available'
  ) then raise exception 'Available waiter access required' using errcode='42501'; end if;
  select s.table_key into table_label from zaqoota_orders.dining_sessions s
    where s.id=p_session and s.restaurant_id=p_restaurant and s.status='open';
  if not found then return false; end if;

  -- Use the same mode lock as the manager setting. In Shared floor lock the
  -- table before the roster, like claim_table. In Fixed mode lock the waiter
  -- before the fixed assignment (removing staff can also remove assignments).
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('foodlantern_floor_mode:'||p_restaurant::text,0));
  select p.mode into floor_mode from zaqoota_shared_floor.policies p where p.restaurant_id=p_restaurant;
  if floor_mode='shared' then
    perform 1 from zaqoota_service.active_tables t
      where (t.restaurant_id,t.table_key)=(p_restaurant,table_label) for update;
    if not found then return false; end if;
  end if;
  perform 1 from zaqoota_service.staff s where s.restaurant_id=p_restaurant and s.user_id=actor
    and s.role='waiter' and s.availability='available' for share nowait;
  if not found then raise exception 'Available waiter access required' using errcode='42501'; end if;
  if floor_mode='shared' then
    if zaqoota_shared_floor.handling_waiter(p_restaurant,table_label) is distinct from actor then
      raise exception 'You no longer cover this table' using errcode='42501';
    end if;
  else
    perform 1 from zaqoota_service.staff_table_assignments a
      where a.restaurant_id=p_restaurant and a.table_key=table_label and a.user_id=actor for share;
    if not found then raise exception 'You no longer cover this table' using errcode='42501'; end if;
  end if;

  -- The owner billing setting takes this row exclusively when enabling billing.
  perform 1 from public.restaurants r where r.id=p_restaurant for share;
  perform 1 from zaqoota_orders.dining_sessions s where s.id=p_session and s.restaurant_id=p_restaurant
    and s.table_key=table_label and s.status='open' for update;
  if not found then return false; end if;
  if exists(select 1 from zaqoota_visit_billing.active_terms a where a.restaurant_id=p_restaurant)
    or exists(select 1 from zaqoota_visit_billing.visit_terms v where v.restaurant_id=p_restaurant and v.session_id=p_session)
  then raise exception 'Use the visit bill to close this table' using errcode='23514'; end if;
  if not exists(select 1 from zaqoota_orders.order_batches b where b.restaurant_id=p_restaurant and b.session_id=p_session)
    or exists(select 1 from zaqoota_orders.order_batches b where b.restaurant_id=p_restaurant and b.session_id=p_session
      and b.status in ('submitted','confirmed'))
  then raise exception 'Serve or cancel open orders before closing this table session' using errcode='23514'; end if;

  update zaqoota_orders.dining_sessions set status='closed',closed_at=clock_timestamp()
    where id=p_session and restaurant_id=p_restaurant and status='open';
  if not found then return false; end if;
  insert into zaqoota_orders.activity_events(restaurant_id,session_id,actor_user_id,action)
    values(p_restaurant,p_session,actor,'session_closed');
  return true;
end;
$close$;
revoke all on function public.foodlantern_waiter_close_visit(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_waiter_close_visit(uuid,uuid) to authenticated;

-- Add one capability to the existing queue API. Keep its filtering, body and
-- ACLs intact; fail closed if the insertion point changed.
do $capability$
declare
  target regprocedure:='public.foodlantern_staff_order_queue(uuid)'::regprocedure;
  original text:=pg_catalog.pg_get_functiondef(target);
  anchor constant text:='return jsonb_set(q,''{sessions}'',sessions,false);';
  revised text;
begin
  if (length(original)-length(replace(original,anchor,'')))<>length(anchor) then
    raise exception 'Unexpected staff order queue definition';
  end if;
  revised:=replace(original,anchor,$field$
return jsonb_set(q,'{sessions}',sessions,false) || jsonb_build_object('waiter_can_close_visits',
    not exists(select 1 from zaqoota_visit_billing.active_terms a where a.restaurant_id=p_restaurant)
    and exists(select 1 from zaqoota_service.staff s where s.restaurant_id=p_restaurant
                  and s.user_id=auth.uid() and s.role='waiter' and s.availability='available'));
$field$);
  execute revised;
end;
$capability$;
commit;
