-- A duplicate receipt must not leave the same one-time operator code reusable
-- against a different receipt reference during its remaining validity window.
create or replace function public.loyalty_operate(
  p_restaurant uuid, p_code uuid, p_action text, p_purchase_reference text, p_purchase_minor integer
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  program zaqoota_loyalty.programs;
  member zaqoota_loyalty.members;
  ref text := nullif(lower(btrim(p_purchase_reference)), '');
  delta integer;
  transaction_id uuid;
begin
  if not zaqoota_loyalty.can_operate(p_restaurant) then
    raise exception 'Loyalty staff access required' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('check','award','redeem') then
    raise exception 'Invalid loyalty action' using errcode = '22023';
  end if;

  select p.* into program from zaqoota_loyalty.programs p join public.restaurants r on r.id = p.restaurant_id
    where p.restaurant_id = p_restaurant and r.is_published and p.enabled for share of p;
  if not found then return jsonb_build_object('status','disabled'); end if;
  select * into member from zaqoota_loyalty.members where restaurant_id = p_restaurant
    and code_hash = sha256(uuid_send(p_code)) for update;
  if not found or member.code_expires_at <= clock_timestamp() or member.code_revision <> program.revision
    or (p_action <> 'check' and member.code_action <> p_action) then
    return jsonb_build_object('status','invalid_code');
  end if;

  if p_action = 'check' then
    return jsonb_build_object('status','valid', 'action',member.code_action,'balance',member.balance,
      'minimum_minor',program.minimum_minor,'target',program.target,'reward',program.reward);
  elsif p_action = 'award' then
    if ref is null or char_length(ref) > 80 or (p_purchase_minor is not null and p_purchase_minor < 0)
      or (program.minimum_minor > 0 and coalesce(p_purchase_minor, -1) < program.minimum_minor) then
      return jsonb_build_object('status','invalid_purchase');
    end if;
    delta := 1;
  else
    if member.balance < program.target then return jsonb_build_object('status','insufficient'); end if;
    delta := -program.target;
    ref := null;
  end if;

  insert into zaqoota_loyalty.ledger (restaurant_id, member_id, actor_id, kind, delta, balance_after,
    purchase_reference, purchase_minor, reward)
  values (p_restaurant, member.id, auth.uid(), p_action, delta, member.balance + delta, ref,
    case when p_action = 'award' then p_purchase_minor end, case when p_action = 'redeem' then program.reward end)
  on conflict (restaurant_id, purchase_reference) do nothing returning id into transaction_id;
  if not found then
    update zaqoota_loyalty.members set code_hash = null, code_action = null,
      code_expires_at = null, code_revision = null
      where restaurant_id = p_restaurant and id = member.id;
    return jsonb_build_object('status','duplicate_purchase');
  end if;

  update zaqoota_loyalty.members set balance = balance + delta, code_hash = null, code_action = null,
    code_expires_at = null, code_revision = null,
    last_redemption_at = case when p_action = 'redeem' then clock_timestamp() else last_redemption_at end
    where restaurant_id = p_restaurant and id = member.id;
  return jsonb_build_object('status','confirmed','balance',member.balance + delta,'transaction_id',transaction_id,
    'reward',case when p_action = 'redeem' then program.reward end);
end;
$$;
