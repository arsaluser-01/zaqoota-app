-- Link an existing reward card to the first, freshly submitted diner batch.
-- Never expose the card ID, hash, balance, or linkage through order responses.
create table zaqoota_visit_billing.visit_loyalty_cards (
  session_id uuid primary key,
  restaurant_id uuid not null,
  member_id uuid not null,
  linked_at timestamptz not null default clock_timestamp(),
  foreign key (session_id, restaurant_id) references zaqoota_orders.dining_sessions(id, restaurant_id) on delete cascade,
  foreign key (restaurant_id, member_id) references zaqoota_loyalty.members(restaurant_id,id) on delete restrict
);
alter table zaqoota_visit_billing.visit_loyalty_cards enable row level security;
revoke all on zaqoota_visit_billing.visit_loyalty_cards from public,anon,authenticated,service_role;
create index visit_loyalty_cards_by_member on zaqoota_visit_billing.visit_loyalty_cards(restaurant_id,member_id);

create function zaqoota_visit_billing.link_first_diner_card(p_result jsonb,p_credential uuid)
returns void language plpgsql set search_path='' as $link$
begin
  if p_credential is null or p_result->>'status' is distinct from 'submitted'
     or p_result->'replayed' is distinct from 'false'::jsonb then return; end if;

  insert into zaqoota_visit_billing.visit_loyalty_cards(session_id,restaurant_id,member_id)
  select b.session_id,b.restaurant_id,m.id
  from zaqoota_orders.order_batches b
  join zaqoota_orders.dining_sessions s on (s.id,s.restaurant_id)=(b.session_id,b.restaurant_id)
  join zaqoota_loyalty.programs p on p.restaurant_id=b.restaurant_id and p.enabled
  join zaqoota_loyalty.members m on m.restaurant_id=b.restaurant_id
    and m.credential_hash=pg_catalog.sha256(pg_catalog.uuid_send(p_credential))
  where b.id=(p_result#>>'{batch,id}')::uuid and b.batch_no=1 and s.status='open'
  on conflict (session_id) do nothing;
end;
$link$;
revoke all on function zaqoota_visit_billing.link_first_diner_card(jsonb,uuid) from public,anon,authenticated,service_role;

-- Preserve the existing validation, account attribution, pricing, replay semantics,
-- and lock lifetime. Use the returned batch only; no independent table claim.
create function public.foodlantern_submit_table_order_with_loyalty(
  p_code text,p_table text,p_access_token uuid,p_idempotency_key uuid,p_lines jsonb,p_loyalty_credential uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $guest$
declare result jsonb;
begin
  result:=public.submit_table_order(p_code,p_table,p_access_token,p_idempotency_key,p_lines);
  perform zaqoota_visit_billing.link_first_diner_card(result,p_loyalty_credential);
  return result;
end;
$guest$;
revoke all on function public.foodlantern_submit_table_order_with_loyalty(text,text,uuid,uuid,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_submit_table_order_with_loyalty(text,text,uuid,uuid,jsonb,uuid) to anon,authenticated;

create function public.foodlantern_customer_submit_table_order_with_loyalty(
  p_code text,p_table text,p_access_token uuid,p_idempotency_key uuid,p_lines jsonb,p_loyalty_credential uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $customer$
declare result jsonb;
begin
  result:=public.customer_submit_table_order(p_code,p_table,p_access_token,p_idempotency_key,p_lines);
  perform zaqoota_visit_billing.link_first_diner_card(result,p_loyalty_credential);
  return result;
end;
$customer$;
revoke all on function public.foodlantern_customer_submit_table_order_with_loyalty(text,text,uuid,uuid,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_customer_submit_table_order_with_loyalty(text,text,uuid,uuid,jsonb,uuid) to authenticated;

-- Both paths share the one-award PK. The source flag gives internal audits a
-- durable distinction without changing old ledger rows or exposing card identity.
alter table zaqoota_visit_billing.awards add column automatic boolean not null default false;

-- Linked visits use automatic award only. An old scan must not transfer the
-- stamp to a different card or override the payment-time eligibility decision.
create function zaqoota_visit_billing.enforce_linked_visit_card()
returns trigger language plpgsql set search_path='' as $guard$
begin
  if exists(
    select 1 from zaqoota_visit_billing.visit_loyalty_cards c
    where (c.session_id,c.restaurant_id)=(new.session_id,new.restaurant_id)
    and (not new.automatic or not exists(
      select 1 from zaqoota_loyalty.ledger l
      where (l.restaurant_id,l.id,l.member_id)=(new.restaurant_id,new.loyalty_ledger_id,c.member_id)
    ))
  ) then raise exception 'This paid visit uses its automatically linked loyalty card' using errcode='23514'; end if;
  return new;
end;
$guard$;
revoke all on function zaqoota_visit_billing.enforce_linked_visit_card() from public,anon,authenticated,service_role;
create trigger enforce_linked_visit_card before insert on zaqoota_visit_billing.awards
for each row execute function zaqoota_visit_billing.enforce_linked_visit_card();

-- Staff confirmation remains the sole payment path. Its transaction already
-- holds the visit row lock; the trigger fires only for a newly inserted payment.
-- Do not clear action codes: an existing reward-redemption code is independent.
create function zaqoota_visit_billing.award_linked_card_after_payment()
returns trigger language plpgsql set search_path='' as $award$
declare
  card_id uuid;
  total bigint;
  minimum integer;
  balance_before integer;
  ledger_id uuid;
begin
  select c.member_id into card_id
  from zaqoota_visit_billing.visit_loyalty_cards c
  where (c.session_id,c.restaurant_id)=(new.session_id,new.restaurant_id);
  if not found or not exists (
    select 1 from zaqoota_orders.order_batches b
    where (b.session_id,b.restaurant_id)=(new.session_id,new.restaurant_id)
      and b.batch_no=1 and b.status='served'
  ) then return new; end if;

  select b.total_minor into total from zaqoota_visit_billing.bills b
  where (b.session_id,b.restaurant_id)=(new.session_id,new.restaurant_id);
  select p.minimum_minor into minimum
  from zaqoota_loyalty.programs p join public.restaurants r on r.id=p.restaurant_id
  where p.restaurant_id=new.restaurant_id and p.enabled and r.is_published for share of p;
  if not found or total is null or total <= 0 or total < minimum or total > 2147483647 then return new; end if;

  select m.balance into balance_before from zaqoota_loyalty.members m
  where (m.restaurant_id,m.id)=(new.restaurant_id,card_id) for update;
  if not found or balance_before >= 2147483647 then return new; end if;

  insert into zaqoota_loyalty.ledger(restaurant_id,member_id,actor_id,kind,delta,balance_after,purchase_minor)
  values(new.restaurant_id,card_id,new.confirmed_by,'award',1,balance_before+1,total::integer)
  returning id into ledger_id;
  insert into zaqoota_visit_billing.awards(session_id,restaurant_id,loyalty_ledger_id,automatic)
  values(new.session_id,new.restaurant_id,ledger_id,true);
  update zaqoota_loyalty.members set balance=balance_before+1
  where (restaurant_id,id)=(new.restaurant_id,card_id);
  return new;
end;
$award$;
revoke all on function zaqoota_visit_billing.award_linked_card_after_payment() from public,anon,authenticated,service_role;
create trigger award_linked_card_after_payment after insert on zaqoota_visit_billing.payments
for each row execute function zaqoota_visit_billing.award_linked_card_after_payment();
