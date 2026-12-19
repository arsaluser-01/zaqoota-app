begin;
set local lock_timeout = '5s';

-- An all-cancelled, unbilled visit is not a sale. Keep the existing
-- paid checkout and billing-off closure paths unchanged.
create function public.foodlantern_close_cancelled_visit(p_restaurant uuid,p_session uuid)
returns boolean language plpgsql security definer set search_path='' as $close$
declare actor uuid:=auth.uid();
begin
  if actor is null or zaqoota_service.can_manage(p_restaurant) is not true then
    raise exception 'Owner or manager access required' using errcode='42501';
  end if;

  -- Order submission, bill issue and payment confirmation lock this visit
  -- before writing. Recheck the current state, not the caller's snapshot.
  perform 1 from zaqoota_orders.dining_sessions s
    where (s.restaurant_id,s.id)=(p_restaurant,p_session) and s.status='open'
    for update;
  if not found then return false; end if;
  if not exists(select 1 from zaqoota_visit_billing.visit_terms v
    where (v.restaurant_id,v.session_id)=(p_restaurant,p_session)) then return false; end if;
  if not exists(select 1 from zaqoota_orders.order_batches b
    where (b.restaurant_id,b.session_id)=(p_restaurant,p_session))
    or exists(select 1 from zaqoota_orders.order_batches b
      where (b.restaurant_id,b.session_id)=(p_restaurant,p_session) and b.status is distinct from 'cancelled')
    then return false; end if;

  -- A request alone is not an issued bill. Preserve its history, but do not
  -- allow this path after issue, mismatch, or any recorded financial event.
  if exists(select 1 from zaqoota_visit_billing.bill_requests r
      where (r.restaurant_id,r.session_id)=(p_restaurant,p_session)
        and (r.issued_at is not null or r.mismatch_at is not null))
    or exists(select 1 from zaqoota_visit_billing.bills b
      where (b.restaurant_id,b.session_id)=(p_restaurant,p_session))
    or exists(select 1 from zaqoota_visit_billing.payments p
      where (p.restaurant_id,p.session_id)=(p_restaurant,p_session))
    then return false; end if;

  update zaqoota_orders.dining_sessions set status='closed',closed_at=clock_timestamp()
    where (restaurant_id,id)=(p_restaurant,p_session) and status='open';
  if not found then return false; end if;
  insert into zaqoota_orders.activity_events(restaurant_id,session_id,actor_user_id,action,reason)
    values(p_restaurant,p_session,actor,'session_closed','All tickets cancelled; no payment recorded.');
  return true;
end;
$close$;
revoke all on function public.foodlantern_close_cancelled_visit(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_close_cancelled_visit(uuid,uuid) to authenticated;

commit;
