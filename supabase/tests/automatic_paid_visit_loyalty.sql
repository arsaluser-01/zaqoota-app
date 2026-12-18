-- Run ONLY on an empty disposable PostgreSQL database:
-- psql -X -v ON_ERROR_STOP=1 -f supabase/tests/automatic_paid_visit_loyalty.sql
-- Stubs existing RPC policy and schemas; tests the real migration in a transaction.
begin;
do $$begin
  if to_regclass('public.restaurants') is not null then
    raise exception 'Run this fixture only in an empty, disposable database';
  end if;
  if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
  if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
  if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role; end if;
end$$;
create schema zaqoota_orders;
create schema zaqoota_loyalty;
create schema zaqoota_visit_billing;
create table public.restaurants(id uuid primary key,is_published boolean not null);
create table zaqoota_orders.dining_sessions(id uuid,restaurant_id uuid,status text,primary key(id,restaurant_id));
create table zaqoota_orders.order_batches(id uuid primary key,session_id uuid,restaurant_id uuid,batch_no integer,status text);
create table zaqoota_loyalty.programs(restaurant_id uuid primary key,enabled boolean,minimum_minor integer);
create table zaqoota_loyalty.members(restaurant_id uuid,id uuid,credential_hash bytea,balance integer,code_action text,primary key(restaurant_id,id));
create table zaqoota_loyalty.ledger(
  restaurant_id uuid,id uuid default gen_random_uuid(),member_id uuid,actor_id uuid,kind text,delta integer,
  balance_after integer,purchase_minor integer,primary key(restaurant_id,id)
);
create table zaqoota_visit_billing.bills(session_id uuid,restaurant_id uuid,total_minor bigint,primary key(session_id,restaurant_id));
create table zaqoota_visit_billing.payments(session_id uuid primary key,restaurant_id uuid,confirmed_by uuid,unique(session_id,restaurant_id));
create table zaqoota_visit_billing.awards(
  session_id uuid primary key,restaurant_id uuid,loyalty_ledger_id uuid,
  foreign key(session_id,restaurant_id) references zaqoota_visit_billing.payments(session_id,restaurant_id),
  foreign key(restaurant_id,loyalty_ledger_id) references zaqoota_loyalty.ledger(restaurant_id,id)
);
create function public.submit_table_order(text,text,uuid,uuid,jsonb) returns jsonb language sql as $$
  select jsonb_build_object('status','submitted','replayed',$2='replay','batch',jsonb_build_object('id',$4))
$$;
create function public.customer_submit_table_order(text,text,uuid,uuid,jsonb) returns jsonb language sql as $$
  select public.submit_table_order($1,$2,$3,$4,$5)||'{"customer":true}'::jsonb
$$;
\ir ../migrations/20261219053000_automatic_paid_visit_loyalty.sql

do $check$
declare
  rid uuid:='10000000-0000-0000-0000-000000000001';
  other uuid:='10000000-0000-0000-0000-000000000002';
  card uuid:='20000000-0000-0000-0000-000000000001';
  credential uuid:='30000000-0000-0000-0000-000000000001';
  other_credential uuid:='30000000-0000-0000-0000-000000000002';
  actor uuid:='40000000-0000-0000-0000-000000000001';
  sid uuid;
  batch uuid;
  i int;
  result jsonb;
  manual_id uuid;
begin
  if has_function_privilege('anon','public.foodlantern_customer_submit_table_order_with_loyalty(text,text,uuid,uuid,jsonb,uuid)','execute')
     or has_function_privilege('authenticated','zaqoota_visit_billing.link_first_diner_card(jsonb,uuid)','execute')
     or has_table_privilege('authenticated','zaqoota_visit_billing.visit_loyalty_cards','select') then
    raise exception 'Unexpected direct access to private linkage or customer path';
  end if;
  insert into public.restaurants values(rid,true),(other,true);
  insert into zaqoota_loyalty.programs values(rid,true,100),(other,true,0);
  insert into zaqoota_loyalty.members values
    (rid,card,sha256(uuid_send(credential)),0,'redeem'),
    (other,card,sha256(uuid_send(other_credential)),0,null);

  -- 1 eligible; 2 below minimum; 3 no card; 4 cancelled first batch;
  -- 5 cross-restaurant card; 6 later batch; 7 replay; 8 already-closed visit.
  for i in 1..8 loop
    sid:=gen_random_uuid();
    batch:=gen_random_uuid();
    insert into zaqoota_orders.dining_sessions values(sid,rid,case when i=8 then 'closed' else 'open' end);
    insert into zaqoota_orders.order_batches values(batch,sid,rid,case when i=6 then 2 else 1 end,
      case when i=4 then 'cancelled' else 'served' end);
    if i=4 then insert into zaqoota_orders.order_batches values(gen_random_uuid(),sid,rid,2,'served'); end if;

    result:=public.foodlantern_customer_submit_table_order_with_loyalty('fixture',case when i=7 then 'replay' else 'one' end,
      gen_random_uuid(),batch,'[]',case when i=3 then null when i=5 then other_credential else credential end);
    if result->>'customer' is distinct from 'true' or result#>>'{batch,id}' is distinct from batch::text then
      raise exception 'Wrapper did not preserve receipt %',i;
    end if;
    if (select count(*) from zaqoota_visit_billing.visit_loyalty_cards where session_id=sid)
        <> (case when i in (1,2,4) then 1 else 0 end) then
      raise exception 'Unexpected linkage for case %',i;
    end if;
    if exists(select 1 from zaqoota_visit_billing.awards where session_id=sid) then
      raise exception 'Stamp awarded before payment %',i;
    end if;
    insert into zaqoota_visit_billing.bills values(sid,rid,case when i=2 then 99 else 100 end);
    insert into zaqoota_visit_billing.payments values(sid,rid,actor);
    if not exists(select 1 from zaqoota_visit_billing.payments where session_id=sid) then
      raise exception 'Payment unexpectedly blocked %',i;
    end if;
    if (select count(*) from zaqoota_visit_billing.awards where session_id=sid and automatic)
      <> (case when i=1 then 1 else 0 end) then raise exception 'Unexpected stamp for case %',i; end if;
    if i=1 then
      begin
        insert into zaqoota_visit_billing.payments values(sid,rid,actor);
        raise exception 'Duplicate payment incorrectly accepted';
      exception when unique_violation then null;
      end;
    elsif i=2 then
      begin
        insert into zaqoota_loyalty.ledger(restaurant_id,member_id,actor_id,kind,delta,balance_after,purchase_minor)
          values(rid,card,actor,'award',1,2,99) returning id into manual_id;
        insert into zaqoota_visit_billing.awards(session_id,restaurant_id,loyalty_ledger_id)
          values(sid,rid,manual_id);
        raise exception 'Manual linked-visit override unexpectedly allowed';
      exception when check_violation then null;
      end;
    end if;
  end loop;
  if (select count(*) from zaqoota_loyalty.ledger where kind='award' and actor_id=actor and purchase_minor=100)<>1
     or (select balance from zaqoota_loyalty.members where restaurant_id=rid and id=card)<>1
     or (select code_action from zaqoota_loyalty.members where restaurant_id=rid and id=card) is distinct from 'redeem'
     or (select balance from zaqoota_loyalty.members where restaurant_id=other and id=card)<>0 then
    raise exception 'Ledger, balance, provenance, or redeem-state invariant failed';
  end if;
end;
$check$;
rollback;
