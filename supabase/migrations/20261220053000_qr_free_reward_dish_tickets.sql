-- Complimentary dish requests are separate kitchen work, never orders or bills.
create table zaqoota_loyalty.reward_dishes (
  restaurant_id uuid not null references zaqoota_loyalty.programs(restaurant_id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  primary key (restaurant_id,menu_item_id)
);

-- A guest-authored debit is not attributable to a staff member.
alter table zaqoota_loyalty.ledger
  add column source text not null default 'existing',
  alter column actor_id drop not null,
  add constraint loyalty_ledger_actor_source_check check (
    (source='existing' and actor_id is not null) or
    (source='guest_reward_request' and actor_id is null and kind='redeem' and delta<0) or
    (source='reward_request_cancel' and actor_id is not null and kind='adjust' and delta>0)
  );

create table zaqoota_loyalty.reward_tickets (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  member_id uuid not null,
  request_id uuid not null,
  table_label text not null check(length(table_label) between 1 and 64),
  menu_item_id uuid not null,
  dish_name text not null,
  debit integer not null check(debit between 1 and 50),
  debit_ledger_id uuid not null,
  refund_ledger_id uuid,
  status text not null default 'queued' check(status in ('queued','served','cancelled')),
  created_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz,
  completed_by uuid,
  unique(restaurant_id,request_id),
  unique(restaurant_id,debit_ledger_id),
  unique(restaurant_id,refund_ledger_id),
  foreign key(restaurant_id,member_id) references zaqoota_loyalty.members(restaurant_id,id) on delete restrict,
  foreign key(restaurant_id,debit_ledger_id) references zaqoota_loyalty.ledger(restaurant_id,id) on delete restrict,
  foreign key(restaurant_id,refund_ledger_id) references zaqoota_loyalty.ledger(restaurant_id,id) on delete restrict,
  check ((status='queued' and completed_at is null and completed_by is null)
      or (status<>'queued' and completed_at is not null and completed_by is not null)),
  check ((status='cancelled')=(refund_ledger_id is not null))
);
create unique index reward_ticket_one_queued_per_card on zaqoota_loyalty.reward_tickets(restaurant_id,member_id) where status='queued';
create index reward_tickets_by_restaurant on zaqoota_loyalty.reward_tickets(restaurant_id,created_at desc,id);
alter table zaqoota_loyalty.reward_dishes enable row level security;
alter table zaqoota_loyalty.reward_tickets enable row level security;
revoke all on zaqoota_loyalty.reward_dishes,zaqoota_loyalty.reward_tickets from public,anon,authenticated,service_role;

create function zaqoota_loyalty.reward_dish_available(p_item public.menu_items)
returns boolean language sql immutable set search_path='' as $available$
 select coalesce(($1).is_available,false) and not coalesce(($1).is_archived,false)
    and jsonb_typeof(coalesce(($1).order_options,'[]'::jsonb))='array'
    and not exists (
      select 1 from jsonb_array_elements(case when jsonb_typeof(($1).order_options)='array' then ($1).order_options else '[]'::jsonb end) g(value)
      where g.value->'required' is distinct from 'false'::jsonb or g.value->'min_select' is distinct from '0'::jsonb
    )
$available$;
revoke all on function zaqoota_loyalty.reward_dish_available(public.menu_items) from public,anon,authenticated,service_role;

create function public.foodlantern_owner_reward_dishes(p_restaurant uuid)
returns jsonb language plpgsql security definer set search_path='' as $owner$
begin
 if auth.uid() is null or not zaqoota_loyalty.is_owner(p_restaurant) then
   raise exception 'Restaurant owner access required' using errcode='42501';
 end if;
 return jsonb_build_object('options',coalesce((
   select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'selected',d.menu_item_id is not null,
       'available',zaqoota_loyalty.reward_dish_available(m)) order by m.name,m.id)
   from public.menu_items m left join zaqoota_loyalty.reward_dishes d
     on (d.restaurant_id,d.menu_item_id)=(m.restaurant_id,m.id)
   where m.restaurant_id=p_restaurant and (not coalesce(m.is_archived,false) or d.menu_item_id is not null)
 ),'[]'::jsonb));
end;
$owner$;
revoke all on function public.foodlantern_owner_reward_dishes(uuid) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_owner_reward_dishes(uuid) to authenticated;

create function public.foodlantern_save_reward_dishes(p_restaurant uuid,p_item_ids uuid[])
returns jsonb language plpgsql security definer set search_path='' as $save$
declare item uuid; ok boolean;
begin
 if auth.uid() is null or not zaqoota_loyalty.is_owner(p_restaurant) then
   raise exception 'Restaurant owner access required' using errcode='42501';
 end if;
 if p_item_ids is null or cardinality(p_item_ids)>20 then
   raise exception 'Choose up to 20 reward dishes' using errcode='22023';
 end if;
 perform 1 from zaqoota_loyalty.programs where restaurant_id=p_restaurant for update;
 if not found then raise exception 'Save the rewards program before adding dishes' using errcode='22023'; end if;
 foreach item in array p_item_ids loop
   select zaqoota_loyalty.reward_dish_available(m) into ok from public.menu_items m
     where m.id=item and m.restaurant_id=p_restaurant for share;
   if ok is distinct from true then
     raise exception 'Choose an available dish without required options' using errcode='22023';
   end if;
 end loop;
 delete from zaqoota_loyalty.reward_dishes where restaurant_id=p_restaurant;
 insert into zaqoota_loyalty.reward_dishes(restaurant_id,menu_item_id)
   select p_restaurant,x from unnest(p_item_ids) x on conflict do nothing;
 return public.foodlantern_owner_reward_dishes(p_restaurant);
end;
$save$;
revoke all on function public.foodlantern_save_reward_dishes(uuid,uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_save_reward_dishes(uuid,uuid[]) to authenticated;

create function public.foodlantern_guest_reward_dishes(p_code text,p_credential uuid)
returns jsonb language sql stable security definer set search_path='' as $guest$
 select jsonb_build_object('target',p.target,'balance',m.balance,'options',coalesce((
   select jsonb_agg(jsonb_build_object('id',item.id,'name',item.name) order by item.name,item.id)
   from zaqoota_loyalty.reward_dishes d join public.menu_items item
     on (item.restaurant_id,item.id)=(d.restaurant_id,d.menu_item_id)
   where d.restaurant_id=r.id and zaqoota_loyalty.reward_dish_available(item)
 ),'[]'::jsonb))
 from public.restaurants r join zaqoota_loyalty.programs p on p.restaurant_id=r.id and p.enabled
 join zaqoota_loyalty.members m on m.restaurant_id=r.id and m.credential_hash=pg_catalog.sha256(pg_catalog.uuid_send(p_credential))
 where r.public_code=p_code and r.is_published
   and coalesce((zaqoota_billing.entitlement(r.id)->>'menu')::boolean,false)
$guest$;
revoke all on function public.foodlantern_guest_reward_dishes(text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_guest_reward_dishes(text,uuid) to anon,authenticated;

create function public.foodlantern_redeem_reward_dish(
 p_code text,p_table text,p_credential uuid,p_item_id uuid,p_request_id uuid
) returns jsonb language plpgsql security definer set search_path='' as $redeem$
declare
 rid uuid; target_stamps integer; card zaqoota_loyalty.members%rowtype;
 previous zaqoota_loyalty.reward_tickets%rowtype; table_label text:=btrim(p_table);
 dish text; ledger_id uuid; ticket_id uuid;
begin
 if p_code is null or length(p_code) not between 1 and 128 or p_credential is null or
   p_item_id is null or p_request_id is null or table_label is null or length(table_label) not between 1 and 64 then
   return jsonb_build_object('status','unavailable');
 end if;
 select r.id,p.target into rid,target_stamps from public.restaurants r
 join zaqoota_loyalty.programs p on p.restaurant_id=r.id and p.enabled
 where r.public_code=p_code and r.is_published
   and coalesce((zaqoota_billing.entitlement(r.id)->>'menu')::boolean,false) for share of p;
 if not found then return jsonb_build_object('status','unavailable'); end if;

 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('foodlantern-reward-request:'||rid::text||':'||p_request_id::text,0));
 select * into card from zaqoota_loyalty.members where restaurant_id=rid
    and credential_hash=pg_catalog.sha256(pg_catalog.uuid_send(p_credential)) for update;
 if not found then return jsonb_build_object('status','unavailable'); end if;
 select * into previous from zaqoota_loyalty.reward_tickets where restaurant_id=rid and request_id=p_request_id;
 if found then
   if previous.member_id<>card.id or previous.menu_item_id<>p_item_id or previous.table_label<>table_label then
     return jsonb_build_object('status','conflict');
   end if;
   return jsonb_build_object('status','queued','balance',card.balance,'ticket_id',previous.id,'ticket_status',previous.status);
 end if;

 perform 1 from zaqoota_service.active_tables t where t.restaurant_id=rid and t.table_key=table_label for share;
 if not found then return jsonb_build_object('status','unavailable'); end if;
 select m.name into dish from zaqoota_loyalty.reward_dishes d join public.menu_items m
    on (m.restaurant_id,m.id)=(d.restaurant_id,d.menu_item_id)
 where d.restaurant_id=rid and m.id=p_item_id and zaqoota_loyalty.reward_dish_available(m) for share of m;
 if not found then return jsonb_build_object('status','unavailable'); end if;
 if exists(select 1 from zaqoota_loyalty.reward_tickets where restaurant_id=rid and member_id=card.id and status='queued') then
   return jsonb_build_object('status','conflict','balance',card.balance);
 end if;
 if card.balance<target_stamps then
   return jsonb_build_object('status','insufficient','balance',card.balance);
 end if;
 insert into zaqoota_loyalty.ledger(restaurant_id,member_id,actor_id,kind,delta,balance_after,reward,source)
 values(rid,card.id,null,'redeem',-target_stamps,card.balance-target_stamps,dish,'guest_reward_request') returning id into ledger_id;
 insert into zaqoota_loyalty.reward_tickets(restaurant_id,member_id,request_id,table_label,menu_item_id,dish_name,debit,debit_ledger_id)
 values(rid,card.id,p_request_id,table_label,p_item_id,dish,target_stamps,ledger_id) returning id into ticket_id;
 update zaqoota_loyalty.members set balance=card.balance-target_stamps
 where (restaurant_id,id)=(rid,card.id);
 return jsonb_build_object('status','queued','balance',card.balance-target_stamps,'ticket_id',ticket_id,'ticket_status','queued');
end;
$redeem$;
revoke all on function public.foodlantern_redeem_reward_dish(text,text,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_redeem_reward_dish(text,text,uuid,uuid,uuid) to anon,authenticated;

create function public.foodlantern_staff_reward_tickets(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $staff$
declare actor uuid:=auth.uid(); manager boolean;
begin
 if actor is null or not zaqoota_service.can_work(p_restaurant) then
   raise exception 'Restaurant staff access required' using errcode='42501';
 end if;
 manager:=zaqoota_service.can_manage(p_restaurant);
 return jsonb_build_object('tickets',coalesce((select jsonb_agg(
   jsonb_build_object('id',t.id,'table_label',t.table_label,'dish_name',t.dish_name,'status',t.status,'created_at',t.created_at,
     'can_cancel',manager and t.status='queued','can_serve',t.status='queued')
   order by (t.status='queued') desc,t.created_at desc,t.id)
   from (select * from zaqoota_loyalty.reward_tickets x where x.restaurant_id=p_restaurant
      and (x.status='queued' or x.completed_at>=now()-interval '24 hours')
      and (manager or zaqoota_shared_floor.handling_waiter(p_restaurant,x.table_label)=actor)
      order by (x.status='queued') desc,x.created_at desc,x.id limit 200) t
 ),'[]'::jsonb));
end;
$staff$;
revoke all on function public.foodlantern_staff_reward_tickets(uuid) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_staff_reward_tickets(uuid) to authenticated;

create function public.foodlantern_staff_reward_ticket_action(p_restaurant uuid,p_ticket_id uuid,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $action$
declare actor uuid:=auth.uid(); manager boolean; ticket zaqoota_loyalty.reward_tickets%rowtype;
 next_status text; old_balance integer; refund uuid;
begin
 if actor is null or not zaqoota_service.can_work(p_restaurant) then
   raise exception 'Restaurant staff access required' using errcode='42501';
 end if;
 if p_action is null or p_action not in ('serve','cancel') then
   raise exception 'Invalid reward-ticket action' using errcode='22023';
 end if;
 manager:=zaqoota_service.can_manage(p_restaurant);
 if p_action='cancel' and not manager then raise exception 'Manager access required' using errcode='42501'; end if;
 select * into ticket from zaqoota_loyalty.reward_tickets where restaurant_id=p_restaurant and id=p_ticket_id for update;
 if not found then return jsonb_build_object('status','unavailable'); end if;
 if not manager and zaqoota_shared_floor.handling_waiter(p_restaurant,ticket.table_label) is distinct from actor then
   raise exception 'This table is not currently assigned to your account' using errcode='42501';
 end if;
 next_status:=case when p_action='serve' then 'served' else 'cancelled' end;
 if ticket.status=next_status then return jsonb_build_object('status',ticket.status,'replayed',true); end if;
 if ticket.status<>'queued' then return jsonb_build_object('status','conflict'); end if;
 if p_action='cancel' then
   select balance into strict old_balance from zaqoota_loyalty.members
   where (restaurant_id,id)=(p_restaurant,ticket.member_id) for update;
   insert into zaqoota_loyalty.ledger(restaurant_id,member_id,actor_id,kind,delta,balance_after,reward,adjustment_reason,source)
   values(p_restaurant,ticket.member_id,actor,'adjust',ticket.debit,old_balance+ticket.debit,
     ticket.dish_name,'Cancelled complimentary dish request','reward_request_cancel') returning id into refund;
   update zaqoota_loyalty.members set balance=old_balance+ticket.debit
   where (restaurant_id,id)=(p_restaurant,ticket.member_id);
 else
   update zaqoota_loyalty.members set last_redemption_at=clock_timestamp()
   where (restaurant_id,id)=(p_restaurant,ticket.member_id);
 end if;
 update zaqoota_loyalty.reward_tickets
   set status=next_status,completed_at=clock_timestamp(),completed_by=actor,refund_ledger_id=refund
   where id=p_ticket_id and restaurant_id=p_restaurant;
 return jsonb_build_object('status',next_status,'replayed',false);
end;
$action$;
revoke all on function public.foodlantern_staff_reward_ticket_action(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_staff_reward_ticket_action(uuid,uuid,text) to authenticated;

-- Retire the previous redeem-only QR path once this migration is installed.
-- Keep the separately guarded paid-visit award code unchanged for older earn clients.
create or replace function public.loyalty_present(p_code text,p_credential uuid,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $present$
declare
 program zaqoota_loyalty.programs;
 code uuid;
 expires timestamptz;
begin
 if p_action='redeem' then return null; end if;
 if p_action is distinct from 'award' then raise exception 'Invalid card action' using errcode='22023'; end if;
 select p.* into program from zaqoota_loyalty.programs p join public.restaurants r on r.id=p.restaurant_id
   where r.public_code=p_code and r.is_published and p.enabled for share of p;
 if not found then return null; end if;
 code:=gen_random_uuid();
 expires:=clock_timestamp()+interval '5 minutes';
 update zaqoota_loyalty.members
   set code_hash=pg_catalog.sha256(pg_catalog.uuid_send(code)),code_action='award',code_expires_at=expires,code_revision=program.revision
 where restaurant_id=program.restaurant_id and credential_hash=pg_catalog.sha256(pg_catalog.uuid_send(p_credential));
 if not found then return null; end if;
 return jsonb_build_object('code',code,'expires_at',expires);
end;
$present$;
revoke all on function public.loyalty_present(text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.loyalty_present(text,uuid,text) to anon,authenticated;

create or replace function public.loyalty_operate(
 p_restaurant uuid,p_code uuid,p_action text,p_purchase_reference text,p_purchase_minor integer
) returns jsonb language plpgsql security definer set search_path='' as $legacy$
declare existing_action text;
begin
 if auth.uid() is null or not zaqoota_loyalty.can_operate(p_restaurant) then
   raise exception 'Loyalty staff access required' using errcode='42501';
 end if;
 if p_action='award' then return jsonb_build_object('status','visit_award_required'); end if;
 if p_action='redeem' then return jsonb_build_object('status','dish_request_required'); end if;
 if p_action is distinct from 'check' then raise exception 'Invalid loyalty action' using errcode='22023'; end if;
 select m.code_action into existing_action from zaqoota_loyalty.members m
 join zaqoota_loyalty.programs p on p.restaurant_id=m.restaurant_id and p.enabled
 join public.restaurants r on r.id=p.restaurant_id and r.is_published
 where m.restaurant_id=p_restaurant and m.code_hash=pg_catalog.sha256(pg_catalog.uuid_send(p_code))
    and m.code_expires_at>clock_timestamp() and m.code_revision=p.revision;
 return jsonb_build_object('status',case existing_action
   when 'award' then 'visit_award_required' when 'redeem' then 'dish_request_required' else 'invalid_code' end);
end;
$legacy$;
revoke all on function public.loyalty_operate(uuid,uuid,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.loyalty_operate(uuid,uuid,text,text,integer) to authenticated;
