begin;
set local lock_timeout = '5s';

-- Keep the API shape for clients that have not yet refreshed. This endpoint
-- verifies codes and fulfills rewards; only the paid-visit endpoint earns stamps.
create or replace function public.loyalty_operate(
  p_restaurant uuid, p_code uuid, p_action text, p_purchase_reference text, p_purchase_minor integer
)
returns jsonb language plpgsql security definer set search_path = '' as $loyalty$
declare
  program zaqoota_loyalty.programs;
  member zaqoota_loyalty.members;
  transaction_id uuid;
begin
  if not zaqoota_loyalty.can_operate(p_restaurant) then
    raise exception 'Loyalty staff access required' using errcode = '42501';
  end if;
  if p_action = 'award' then
    return jsonb_build_object('status','visit_award_required');
  end if;
  if p_action is null or p_action not in ('check','redeem') then
    raise exception 'Invalid loyalty action' using errcode = '22023';
  end if;

  select p.* into program from zaqoota_loyalty.programs p join public.restaurants r on r.id = p.restaurant_id
    where p.restaurant_id = p_restaurant and r.is_published and p.enabled for share of p;
  if not found then return jsonb_build_object('status','disabled'); end if;
  select * into member from zaqoota_loyalty.members where restaurant_id = p_restaurant
    and code_hash = sha256(uuid_send(p_code)) for update;
  if not found or member.code_expires_at <= clock_timestamp() or member.code_revision <> program.revision
    or (p_action = 'redeem' and member.code_action <> 'redeem') then
    return jsonb_build_object('status','invalid_code');
  end if;

  -- Keep an award code usable on the eligible paid visit after the staff handoff.
  if member.code_action = 'award' then
    return jsonb_build_object('status','visit_award_required');
  end if;
  if p_action = 'check' then
    return jsonb_build_object('status','valid', 'action',member.code_action,'balance',member.balance,
      'minimum_minor',program.minimum_minor,'target',program.target,'reward',program.reward);
  end if;

  if member.balance < program.target then
    return jsonb_build_object('status','insufficient');
  end if;
  insert into zaqoota_loyalty.ledger (restaurant_id, member_id, actor_id, kind, delta, balance_after, reward)
  values (p_restaurant, member.id, auth.uid(), 'redeem', -program.target, member.balance - program.target, program.reward)
  returning id into transaction_id;

  update zaqoota_loyalty.members set balance = balance - program.target, code_hash = null, code_action = null,
    code_expires_at = null, code_revision = null, last_redemption_at = clock_timestamp()
    where restaurant_id = p_restaurant and id = member.id;
  return jsonb_build_object('status','confirmed','balance',member.balance - program.target,'transaction_id',transaction_id,
    'reward',program.reward);
end;
$loyalty$;

revoke all on function public.loyalty_operate(uuid,uuid,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.loyalty_operate(uuid,uuid,text,text,integer) to authenticated;

commit;
