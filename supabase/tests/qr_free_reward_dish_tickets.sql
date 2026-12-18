-- Empty disposable PostgreSQL only:
-- psql -X -v ON_ERROR_STOP=1 -f supabase/tests/qr_free_reward_dish_tickets.sql
begin;
do $$begin
 if to_regclass('public.restaurants') is not null then
   raise exception 'Use an empty disposable database';
 end if;
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
 if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role; end if;
end$$;
create schema auth;
create schema zaqoota_loyalty;
create schema zaqoota_service;
create schema zaqoota_billing;
create schema zaqoota_shared_floor;
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('fixture.actor',true),'')::uuid
$$;
create table public.restaurants(id uuid primary key,public_code text,is_published boolean);
create table public.menu_items(id uuid primary key,restaurant_id uuid,name text,is_available boolean,is_archived boolean,order_options jsonb);
create table zaqoota_loyalty.programs(restaurant_id uuid primary key,enabled boolean,target integer,revision bigint);
create table zaqoota_loyalty.members(
 restaurant_id uuid,id uuid,credential_hash bytea,balance integer,code_hash bytea,code_action text,
 code_expires_at timestamptz,code_revision bigint,last_redemption_at timestamptz,primary key(restaurant_id,id)
);
create table zaqoota_loyalty.ledger(
 restaurant_id uuid,id uuid default gen_random_uuid(),member_id uuid,actor_id uuid not null,
 kind text,delta integer,balance_after integer,reward text,adjustment_reason text,primary key(restaurant_id,id)
);
create table zaqoota_service.active_tables(restaurant_id uuid,table_key text,primary key(restaurant_id,table_key));
create table zaqoota_service.role_fixture(restaurant_id uuid,actor uuid,role text);
create table zaqoota_shared_floor.coverage_fixture(restaurant_id uuid,table_label text,actor uuid);
create function zaqoota_service.can_work(uuid) returns boolean language sql stable as $$
 select exists(select 1 from zaqoota_service.role_fixture where restaurant_id=$1 and actor=auth.uid())
$$;
create function zaqoota_service.can_manage(uuid) returns boolean language sql stable as $$
 select exists(select 1 from zaqoota_service.role_fixture where restaurant_id=$1 and actor=auth.uid() and role in ('owner','manager'))
$$;
create function zaqoota_loyalty.is_owner(uuid) returns boolean language sql stable as $$
 select exists(select 1 from zaqoota_service.role_fixture where restaurant_id=$1 and actor=auth.uid() and role='owner')
$$;
create function zaqoota_loyalty.can_operate(uuid) returns boolean language sql stable as $$
 select zaqoota_service.can_work($1)
$$;
create function zaqoota_billing.entitlement(uuid) returns jsonb language sql stable as $$
 select '{"menu":true}'::jsonb
$$;
create function zaqoota_shared_floor.handling_waiter(uuid,text) returns uuid language sql stable as $$
 select actor from zaqoota_shared_floor.coverage_fixture where restaurant_id=$1 and table_label=$2
$$;
\ir ../migrations/20261220053000_qr_free_reward_dish_tickets.sql

do $tests$
declare
 rid uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); owner uuid:=gen_random_uuid();
 manager uuid:=gen_random_uuid(); waiter uuid:=gen_random_uuid(); credential uuid:=gen_random_uuid();
 other_credential uuid:=gen_random_uuid(); card uuid:=gen_random_uuid(); other_card uuid:=gen_random_uuid();
 dish uuid:=gen_random_uuid(); required_variant uuid:=gen_random_uuid(); other_dish uuid:=gen_random_uuid();
 req uuid:=gen_random_uuid(); second_req uuid:=gen_random_uuid(); ticket uuid; second_ticket uuid;
 response jsonb;
begin
 insert into public.restaurants values(rid,'here',true),(other,'other',true);
 insert into public.menu_items values(dish,rid,'Tea',true,false,'[]'),
   (required_variant,rid,'Biryani',true,false,'[{"required":true,"min_select":1}]'),
   (other_dish,other,'Other dish',true,false,'[]');
 insert into zaqoota_loyalty.programs values(rid,true,5,1),(other,true,5,1);
 insert into zaqoota_loyalty.members(restaurant_id,id,credential_hash,balance)
   values(rid,card,sha256(uuid_send(credential)),9),(other,other_card,sha256(uuid_send(other_credential)),9);
 insert into zaqoota_service.active_tables values(rid,'1'),(rid,'2'),(other,'1');
 insert into zaqoota_service.role_fixture values(rid,owner,'owner'),(rid,manager,'manager'),(rid,waiter,'waiter');
 insert into zaqoota_shared_floor.coverage_fixture values(rid,'1',waiter);
 if has_table_privilege('authenticated','zaqoota_loyalty.reward_tickets','select') or
    has_function_privilege('anon','public.foodlantern_staff_reward_tickets(uuid)','execute') then
   raise exception 'Privileged data or RPC exposed directly';
 end if;

 perform set_config('fixture.actor',manager::text,true);
 begin
   perform public.foodlantern_save_reward_dishes(rid,array[dish]);
   raise exception 'Manager unexpectedly changed the owner reward catalog';
 exception when insufficient_privilege then null;
 end;
 perform set_config('fixture.actor',owner::text,true);
 begin
   perform public.foodlantern_save_reward_dishes(rid,array[required_variant]);
   raise exception 'Required variant accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
   perform public.foodlantern_save_reward_dishes(rid,array[other_dish]);
   raise exception 'Cross-restaurant dish accepted';
 exception when invalid_parameter_value then null;
 end;
 response:=public.foodlantern_save_reward_dishes(rid,array[dish]);
 if not (response->'options' @> jsonb_build_array(jsonb_build_object('id',dish,'selected',true,'available',true))) then
   raise exception 'Owner selection not persisted';
 end if;

 perform set_config('fixture.actor','',true);
 if public.foodlantern_guest_reward_dishes('here',other_credential) is not null then
   raise exception 'Cross-restaurant card was recognized';
 end if;
 response:=public.foodlantern_guest_reward_dishes('here',credential);
 if response->>'target' is distinct from '5' or response->>'balance' is distinct from '9'
    or response->'options' is distinct from jsonb_build_array(jsonb_build_object('id',dish,'name','Tea')) then
   raise exception 'Guest catalog does not match saved eligible dishes';
 end if;
 if public.loyalty_present('here',credential,'redeem') is not null then raise exception 'Legacy redeem code generated'; end if;
 if (public.foodlantern_redeem_reward_dish('here','99',credential,dish,req))->>'status' is distinct from 'unavailable' then
   raise exception 'Inactive table accepted';
 end if;
 update public.menu_items set is_available=false where id=dish;
 if (public.foodlantern_redeem_reward_dish('here','1',credential,dish,req))->>'status' is distinct from 'unavailable' then
   raise exception 'Unavailable dish accepted';
 end if;
 update public.menu_items set is_available=true where id=dish;
 response:=public.foodlantern_redeem_reward_dish('here','1',credential,dish,req);
 ticket:=(response->>'ticket_id')::uuid;
 if ticket is null or response->>'status' is distinct from 'queued' or response->>'balance' is distinct from '4' then
   raise exception 'Reward was not queued with a single deduction';
 end if;
 if (public.foodlantern_redeem_reward_dish('here','1',credential,dish,req))->>'ticket_id' is distinct from ticket::text
    or (public.foodlantern_redeem_reward_dish('here','2',credential,dish,req))->>'status' is distinct from 'conflict'
    or (public.foodlantern_redeem_reward_dish('here','1',credential,dish,second_req))->>'status' is distinct from 'conflict' then
   raise exception 'Replay or pending-card policy failed';
 end if;
 perform set_config('fixture.actor',waiter::text,true);
 response:=public.foodlantern_staff_reward_tickets(rid);
 if not (response->'tickets' @> jsonb_build_array(jsonb_build_object('id',ticket,'can_serve',true,'can_cancel',false))) then
   raise exception 'Assigned waiter did not see the right capabilities';
 end if;
 delete from zaqoota_shared_floor.coverage_fixture;
 if (public.foodlantern_staff_reward_tickets(rid))->'tickets' is distinct from '[]'::jsonb then
   raise exception 'Out-of-scope waiter can still see ticket';
 end if;
 begin
   perform public.foodlantern_staff_reward_ticket_action(rid,ticket,'serve');
   raise exception 'Out-of-scope waiter served ticket';
 exception when insufficient_privilege then null;
 end;
 perform set_config('fixture.actor',manager::text,true);
 if (public.loyalty_operate(rid,gen_random_uuid(),'redeem',null,null))->>'status' is distinct from 'dish_request_required' then
   raise exception 'Legacy staff redeem path remains open';
 end if;
 update zaqoota_loyalty.programs set target=7 where restaurant_id=rid;
 response:=public.foodlantern_staff_reward_ticket_action(rid,ticket,'cancel');
 if response->>'status' is distinct from 'cancelled' then raise exception 'Could not cancel queued reward: %',response; end if;
 response:=public.foodlantern_staff_reward_ticket_action(rid,ticket,'cancel');
 if response->>'replayed' is distinct from 'true'
    or (select balance from zaqoota_loyalty.members where restaurant_id=rid and id=card)<>9 then
   raise exception 'Cancel did not restore the exact original five stamps once';
 end if;
 response:=public.foodlantern_redeem_reward_dish('here','1',credential,dish,second_req);
 second_ticket:=(response->>'ticket_id')::uuid;
 response:=public.foodlantern_staff_reward_ticket_action(rid,second_ticket,'serve');
 if second_ticket is null or response->>'status' is distinct from 'served' then raise exception 'Could not serve queued reward: %',response; end if;
 response:=public.foodlantern_staff_reward_ticket_action(rid,second_ticket,'cancel');
 if response->>'status' is distinct from 'conflict'
   or (select balance from zaqoota_loyalty.members where restaurant_id=rid and id=card)<>2 then
   raise exception 'Serving a reward did not finalize exactly one debit';
 end if;
 if (public.foodlantern_redeem_reward_dish('here','1',credential,dish,gen_random_uuid()))->>'status' is distinct from 'insufficient'
    or (select count(*) from zaqoota_loyalty.ledger where restaurant_id=rid and source='guest_reward_request' and actor_id is null)<>2
    or (select count(*) from zaqoota_loyalty.ledger where restaurant_id=rid and source='reward_request_cancel' and actor_id=manager and delta=5)<>1 then
   raise exception 'Ledger or insufficient balance invariant failed';
 end if;
end;
$tests$;
rollback;
