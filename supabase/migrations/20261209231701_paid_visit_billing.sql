begin;
set local lock_timeout = '5s';

-- billing-foundation
-- Candidate foundation only. No settings are enabled, no public API is exposed.
create schema zaqoota_visit_billing;
revoke all on schema zaqoota_visit_billing from public, anon, authenticated, service_role;

-- Versions are immutable. A separate future activation step chooses a version
-- for new visits. Never reinterpret a prior visit with a changed rate.
create table zaqoota_visit_billing.terms (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  configured_by uuid not null,
  configured_at timestamptz not null default clock_timestamp(),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  tax_mode text not null check (tax_mode in ('none','exclusive','inclusive')),
  tax_basis_points integer not null check (tax_basis_points between 0 and 10000),
  rounding text not null check (rounding = 'visit-half-up'),
  unique (id, restaurant_id),
  check ((tax_mode = 'none') = (tax_basis_points = 0))
);
create table zaqoota_visit_billing.bills (
  session_id uuid not null,
  restaurant_id uuid not null,
  terms_id uuid not null,
  recorded_by uuid not null,
  recorded_at timestamptz not null default clock_timestamp(),
  menu_subtotal_minor bigint not null check (menu_subtotal_minor >= 0),
  discounts_minor bigint not null check (discounts_minor >= 0 and discounts_minor <= menu_subtotal_minor),
  taxable_subtotal_minor bigint not null check (taxable_subtotal_minor >= 0),
  tax_minor bigint not null check (tax_minor >= 0),
  total_minor bigint generated always as (taxable_subtotal_minor + tax_minor) stored,
  primary key (session_id),
  unique (session_id, restaurant_id),
  foreign key (session_id, restaurant_id) references zaqoota_orders.dining_sessions(id, restaurant_id) on delete restrict,
  foreign key (terms_id, restaurant_id) references zaqoota_visit_billing.terms(id, restaurant_id) on delete restrict
);
create table zaqoota_visit_billing.payments (
  session_id uuid primary key,
  restaurant_id uuid not null,
  confirmed_by uuid not null,
  confirmed_at timestamptz not null default clock_timestamp(),
  unique (session_id, restaurant_id),
  foreign key (session_id, restaurant_id) references zaqoota_visit_billing.bills(session_id, restaurant_id) on delete restrict
);
-- The real award must insert here and in the existing loyalty ledger in the
-- same database transaction. The PK enforces one award across all cards.
create table zaqoota_visit_billing.awards (
  session_id uuid primary key,
  restaurant_id uuid not null,
  loyalty_ledger_id uuid not null,
  awarded_at timestamptz not null default clock_timestamp(),
  unique (restaurant_id, loyalty_ledger_id),
  foreign key (restaurant_id, loyalty_ledger_id) references zaqoota_loyalty.ledger(restaurant_id, id) on delete restrict,
  foreign key (session_id, restaurant_id) references zaqoota_visit_billing.payments(session_id, restaurant_id) on delete restrict
);
create index terms_restaurant_recent on zaqoota_visit_billing.terms(restaurant_id, configured_at desc);
create index bills_terms on zaqoota_visit_billing.bills(terms_id, restaurant_id);

alter table zaqoota_visit_billing.terms enable row level security;
alter table zaqoota_visit_billing.bills enable row level security;
alter table zaqoota_visit_billing.payments enable row level security;
alter table zaqoota_visit_billing.awards enable row level security;
revoke all on all tables in schema zaqoota_visit_billing from public, anon, authenticated, service_role;

create trigger paid_visit_terms_immutable before update or delete on zaqoota_visit_billing.terms
  for each row execute function zaqoota_orders.deny_history_edit();
create trigger paid_visit_bill_immutable before update or delete on zaqoota_visit_billing.bills
  for each row execute function zaqoota_orders.deny_history_edit();
create trigger paid_visit_payment_immutable before update or delete on zaqoota_visit_billing.payments
  for each row execute function zaqoota_orders.deny_history_edit();
create trigger paid_visit_award_immutable before update or delete on zaqoota_visit_billing.awards
  for each row execute function zaqoota_orders.deny_history_edit();

-- Cross-table tax invariants stay in the database, even if a future RPC changes.
create function zaqoota_visit_billing.check_bill_amounts()
returns trigger language plpgsql set search_path = '' as $$
declare terms zaqoota_visit_billing.terms%rowtype;
        net bigint;
        expected_tax bigint;
begin
  select * into terms from zaqoota_visit_billing.terms
    where id = new.terms_id and restaurant_id = new.restaurant_id;
  if not found then
    raise exception 'Billing terms not found' using errcode = '23503';
  end if;
  net := new.menu_subtotal_minor - new.discounts_minor;
  expected_tax := round(net::numeric * terms.tax_basis_points /
    (10000 + case when terms.tax_mode = 'inclusive' then terms.tax_basis_points else 0 end));
  if new.tax_minor <> expected_tax or new.taxable_subtotal_minor <>
    (net - (case when terms.tax_mode = 'inclusive' then expected_tax else 0 end)) then
    raise exception 'Bill does not match configured tax calculation' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function zaqoota_visit_billing.check_bill_amounts() from public, anon, authenticated, service_role;
create trigger paid_visit_bill_amounts before insert on zaqoota_visit_billing.bills
  for each row execute function zaqoota_visit_billing.check_bill_amounts();

-- A link must represent a real +1 ledger event for this very bill amount.
create function zaqoota_visit_billing.check_award_link()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1
    from zaqoota_loyalty.ledger l
    join zaqoota_visit_billing.bills b on b.restaurant_id = l.restaurant_id
    where b.session_id = new.session_id and b.restaurant_id = new.restaurant_id
      and l.id = new.loyalty_ledger_id and l.kind = 'award' and l.delta = 1
      and l.purchase_minor = b.total_minor
  ) then
    raise exception 'Visit award must match a one-stamp ledger entry' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function zaqoota_visit_billing.check_award_link() from public, anon, authenticated, service_role;
create trigger paid_visit_award_link before insert on zaqoota_visit_billing.awards
  for each row execute function zaqoota_visit_billing.check_award_link();



-- price-snapshot
-- Candidate only, does not change the customer or staff order contract.
alter table zaqoota_orders.order_lines
  add column listed_unit_price numeric(20,2),
  add constraint order_line_list_price_not_below_net
  check (listed_unit_price is null or listed_unit_price >= unit_price);

do $verify$
declare
  target regprocedure := 'public.submit_table_order(text,text,uuid,uuid,jsonb)'::regprocedure;
  original text;
  updated text;
  old_fragment text := $before$item_name, quantity, unit_price, currency, components)
    select new_batch, rid, ordinal, item_id, offer_key, line_name, qty, round(unit_cost,2), r.currency, component_copy$before$;
  new_fragment text := $after$item_name, quantity, unit_price, currency, components, listed_unit_price)
    select new_batch, rid, ordinal, item_id, offer_key, line_name, qty, round(unit_cost,2), r.currency, component_copy,
      case when item_id is null then round(unit_cost, 2) else round(selected_base + modifier_total, 2) end$after$;
begin
  original := pg_catalog.pg_get_functiondef(target);
  if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(original, 'UTF8')), 'hex')
        <> '2d99b52310a18073e80ece27622044ca8d7ed2a6c762ad8e32af9c10b8b2cc1c'
    or (length(original) - length(replace(original, old_fragment, ''))) <> length(old_fragment) then
    raise exception 'Order pricing function does not match the reviewed baseline';
  end if;
  updated := replace(original, old_fragment, new_fragment);
  execute updated;
  if pg_catalog.pg_get_functiondef(target) is distinct from updated then
    raise exception 'Order pricing function replacement could not be verified';
  end if;
end;
$verify$;

-- quote-visit
-- Private quote only. Payment caller must establish authorization and lock/revalidate the visit.
create function zaqoota_visit_billing.quote_visit(p_session uuid,p_restaurant uuid,p_terms uuid)
returns jsonb language plpgsql stable set search_path = '' as $quote$
declare
  config zaqoota_visit_billing.terms%rowtype;
  menu_minor bigint;
  net_minor bigint;
  tax_minor bigint;
  taxable_minor bigint;
  ready_count bigint;
  missing_count bigint;
begin
  select * into config from zaqoota_visit_billing.terms
    where id=p_terms and restaurant_id=p_restaurant;
  if not found or not exists(
    select 1 from zaqoota_orders.dining_sessions where id=p_session and restaurant_id=p_restaurant
  ) then
    return jsonb_build_object('status','unavailable');
  end if;
  if exists(
    select 1 from zaqoota_orders.order_batches
    where session_id=p_session and restaurant_id=p_restaurant and status in ('submitted','confirmed')
  ) then
    return jsonb_build_object('status','pending_orders');
  end if;
  select count(l.id),
    count(*) filter (where l.listed_unit_price is null or l.currency <> config.currency),
    sum(l.listed_unit_price*l.quantity*100)::bigint,
    sum(l.unit_price*l.quantity*100)::bigint
  into ready_count,missing_count,menu_minor,net_minor
  from zaqoota_orders.order_batches b
  left join zaqoota_orders.order_lines l on l.restaurant_id=b.restaurant_id and l.batch_id=b.id
  where b.session_id=p_session and b.restaurant_id=p_restaurant and b.status='served';
  if missing_count>0 then return jsonb_build_object('status','needs_review'); end if;
  if ready_count=0 then return jsonb_build_object('status','no_billable_items'); end if;
  tax_minor := round(net_minor::numeric*config.tax_basis_points /
    (10000 + case when config.tax_mode='inclusive' then config.tax_basis_points else 0 end));
  taxable_minor := net_minor - (case when config.tax_mode='inclusive' then tax_minor else 0 end);
  return jsonb_build_object('status','ready','currency',config.currency,'tax_mode',config.tax_mode,
    'menu_subtotal_minor',menu_minor,'discounts_minor',menu_minor-net_minor,'taxable_subtotal_minor',taxable_minor,
    'tax_minor',tax_minor,'total_minor',taxable_minor+tax_minor);
end;
$quote$;
revoke all on function zaqoota_visit_billing.quote_visit(uuid,uuid,uuid) from public, anon, authenticated, service_role;

-- confirm-visit
-- Private pipeline candidate. No restaurant is opted in; public wrappers are not part of this file.
alter table zaqoota_visit_billing.terms add column waiter_can_attest boolean not null default false;
create table zaqoota_visit_billing.active_terms (
  restaurant_id uuid primary key references public.restaurants(id) on delete restrict,
  terms_id uuid not null,
  foreign key (terms_id,restaurant_id) references zaqoota_visit_billing.terms(id,restaurant_id) on delete restrict
);
create table zaqoota_visit_billing.visit_terms (
  session_id uuid primary key,
  restaurant_id uuid not null,
  terms_id uuid not null,
  foreign key (session_id,restaurant_id) references zaqoota_orders.dining_sessions(id,restaurant_id) on delete restrict,
  foreign key (terms_id,restaurant_id) references zaqoota_visit_billing.terms(id,restaurant_id) on delete restrict
);
create index visit_terms_by_version on zaqoota_visit_billing.visit_terms(terms_id,restaurant_id);
alter table zaqoota_visit_billing.active_terms enable row level security;
alter table zaqoota_visit_billing.visit_terms enable row level security;
revoke all on zaqoota_visit_billing.active_terms,zaqoota_visit_billing.visit_terms from public,anon,authenticated,service_role;
create trigger visit_terms_immutable before update or delete on zaqoota_visit_billing.visit_terms
  for each row execute function zaqoota_orders.deny_history_edit();

create function zaqoota_visit_billing.capture_terms()
returns trigger language plpgsql set search_path = '' as $capture$
begin
  insert into zaqoota_visit_billing.visit_terms(session_id,restaurant_id,terms_id)
  select new.id,new.restaurant_id,a.terms_id from zaqoota_visit_billing.active_terms a
  where a.restaurant_id=new.restaurant_id;
  return new;
end;
$capture$;
revoke all on function zaqoota_visit_billing.capture_terms() from public,anon,authenticated,service_role;
create trigger visit_terms_capture after insert on zaqoota_orders.dining_sessions
  for each row execute function zaqoota_visit_billing.capture_terms();

-- Derive amount from order snapshots. `expected` is a quote witness, never a price override.
-- The restaurant must still compare the bill to its POS before staff attests.
create function zaqoota_visit_billing.confirm_and_close(p_restaurant uuid,p_session uuid,p_expected jsonb)
returns jsonb language plpgsql set search_path = '' as $confirm$
declare
  actor uuid := auth.uid();
  visit_status text;
  table_label text;
  manager boolean;
  anchor uuid;
  attested_at timestamptz;
  bill jsonb;
begin
  if actor is null or not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode='42501';
  end if;
  manager:=zaqoota_service.can_manage(p_restaurant);
  select s.status,s.table_key into visit_status,table_label from zaqoota_orders.dining_sessions s
  where s.id=p_session and s.restaurant_id=p_restaurant for update;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  select v.terms_id into anchor from zaqoota_visit_billing.visit_terms v
  where v.session_id=p_session and v.restaurant_id=p_restaurant;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  if not manager and not exists(
    select 1 from zaqoota_service.staff_table_assignments a
    join zaqoota_visit_billing.terms t on t.id=anchor and t.restaurant_id=a.restaurant_id
    join zaqoota_visit_billing.active_terms cur on cur.restaurant_id=a.restaurant_id
    join zaqoota_visit_billing.terms live on (live.id,live.restaurant_id)=(cur.terms_id,cur.restaurant_id)
    where a.restaurant_id=p_restaurant and a.table_key=table_label and a.user_id=actor
      and t.waiter_can_attest and live.waiter_can_attest
  ) then raise exception 'Payment confirmation requires a manager or an assigned waiter with permission' using errcode='42501'; end if;
  select p.confirmed_at into attested_at from zaqoota_visit_billing.payments p
  where p.session_id=p_session and p.restaurant_id=p_restaurant;
  if found then return jsonb_build_object('status','paid','confirmed_at',attested_at,'replayed',true); end if;
  if visit_status<>'open' then return jsonb_build_object('status','closed_unpaid'); end if;
  bill := zaqoota_visit_billing.quote_visit(p_session,p_restaurant,anchor);
  if bill->>'status' <> 'ready' then return bill; end if;
  if p_expected is distinct from bill then return jsonb_build_object('status','quote_changed','bill',bill); end if;

  insert into zaqoota_visit_billing.bills(session_id,restaurant_id,terms_id,recorded_by,menu_subtotal_minor,
    discounts_minor,taxable_subtotal_minor,tax_minor)
  values(p_session,p_restaurant,anchor,actor,(bill->>'menu_subtotal_minor')::bigint,
    (bill->>'discounts_minor')::bigint,(bill->>'taxable_subtotal_minor')::bigint,(bill->>'tax_minor')::bigint);
  insert into zaqoota_visit_billing.payments(session_id,restaurant_id,confirmed_by)
  values(p_session,p_restaurant,actor) returning confirmed_at into attested_at;
  update zaqoota_orders.dining_sessions set status='closed',closed_at=clock_timestamp()
  where id=p_session and restaurant_id=p_restaurant and status='open';
  if not found then
    raise exception 'Visit could not close; payment confirmation was not saved' using errcode='23514';
  end if;
  insert into zaqoota_orders.activity_events(restaurant_id,session_id,actor_user_id,action)
    values(p_restaurant,p_session,actor,'session_closed');
  return jsonb_build_object('status','paid','confirmed_at',attested_at,'replayed',false);
end;
$confirm$;
revoke all on function zaqoota_visit_billing.confirm_and_close(uuid,uuid,jsonb) from public,anon,authenticated,service_role;

-- award-visit
-- Candidate only. The private function has no client grants.
create function zaqoota_visit_billing.award_visit(p_restaurant uuid,p_session uuid,p_code uuid,p_confirm boolean)
returns jsonb language plpgsql set search_path='' as $award$
declare
  actor uuid := auth.uid();
  table_label text;
  amount bigint;
  program zaqoota_loyalty.programs%rowtype;
  member zaqoota_loyalty.members%rowtype;
  receipt_id uuid;
begin
  if actor is null or not zaqoota_loyalty.can_operate(p_restaurant) then
    raise exception 'Loyalty staff access required' using errcode='42501';
  end if;
  select s.table_key into table_label from zaqoota_orders.dining_sessions s
  where s.restaurant_id=p_restaurant and s.id=p_session and s.status='closed' for update;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  if not zaqoota_service.can_manage(p_restaurant) and not exists(
    select 1 from zaqoota_service.staff_table_assignments a
    where a.restaurant_id=p_restaurant and a.table_key=table_label and a.user_id=actor
  ) then raise exception 'This table is not assigned to your account' using errcode='42501'; end if;
  select b.total_minor into amount from zaqoota_visit_billing.payments p
  join zaqoota_visit_billing.bills b using (session_id,restaurant_id)
  where p.restaurant_id=p_restaurant and p.session_id=p_session;
  if not found then return jsonb_build_object('status','payment_required'); end if;
  if exists(
    select 1 from zaqoota_visit_billing.awards a where a.restaurant_id=p_restaurant and a.session_id=p_session
  ) then return jsonb_build_object('status','already_awarded'); end if;

  select p.* into program from zaqoota_loyalty.programs p join public.restaurants r on r.id=p.restaurant_id
    where p.restaurant_id=p_restaurant and p.enabled and r.is_published for share of p;
  if not found then return jsonb_build_object('status','disabled'); end if;
  if amount <= 0 or amount < program.minimum_minor or amount > 2147483647 then
    return jsonb_build_object('status','ineligible','minimum_minor',program.minimum_minor);
  end if;
  select * into member from zaqoota_loyalty.members where restaurant_id=p_restaurant
    and code_hash=pg_catalog.sha256(pg_catalog.uuid_send(p_code)) for update;
  if not found or member.code_action is distinct from 'award'
    or member.code_expires_at is null or member.code_expires_at <= clock_timestamp()
    or member.code_revision is distinct from program.revision then
    return jsonb_build_object('status','invalid_code');
  end if;
  if p_confirm is distinct from true then
    return jsonb_build_object('status','valid','balance',member.balance,'target',program.target,'total_minor',amount);
  end if;

  insert into zaqoota_loyalty.ledger(restaurant_id,member_id,actor_id,kind,delta,balance_after,purchase_minor)
    values(p_restaurant,member.id,actor,'award',1,member.balance+1,amount::integer) returning id into receipt_id;
  insert into zaqoota_visit_billing.awards(session_id,restaurant_id,loyalty_ledger_id)
    values(p_session,p_restaurant,receipt_id);
  update zaqoota_loyalty.members set balance=member.balance+1,code_hash=null,code_action=null,code_expires_at=null,code_revision=null
    where restaurant_id=p_restaurant and id=member.id;
  return jsonb_build_object('status','confirmed','balance',member.balance+1,'transaction_id',receipt_id);
end;
$award$;
revoke all on function zaqoota_visit_billing.award_visit(uuid,uuid,uuid,boolean) from public,anon,authenticated,service_role;

-- The new path writes no user-supplied receipt. Reject that legacy path
-- server-side for opted-in restaurants, including stale frontend builds.
create function zaqoota_visit_billing.block_legacy_award()
returns trigger language plpgsql set search_path='' as $legacy$
begin
  if new.kind='award' and new.purchase_reference is not null and exists(
    select 1 from zaqoota_visit_billing.active_terms where restaurant_id=new.restaurant_id
  ) then
    raise exception 'A staff-confirmed FoodLantern visit is required' using errcode='23514';
  end if;
  return new;
end;
$legacy$;
revoke all on function zaqoota_visit_billing.block_legacy_award() from public,anon,authenticated,service_role;
create trigger only_visit_awards_when_enabled before insert on zaqoota_loyalty.ledger
  for each row execute function zaqoota_visit_billing.block_legacy_award();
do $verify_legacy$
begin
  if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
    pg_catalog.pg_get_functiondef('public.loyalty_operate(uuid,uuid,text,text,integer)'::regprocedure),'UTF8')),'hex')
    is distinct from 'bca9cecbbf6fc056cb05e0b41dd0670360fbe60200f1b13417b0ec377523126d' then
    raise exception 'Unexpected loyalty operator definition; migration stopped';
  end if;
end;
$verify_legacy$;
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

  if member.code_action = 'award' and exists (
    select 1 from zaqoota_visit_billing.active_terms a where a.restaurant_id = p_restaurant
  ) then return jsonb_build_object('status','visit_award_required'); end if;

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


-- bill-requests
-- Route bill requests to existing staff access. Store no customer contact data.
create table zaqoota_visit_billing.bill_requests (
  session_id uuid primary key,
  restaurant_id uuid not null,
  requested_at timestamptz,
  issued_at timestamptz,
  issued_by uuid,
  mismatch_at timestamptz,
  mismatch_by uuid,
  mismatch_resolved_at timestamptz,
  mismatch_resolved_by uuid,
  check ((mismatch_at is null)=(mismatch_by is null)),
  check ((mismatch_resolved_at is null)=(mismatch_resolved_by is null)),
  foreign key (session_id,restaurant_id) references zaqoota_orders.dining_sessions(id,restaurant_id) on delete restrict,
  check (requested_at is not null or issued_at is not null),
  check ((issued_at is null)=(issued_by is null))
);
alter table zaqoota_visit_billing.bill_requests enable row level security;
revoke all on zaqoota_visit_billing.bill_requests from public,anon,authenticated,service_role;

create function zaqoota_visit_billing.bill_state(p_restaurant uuid,p_session uuid)
returns jsonb language plpgsql stable set search_path='' as $state$
declare request zaqoota_visit_billing.bill_requests%rowtype; bill jsonb; anchor uuid; closed text;
begin
  select s.status,v.terms_id into closed,anchor
  from zaqoota_orders.dining_sessions s
  join zaqoota_visit_billing.visit_terms v on (v.session_id,v.restaurant_id)=(s.id,s.restaurant_id)
  where s.id=p_session and s.restaurant_id=p_restaurant;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  select jsonb_build_object('status','paid','confirmed_at',p.confirmed_at,'currency',t.currency,
      'tax_mode',t.tax_mode,'menu_subtotal_minor',b.menu_subtotal_minor,'discounts_minor',b.discounts_minor,
      'taxable_subtotal_minor',b.taxable_subtotal_minor,'tax_minor',b.tax_minor,'total_minor',b.total_minor,
      'stamp_awarded',exists(select 1 from zaqoota_visit_billing.awards a
        where a.session_id=b.session_id and a.restaurant_id=b.restaurant_id),
      'stamp_eligible',coalesce(l.enabled and b.total_minor>0 and b.total_minor>=l.minimum_minor
        and b.total_minor<=2147483647,false))
  into bill from zaqoota_visit_billing.payments p
  join zaqoota_visit_billing.bills b using(session_id,restaurant_id)
  join zaqoota_visit_billing.terms t on (t.id,t.restaurant_id)=(b.terms_id,b.restaurant_id)
  left join zaqoota_loyalty.programs l on l.restaurant_id=b.restaurant_id
  where p.session_id=p_session and p.restaurant_id=p_restaurant;
  if found then return bill; end if;
  if closed='closed' then return jsonb_build_object('status','closed_unpaid'); end if;
  select * into request from zaqoota_visit_billing.bill_requests
  where session_id=p_session and restaurant_id=p_restaurant;
  if request.mismatch_at is not null and request.mismatch_resolved_at is null
    then return jsonb_build_object('status','needs_review'); end if;
  if request.issued_at is not null then
    return jsonb_build_object('status','issued','bill',zaqoota_visit_billing.quote_visit(p_session,p_restaurant,anchor));
  end if;
  if request.requested_at is not null then return jsonb_build_object('status','requested'); end if;
  return jsonb_build_object('status','not_requested');
end;
$state$;
revoke all on function zaqoota_visit_billing.bill_state(uuid,uuid) from public,anon,authenticated,service_role;

create function public.foodlantern_guest_bill(p_code text,p_table text,p_access_token uuid,p_request boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $guest$
declare session_info jsonb; visit uuid; venue uuid;
begin
  -- Reuse the established proof of access. Never open a session to ask for a bill.
  session_info := public.get_customer_table_order(p_code,p_table,p_access_token);
  visit := (session_info->>'session_id')::uuid;
  if visit is null then return jsonb_build_object('status','unavailable'); end if;
  select restaurant_id into venue from zaqoota_orders.dining_sessions where id=visit;
  if p_request is true then
    perform 1 from zaqoota_orders.dining_sessions s
    join zaqoota_visit_billing.visit_terms v on (v.session_id,v.restaurant_id)=(s.id,s.restaurant_id)
    where s.id=visit and s.restaurant_id=venue and s.status='open' for update of s;
    if found then
      insert into zaqoota_visit_billing.bill_requests(session_id,restaurant_id,requested_at)
      values(visit,venue,clock_timestamp()) on conflict(session_id) do nothing;
    end if;
  end if;
  return zaqoota_visit_billing.bill_state(venue,visit);
end;
$guest$;
revoke all on function public.foodlantern_guest_bill(text,text,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_guest_bill(text,text,uuid,boolean) to anon,authenticated;

create function public.foodlantern_staff_bill(p_restaurant uuid,p_session uuid,p_action text default 'status',p_quote jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $staff$
declare table_label text; visit_status text; anchor uuid; current_quote jsonb; state jsonb; may_confirm boolean;
begin
  if auth.uid() is null or not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode='42501';
  end if;
  if p_action is null or p_action not in ('status','issue','confirm','report_mismatch','resolve_mismatch') then
    raise exception 'Invalid bill action' using errcode='22023';
  end if;
  select s.table_key,s.status,v.terms_id into table_label,visit_status,anchor
  from zaqoota_orders.dining_sessions s
  join zaqoota_visit_billing.visit_terms v on (v.session_id,v.restaurant_id)=(s.id,s.restaurant_id)
  where s.id=p_session and s.restaurant_id=p_restaurant;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  if not zaqoota_service.can_manage(p_restaurant) and not exists(
    select 1 from zaqoota_service.staff_table_assignments a
    where a.restaurant_id=p_restaurant and a.table_key=table_label and a.user_id=auth.uid()
  ) then raise exception 'This table is not assigned to your account' using errcode='42501'; end if;
  if p_action in ('confirm','report_mismatch','resolve_mismatch') then
    perform 1 from zaqoota_orders.dining_sessions s
    where s.id=p_session and s.restaurant_id=p_restaurant for update;
  end if;
  if p_action='report_mismatch' then
    update zaqoota_visit_billing.bill_requests b
    set mismatch_at=clock_timestamp(),mismatch_by=auth.uid(),mismatch_resolved_at=null,mismatch_resolved_by=null
    where b.session_id=p_session and b.restaurant_id=p_restaurant and b.issued_at is not null
      and (b.mismatch_at is null or b.mismatch_resolved_at is not null)
      and exists (select 1 from zaqoota_orders.dining_sessions s where s.id=p_session and s.status='open');
  elsif p_action='resolve_mismatch' then
    if not zaqoota_service.can_manage(p_restaurant) then
      raise exception 'Owner or manager access required' using errcode='42501';
    end if;
    update zaqoota_visit_billing.bill_requests b
    set mismatch_resolved_at=clock_timestamp(),mismatch_resolved_by=auth.uid()
    where b.session_id=p_session and b.restaurant_id=p_restaurant and b.mismatch_at is not null and b.mismatch_resolved_at is null
      and exists (select 1 from zaqoota_orders.dining_sessions s where s.id=p_session and s.status='open');
  end if;
  if p_action='confirm' then
    if exists (select 1 from zaqoota_visit_billing.bill_requests b
      where b.session_id=p_session and b.restaurant_id=p_restaurant and b.mismatch_at is not null and b.mismatch_resolved_at is null)
      then return jsonb_build_object('status','needs_review'); end if;
    return zaqoota_visit_billing.confirm_and_close(p_restaurant,p_session,p_quote);
  end if;
  if p_action='issue' then
    perform 1 from zaqoota_orders.dining_sessions s
    where s.id=p_session and s.restaurant_id=p_restaurant and s.status='open' for update;
    if found then
      current_quote := zaqoota_visit_billing.quote_visit(p_session,p_restaurant,anchor);
      if current_quote->>'status' <> 'ready' then return current_quote; end if;
      insert into zaqoota_visit_billing.bill_requests(session_id,restaurant_id,issued_at,issued_by)
      values(p_session,p_restaurant,clock_timestamp(),auth.uid()) on conflict(session_id) do update
      set issued_at=excluded.issued_at,issued_by=excluded.issued_by
      where zaqoota_visit_billing.bill_requests.issued_at is null;
    end if;
  end if;
  state:=zaqoota_visit_billing.bill_state(p_restaurant,p_session);
  may_confirm:=zaqoota_service.can_manage(p_restaurant) or exists (
    select 1 from zaqoota_visit_billing.terms pinned
    join zaqoota_visit_billing.active_terms active on active.restaurant_id=pinned.restaurant_id
    join zaqoota_visit_billing.terms live on (live.id,live.restaurant_id)=(active.terms_id,active.restaurant_id)
    where pinned.id=anchor and pinned.restaurant_id=p_restaurant and pinned.waiter_can_attest and live.waiter_can_attest);
  return state || jsonb_build_object('can_confirm',may_confirm);
end;
$staff$;
revoke all on function public.foodlantern_staff_bill(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_staff_bill(uuid,uuid,text,jsonb) to authenticated;

create function public.foodlantern_staff_visit_award(p_restaurant uuid,p_session uuid,p_code uuid,p_confirm boolean)
returns jsonb language sql security definer set search_path='' as $rpc$
select zaqoota_visit_billing.award_visit(p_restaurant,p_session,p_code,p_confirm)
$rpc$;
revoke all on function public.foodlantern_staff_visit_award(uuid,uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_staff_visit_award(uuid,uuid,uuid,boolean) to authenticated;
-- Decorate the already authorized queue. Never expand its restaurant/table scope.
create function public.foodlantern_staff_order_queue(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $queue$
declare q jsonb; sessions jsonb;
begin
  q:=public.get_staff_order_queue(p_restaurant);
  select coalesce(jsonb_agg(e.value || jsonb_build_object('bill_state',
      case when v.session_id is null then null when p.session_id is not null then 'paid'
        when e.value->>'status'='closed' then 'closed_unpaid'
        when r.mismatch_at is not null and r.mismatch_resolved_at is null then 'needs_review'
        when r.issued_at is not null then 'issued' when r.requested_at is not null then 'requested'
        else 'available' end) order by e.ordinality),'[]'::jsonb) into sessions
  from jsonb_array_elements(q->'sessions') with ordinality e(value,ordinality)
  left join zaqoota_visit_billing.visit_terms v on v.session_id=(e.value->>'id')::uuid and v.restaurant_id=p_restaurant
  left join zaqoota_visit_billing.bill_requests r on (r.session_id,r.restaurant_id)=(v.session_id,v.restaurant_id)
  left join zaqoota_visit_billing.payments p on (p.session_id,p.restaurant_id)=(v.session_id,v.restaurant_id);
  return jsonb_set(q,'{sessions}',sessions,false);
end;
$queue$;
revoke all on function public.foodlantern_staff_order_queue(uuid) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_staff_order_queue(uuid) to authenticated;

-- billing-settings
-- Owner-only setup; no restaurant is enabled by this definition.
create function public.foodlantern_owner_bill_settings(
  p_restaurant uuid,p_tax_mode text default null,p_tax_basis_points integer default null,p_waiter_can_attest boolean default false
)
returns jsonb language plpgsql security definer set search_path='' as $config$
declare
  current zaqoota_visit_billing.terms%rowtype;
  version_id uuid;
  ccy text;
begin
  if auth.uid() is null or not zaqoota_service.is_owner(p_restaurant) then
    raise exception 'Restaurant owner access required' using errcode='42501';
  end if;
  select currency into ccy from public.restaurants where id=p_restaurant;
  if p_tax_mode is not null then
    if p_tax_mode not in ('none','inclusive','exclusive') or p_waiter_can_attest is null
      or p_tax_basis_points is null or p_tax_basis_points not between 0 and 10000
      or ((p_tax_mode='none')<>(p_tax_basis_points=0)) then
      raise exception 'Choose an explicit tax setup' using errcode='22023';
    end if;
    -- Coordinate with the legacy award's program lock so activation and a legacy
    -- award cannot overlap through a stale frontend.
    perform 1 from zaqoota_loyalty.programs where restaurant_id=p_restaurant for update;
    perform 1 from public.restaurants where id=p_restaurant for update;
  end if;
  select t.* into current from zaqoota_visit_billing.active_terms a
  join zaqoota_visit_billing.terms t on (t.id,t.restaurant_id)=(a.terms_id,a.restaurant_id)
  where a.restaurant_id=p_restaurant;
  if p_tax_mode is null then
    return jsonb_build_object('enabled',current.id is not null,'currency',ccy,'tax_mode',current.tax_mode,
      'tax_basis_points',current.tax_basis_points,'waiter_can_attest',coalesce(current.waiter_can_attest,false));
  end if;
  if current.id is not null and current.currency=ccy and current.tax_mode=p_tax_mode
    and current.tax_basis_points=p_tax_basis_points and current.waiter_can_attest=p_waiter_can_attest then
    return jsonb_build_object('status','saved','unchanged',true);
  end if;
  insert into zaqoota_visit_billing.terms(restaurant_id,configured_by,currency,tax_mode,tax_basis_points,rounding,waiter_can_attest)
  values(p_restaurant,auth.uid(),ccy,p_tax_mode,p_tax_basis_points,'visit-half-up',p_waiter_can_attest)
  returning id into version_id;
  insert into zaqoota_visit_billing.active_terms(restaurant_id,terms_id) values(p_restaurant,version_id)
  on conflict(restaurant_id) do update set terms_id=excluded.terms_id;
  return jsonb_build_object('status','saved','unchanged',false);
end;
$config$;
revoke all on function public.foodlantern_owner_bill_settings(uuid,text,integer,boolean) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_owner_bill_settings(uuid,text,integer,boolean) to authenticated;
commit;
