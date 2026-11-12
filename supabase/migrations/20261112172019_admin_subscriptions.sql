-- Requires the tested foundation and traffic/media migrations from PR34/35. Staging first.
begin;
do $$begin if to_regprocedure('public.admit_traffic_media(text,uuid,text,text,uuid)') is null then raise exception 'Apply reviewed traffic/media prerequisites first';end if;end$$;
alter table public.menu_items add column ar_enabled boolean not null default true;
alter table zaqoota_billing.restaurant_subscriptions add column starts_at timestamptz;
update zaqoota_billing.restaurant_subscriptions set starts_at=created_at;
alter table zaqoota_billing.restaurant_subscriptions alter column starts_at set not null;
alter table zaqoota_billing.manual_payments add column intended_charge_id uuid;
alter table zaqoota_billing.manual_payments add foreign key(restaurant_id,intended_charge_id) references zaqoota_billing.charges(restaurant_id,id);
create table zaqoota_billing.legacy_access(restaurant_id uuid primary key references public.restaurants(id),captured_at timestamptz not null default now());
-- Preserve only restaurants present at cutover; new unassigned restaurants cannot publish for free.
insert into zaqoota_billing.legacy_access(restaurant_id) select id from public.restaurants;
create table zaqoota_billing.command_requests(id uuid primary key,kind text not null,restaurant_id uuid not null references public.restaurants(id),payload jsonb not null,result jsonb not null,actor uuid not null,created_at timestamptz not null default now());
create table zaqoota_billing.charge_applications(charge_id uuid primary key references zaqoota_billing.charges(id),restaurant_id uuid not null references public.restaurants(id),applied_until timestamptz not null,created_at timestamptz not null default now());
alter table zaqoota_billing.charge_applications add foreign key(restaurant_id,charge_id) references zaqoota_billing.charges(restaurant_id,id);
create table zaqoota_billing.void_charges(charge_id uuid primary key references zaqoota_billing.charges(id),restaurant_id uuid not null references public.restaurants(id),reason text not null,actor uuid not null,created_at timestamptz not null default now());
alter table zaqoota_billing.void_charges add foreign key(restaurant_id,charge_id) references zaqoota_billing.charges(restaurant_id,id);
alter table zaqoota_billing.legacy_access enable row level security;
alter table zaqoota_billing.command_requests enable row level security;
alter table zaqoota_billing.charge_applications enable row level security;
alter table zaqoota_billing.void_charges enable row level security;
revoke all on all tables in schema zaqoota_billing from public,anon,authenticated,service_role;
create trigger requests_audit after insert on zaqoota_billing.command_requests for each row execute function zaqoota_billing.audit_change();
create trigger applications_audit after insert on zaqoota_billing.charge_applications for each row execute function zaqoota_billing.audit_change();
create trigger voids_audit after insert on zaqoota_billing.void_charges for each row execute function zaqoota_billing.audit_change();
create function zaqoota_billing.deny_history_edit() returns trigger language plpgsql set search_path='' as $$begin raise exception 'Append-only operator history' using errcode='23514';end$$;
create trigger applications_immutable before update or delete on zaqoota_billing.charge_applications for each row execute function zaqoota_billing.deny_history_edit();
create trigger requests_immutable before update or delete on zaqoota_billing.command_requests for each row execute function zaqoota_billing.deny_history_edit();
create trigger voids_immutable before update or delete on zaqoota_billing.void_charges for each row execute function zaqoota_billing.deny_history_edit();

create function zaqoota_billing.lock_writes() returns trigger language plpgsql security definer set search_path='' as $$begin
 perform pg_advisory_xact_lock(619271,1);return null;end$$;
create trigger items_billing_lock before insert or update or delete on public.menu_items for each statement execute function zaqoota_billing.lock_writes();
create trigger models_billing_lock before insert or update or delete on public.models for each statement execute function zaqoota_billing.lock_writes();
create trigger restaurants_billing_lock before insert or update or delete on public.restaurants for each statement execute function zaqoota_billing.lock_writes();
create trigger categories_billing_lock before insert or update or delete on public.categories for each statement execute function zaqoota_billing.lock_writes();
create trigger subscriptions_billing_lock before insert or update or delete on zaqoota_billing.restaurant_subscriptions for each statement execute function zaqoota_billing.lock_writes();
create trigger charges_billing_lock before insert or update or delete on zaqoota_billing.charges for each statement execute function zaqoota_billing.lock_writes();
create function zaqoota_billing.renewal_unique() returns trigger language plpgsql set search_path='' as $$begin
 if new.kind='subscription' and exists(select 1 from zaqoota_billing.charges c where c.restaurant_id=new.restaurant_id and c.kind='subscription' and c.period_start=new.period_start and not exists(select 1 from zaqoota_billing.void_charges v where v.charge_id=c.id)) then raise exception 'Renewal period already charged' using errcode='23505';end if;return new;end$$;
create trigger renewal_once before insert on zaqoota_billing.charges for each row execute function zaqoota_billing.renewal_unique();

create function zaqoota_billing.entitlement(rid uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s zaqoota_billing.restaurant_subscriptions; p zaqoota_billing.plan_versions; live boolean;menu_ok boolean;ar_ok boolean;state text;
begin
 select * into s from zaqoota_billing.restaurant_subscriptions where restaurant_id=rid;
 if not found then return jsonb_build_object('menu',exists(select 1 from zaqoota_billing.legacy_access where restaurant_id=rid),'ar',exists(select 1 from zaqoota_billing.legacy_access where restaurant_id=rid),'status','unassigned');end if;
 select * into p from zaqoota_billing.plan_versions where id=s.plan_version_id;
 live:=coalesce(s.starts_at<=now() and coalesce(s.grace_until,s.paid_until)>now() and s.paid_until>s.starts_at,false);
 menu_ok:=live and not(s.status='suspended' and s.suspension_scope='full');
 ar_ok:=menu_ok and s.status<>'suspended' and coalesce(s.custom_ar_limit,p.ar_limit)>0;
 state:=case when s.status='suspended' then 'suspended' when s.starts_at>now() then 'upcoming' when s.paid_until<=s.starts_at then 'pending' when coalesce(s.grace_until,s.paid_until)<=now() then 'expired' when s.paid_until<=now() then 'grace' else 'active' end;
 return jsonb_build_object('menu',menu_ok,'ar',ar_ok,'status',state,'dish_limit',coalesce(s.custom_dish_limit,p.dish_limit),'ar_limit',coalesce(s.custom_ar_limit,p.ar_limit));
end$$;
create function zaqoota_billing.enforce_capacity(rid uuid) returns void language plpgsql security definer set search_path='' as $$
declare s zaqoota_billing.restaurant_subscriptions;p zaqoota_billing.plan_versions; dishes bigint;ar bigint;
begin
 select count(*),count(*) filter(where i.ar_enabled and exists(select 1 from public.models m where m.id=i.active_model_id and m.item_id=i.id and m.restaurant_id=i.restaurant_id and m.review_status='approved')) into dishes,ar from public.menu_items i where i.restaurant_id=rid and i.is_available and not i.is_archived;
 select * into s from zaqoota_billing.restaurant_subscriptions where restaurant_id=rid;
 if not found then if not exists(select 1 from zaqoota_billing.legacy_access where restaurant_id=rid) and dishes>0 then raise exception 'Assign a package before activating dishes' using errcode='23514';end if;return;end if;
 select * into p from zaqoota_billing.plan_versions where id=s.plan_version_id;
 if dishes>coalesce(s.custom_dish_limit,p.dish_limit) or ar>coalesce(s.custom_ar_limit,p.ar_limit) then raise exception 'Package capacity reached; deactivate excess dishes or AR explicitly' using errcode='23514';end if;
end$$;
create function zaqoota_billing.capacity_trigger() returns trigger language plpgsql security definer set search_path='' as $$begin
 if tg_op<>'DELETE' then perform zaqoota_billing.enforce_capacity(new.restaurant_id);end if;
 if tg_op<>'INSERT' then perform zaqoota_billing.enforce_capacity(old.restaurant_id);end if;return null;end$$;
create constraint trigger items_capacity after insert or update or delete on public.menu_items deferrable initially deferred for each row execute function zaqoota_billing.capacity_trigger();
create constraint trigger models_capacity after insert or update or delete on public.models deferrable initially deferred for each row execute function zaqoota_billing.capacity_trigger();
create constraint trigger subscriptions_capacity after insert or update on zaqoota_billing.restaurant_subscriptions deferrable initially deferred for each row execute function zaqoota_billing.capacity_trigger();
create function zaqoota_billing.publish_guard() returns trigger language plpgsql security definer set search_path='' as $$begin
 if new.is_published and (tg_op='INSERT' or not old.is_published) and not coalesce((zaqoota_billing.entitlement(new.id)->>'menu')::boolean,false) then raise exception 'A verified current subscription is required to publish' using errcode='23514';end if;return new;end$$;
create trigger restaurant_subscription_publish before insert or update of is_published on public.restaurants for each row execute function zaqoota_billing.publish_guard();

-- Acquire the pilot's short transaction lock before the existing model RPCs lock any dish row.
alter function public.publish_dish_model(uuid,uuid,text,text) set schema zaqoota_billing;
alter function zaqoota_billing.publish_dish_model(uuid,uuid,text,text) rename to original_publish_model;
alter function public.review_model(uuid,boolean) set schema zaqoota_billing;
alter function zaqoota_billing.review_model(uuid,boolean) rename to original_review_model;
create function public.publish_dish_model(p_restaurant_id uuid,p_item_id uuid,p_glb_path text,p_usdz_path text default null) returns jsonb language plpgsql security definer set search_path='' as $$begin perform pg_advisory_xact_lock(619271,1);return zaqoota_billing.original_publish_model(p_restaurant_id,p_item_id,p_glb_path,p_usdz_path);end$$;
create function public.review_model(p_model_id uuid,p_approve boolean) returns void language plpgsql security definer set search_path='' as $$begin perform pg_advisory_xact_lock(619271,1);perform zaqoota_billing.original_review_model(p_model_id,p_approve);end$$;
revoke all on function public.publish_dish_model(uuid,uuid,text,text),public.review_model(uuid,boolean) from public,anon;
grant execute on function public.publish_dish_model(uuid,uuid,text,text),public.review_model(uuid,boolean) to authenticated;

alter function public.get_public_menu(text) set schema zaqoota_billing;
alter function zaqoota_billing.get_public_menu(text) rename to original_public_menu;
create function public.get_public_menu(p_code text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rid uuid;ent jsonb;menu jsonb;
begin select id into rid from public.restaurants where public_code=p_code and is_published;if rid is null then return null;end if;
 ent:=zaqoota_billing.entitlement(rid);if not(ent->>'menu')::boolean then return null;end if;
 menu:=zaqoota_billing.original_public_menu(p_code);
 return jsonb_set(menu,'{items}',coalesce((select jsonb_agg(case when(ent->>'ar')::boolean and exists(select 1 from public.menu_items i where i.id=(x->>'id')::uuid and i.restaurant_id=rid and i.ar_enabled) then x else x||jsonb_build_object('glb_path',null,'usdz_path',null,'has_model',false) end) from jsonb_array_elements(menu->'items') x),'[]'::jsonb));
end$$;
revoke all on function public.get_public_menu(text) from public;
grant execute on function public.get_public_menu(text) to anon,authenticated;
alter function public.admit_traffic_media(text,uuid,text,text,uuid) set schema zaqoota_billing;
alter function zaqoota_billing.admit_traffic_media(text,uuid,text,text,uuid) rename to original_media_admission;
create function public.admit_traffic_media(p_code text,p_session uuid,p_ip_hash text,p_kind text,p_item uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare rid uuid;ent jsonb;
begin select id into rid from public.restaurants where public_code=p_code;ent:=zaqoota_billing.entitlement(rid);
 if not coalesce((ent->>'menu')::boolean,false) or p_kind='model' and(not coalesce((ent->>'ar')::boolean,false) or not exists(select 1 from public.menu_items where id=p_item and restaurant_id=rid and ar_enabled)) then return jsonb_build_object('status','not_found');end if;
 return zaqoota_billing.original_media_admission(p_code,p_session,p_ip_hash,p_kind,p_item);
end$$;
revoke all on function public.admit_traffic_media(text,uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.admit_traffic_media(text,uuid,text,text,uuid) to service_role;

create function zaqoota_billing.begin_action(reason text) returns void language plpgsql set search_path='' as $$begin
 if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501';end if;
 if reason is null or length(btrim(reason)) not between 1 and 500 then raise exception 'An action reason is required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(619271,1);perform set_config('zaqoota.audit_reason',reason,true);
end$$;
create function zaqoota_billing.replay(request uuid,kind text,rid uuid,payload jsonb) returns jsonb language plpgsql set search_path='' as $$declare r zaqoota_billing.command_requests;begin
 if request is null then raise exception 'Request identity required' using errcode='22023';end if;
 select * into r from zaqoota_billing.command_requests where id=request;
 if found then if r.kind<>kind or r.restaurant_id<>rid or r.payload<>payload then raise exception 'Request identity conflict' using errcode='22023';end if;return r.result;end if;return null;
end$$;
create function zaqoota_billing.finish(request uuid,kind text,rid uuid,payload jsonb,result jsonb) returns jsonb language plpgsql set search_path='' as $$begin
 insert into zaqoota_billing.command_requests values(request,kind,rid,payload,result,auth.uid(),now());return result;
end$$;
create function zaqoota_billing.period_end(start_at timestamptz,months int,anchor int) returns timestamptz language sql immutable set search_path='' as $$
 with target as(select date_trunc('month',start_at at time zone 'Asia/Karachi')+make_interval(months=>months) m)
 select(m+(least(anchor,extract(day from m+interval '1 month - 1 day')::int)-1)*interval '1 day') at time zone 'Asia/Karachi' from target;
$$;

create function public.operator_assign_package(p_restaurant uuid,p_plan uuid,p_start timestamptz,p_dish_limit int,p_ar_limit int,p_reason text,p_request uuid,p_active_items uuid[] default null,p_ar_items uuid[] default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare payload jsonb:=jsonb_build_array(p_plan,p_start,p_dish_limit,p_ar_limit,p_active_items,p_ar_items);result jsonb;oldsub zaqoota_billing.restaurant_subscriptions;v_plan zaqoota_billing.plan_versions;
begin perform zaqoota_billing.begin_action(p_reason);result:=zaqoota_billing.replay(p_request,'assign',p_restaurant,payload);if result is not null then return result;end if;
 select * into v_plan from zaqoota_billing.plan_versions where id=p_plan and published_at is not null;if not found or p_start is null or p_dish_limit<0 or p_ar_limit<0 then raise exception 'Invalid package agreement' using errcode='22023';end if;
 if (p_start at time zone 'Asia/Karachi')::time<>'00:00:00'::time then raise exception 'Start at midnight Pakistan time' using errcode='22023';end if;
 select * into oldsub from zaqoota_billing.restaurant_subscriptions where restaurant_id=p_restaurant for update;
 if found and p_start is distinct from oldsub.starts_at then raise exception 'An existing agreement start date is immutable' using errcode='23514';end if;
 if found and oldsub.plan_version_id<>p_plan and oldsub.paid_until>now() then raise exception 'Package change waits until current paid period ends; no automatic proration' using errcode='23514';end if;
 if exists(select 1 from zaqoota_billing.charges c where c.restaurant_id=p_restaurant and c.kind='subscription' and not exists(select 1 from zaqoota_billing.charge_applications a where a.charge_id=c.id) and not exists(select 1 from zaqoota_billing.void_charges v where v.charge_id=c.id)) then raise exception 'Settle or void the pending renewal first' using errcode='23514';end if;
 if p_active_items is not null and exists(select 1 from unnest(p_active_items) x where not exists(select 1 from public.menu_items where id=x and restaurant_id=p_restaurant and not is_archived)) or p_ar_items is not null and exists(select 1 from unnest(p_ar_items) x where not exists(select 1 from public.menu_items where id=x and restaurant_id=p_restaurant and not is_archived)) then raise exception 'Dish selection scope mismatch' using errcode='23503';end if;
 insert into zaqoota_billing.restaurant_subscriptions(restaurant_id,plan_version_id,paid_until,starts_at,billing_anchor_day,status,custom_dish_limit,custom_ar_limit)
 values(p_restaurant,p_plan,p_start,p_start,extract(day from p_start at time zone 'Asia/Karachi')::int,'pending',p_dish_limit,p_ar_limit)
 on conflict(restaurant_id) do update set plan_version_id=excluded.plan_version_id,custom_dish_limit=excluded.custom_dish_limit,custom_ar_limit=excluded.custom_ar_limit,revision=zaqoota_billing.restaurant_subscriptions.revision+1;
 if p_active_items is not null then update public.menu_items set is_available=id=any(p_active_items) where restaurant_id=p_restaurant and not is_archived;end if;
 if p_ar_items is not null then update public.menu_items set ar_enabled=id=any(p_ar_items) where restaurant_id=p_restaurant;end if;
 perform zaqoota_billing.enforce_capacity(p_restaurant);
 result:=jsonb_build_object('restaurant_id',p_restaurant,'entitlement',zaqoota_billing.entitlement(p_restaurant));return zaqoota_billing.finish(p_request,'assign',p_restaurant,payload,result);
end$$;

create function public.operator_create_charge(p_restaurant uuid,p_kind text,p_description text,p_amount bigint,p_model uuid,p_months int,p_reason text,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare payload jsonb:=jsonb_build_array(p_kind,p_description,p_amount,p_model,p_months);result jsonb;s zaqoota_billing.restaurant_subscriptions;p zaqoota_billing.plan_versions;charge uuid;start_at timestamptz;end_at timestamptz;amount bigint;snapshot jsonb;item uuid;anchor int;
begin perform zaqoota_billing.begin_action(p_reason);result:=zaqoota_billing.replay(p_request,'charge',p_restaurant,payload);if result is not null then return result;end if;
 select * into s from zaqoota_billing.restaurant_subscriptions where restaurant_id=p_restaurant for update;if not found then raise exception 'Assign package first' using errcode='23514';end if;select * into p from zaqoota_billing.plan_versions where id=s.plan_version_id;
 if p_kind is null or p_kind not in ('subscription','standard_model','setup','photography') or p_description is null or length(btrim(p_description)) not between 1 and 200 then raise exception 'Invalid charge' using errcode='22023';end if;
 if p_kind='subscription' then
  if p_months is null or p_months not between 1 and 12 then raise exception 'Choose 1 to 12 calendar months' using errcode='22023';end if;
  select c.id into charge from zaqoota_billing.charges c where c.restaurant_id=p_restaurant and c.kind='subscription' and not exists(select 1 from zaqoota_billing.charge_applications a where a.charge_id=c.id) and not exists(select 1 from zaqoota_billing.void_charges v where v.charge_id=c.id) limit 1;
  if charge is not null then return zaqoota_billing.finish(p_request,'charge',p_restaurant,payload,jsonb_build_object('charge_id',charge,'existing',true));end if;
  start_at:=greatest(s.starts_at,s.paid_until,date_trunc('day',now() at time zone 'Asia/Karachi') at time zone 'Asia/Karachi');anchor:=case when start_at>s.paid_until and start_at>s.starts_at then extract(day from start_at at time zone 'Asia/Karachi')::int else s.billing_anchor_day end;end_at:=zaqoota_billing.period_end(start_at,p_months,anchor);amount:=p.monthly_price_paisa*p_months;
 elsif p_kind='standard_model' then
  select item_id into item from public.models where id=p_model and restaurant_id=p_restaurant and review_status='approved';if item is null then raise exception 'Approved standard model required' using errcode='23514';end if;
  if exists(select 1 from zaqoota_billing.charges c where c.restaurant_id=p_restaurant and c.kind='standard_model' and c.model_id=p_model and not exists(select 1 from zaqoota_billing.void_charges v where v.charge_id=c.id)) then raise exception 'This approved model is already charged' using errcode='23514';end if;amount:=p.standard_model_price_paisa;
 elsif p_kind='setup' then amount:=p.setup_price_paisa;
 else if p_amount is null or p_amount<=0 or p_amount>1000000000 then raise exception 'Positive photography quote required' using errcode='22023';end if;amount:=p_amount;
 end if;
 snapshot:=jsonb_build_object('plan_version',p.id,'plan_name',p.name,'version',p.version,'monthly_price_paisa',p.monthly_price_paisa,'dish_limit',coalesce(s.custom_dish_limit,p.dish_limit),'ar_limit',coalesce(s.custom_ar_limit,p.ar_limit),'amount_paisa',amount,'months',p_months,'billing_anchor_day',anchor);
 insert into zaqoota_billing.charges(restaurant_id,plan_version_id,kind,amount_paisa,description,price_snapshot,service_reference,model_id,item_id,period_start,period_end,status)
 values(p_restaurant,p.id,p_kind,amount,p_description,snapshot,p_request::text,case when p_kind='standard_model' then p_model end,item,start_at,end_at,'posted') returning id into charge;
 return zaqoota_billing.finish(p_request,'charge',p_restaurant,payload,jsonb_build_object('charge_id',charge,'amount_paisa',amount,'period_start',start_at,'period_end',end_at));
end$$;

create function public.operator_record_payment(p_restaurant uuid,p_charge uuid,p_amount bigint,p_method text,p_reference text,p_received timestamptz,p_reason text,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare payload jsonb:=jsonb_build_array(p_charge,p_amount,p_method,p_reference,p_received);result jsonb;payment uuid;
begin perform zaqoota_billing.begin_action(p_reason);result:=zaqoota_billing.replay(p_request,'record',p_restaurant,payload);if result is not null then return result;end if;
 if p_amount is null or p_amount<=0 or p_amount>1000000000 or p_received is null or p_received>now()+interval '1 day' or p_reference is null or length(btrim(p_reference)) not between 1 and 128 then raise exception 'Invalid payment receipt' using errcode='22023';end if;
 if not exists(select 1 from zaqoota_billing.charges where id=p_charge and restaurant_id=p_restaurant and status='posted') or exists(select 1 from zaqoota_billing.void_charges where charge_id=p_charge) then raise exception 'Charge scope mismatch' using errcode='23503';end if;
 insert into zaqoota_billing.manual_payments(restaurant_id,intended_charge_id,amount_paisa,method,receipt_reference,idempotency_key,received_at,status)
 values(p_restaurant,p_charge,p_amount,p_method,btrim(p_reference),p_request,p_received,'recorded') returning id into payment;
 return zaqoota_billing.finish(p_request,'record',p_restaurant,payload,jsonb_build_object('payment_id',payment,'verified',false));
end$$;
create function public.operator_verify_payment(p_payment uuid,p_reason text,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m zaqoota_billing.manual_payments;c zaqoota_billing.charges;s zaqoota_billing.restaurant_subscriptions;payload jsonb:=jsonb_build_array(p_payment);result jsonb;remaining bigint;allocation bigint;
begin perform zaqoota_billing.begin_action(p_reason);select * into m from zaqoota_billing.manual_payments where id=p_payment for update;if not found then raise exception 'Payment not found' using errcode='P0002';end if;
 result:=zaqoota_billing.replay(p_request,'verify',m.restaurant_id,payload);if result is not null then return result;end if;
 if m.status='posted' then return zaqoota_billing.finish(p_request,'verify',m.restaurant_id,payload,jsonb_build_object('payment_id',m.id,'already_verified',true));end if;
 select * into c from zaqoota_billing.charges where id=m.intended_charge_id and restaurant_id=m.restaurant_id for update;
 if not found or exists(select 1 from zaqoota_billing.void_charges where charge_id=c.id) then raise exception 'Intended charge is unavailable' using errcode='23514';end if;
 remaining:=c.amount_paisa-coalesce((select sum(amount_paisa) from zaqoota_billing.payment_allocations where charge_id=c.id),0);allocation:=least(m.amount_paisa,remaining);
 if allocation>0 then insert into zaqoota_billing.payment_allocations(restaurant_id,payment_id,charge_id,amount_paisa) values(m.restaurant_id,m.id,c.id,allocation);end if;
 update zaqoota_billing.manual_payments set status='posted',verified_by=auth.uid() where id=m.id;
 if c.kind='subscription' and remaining=allocation and not exists(select 1 from zaqoota_billing.charge_applications where charge_id=c.id) then
  select * into s from zaqoota_billing.restaurant_subscriptions where restaurant_id=m.restaurant_id for update;
  if s.plan_version_id<>c.plan_version_id or c.period_start<s.paid_until then raise exception 'Agreement changed; review this payment before applying' using errcode='23514';end if;
  insert into zaqoota_billing.charge_applications(charge_id,restaurant_id,applied_until) values(c.id,m.restaurant_id,c.period_end);
  update zaqoota_billing.restaurant_subscriptions set paid_until=c.period_end,billing_anchor_day=coalesce((c.price_snapshot->>'billing_anchor_day')::int,billing_anchor_day),grace_until=null,status=case when status='suspended' then status else 'active' end,revision=revision+1 where restaurant_id=m.restaurant_id;
 end if;
 result:=jsonb_build_object('payment_id',m.id,'verified',true,'allocated_paisa',allocation,'credit_paisa',m.amount_paisa-allocation,'entitlement',zaqoota_billing.entitlement(m.restaurant_id));
 return zaqoota_billing.finish(p_request,'verify',m.restaurant_id,payload,result);
end$$;

create function public.operator_subscription_state(p_restaurant uuid,p_scope text,p_reason text,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare payload jsonb:=jsonb_build_array(p_scope);result jsonb;
begin perform zaqoota_billing.begin_action(p_reason);result:=zaqoota_billing.replay(p_request,'state',p_restaurant,payload);if result is not null then return result;end if;
 if p_scope is null or p_scope not in ('restore','ar_only','full') then raise exception 'Invalid suspension scope' using errcode='22023';end if;
 update zaqoota_billing.restaurant_subscriptions set status=case when p_scope<>'restore' then 'suspended' when paid_until<=starts_at then 'pending' when paid_until>now() then 'active' else 'expired' end,suspension_scope=case when p_scope='restore' then null else p_scope end,suspension_reason=case when p_scope='restore' then null else p_reason end,revision=revision+1 where restaurant_id=p_restaurant;
 if not found then raise exception 'Assign a package first' using errcode='23514';end if;
 return zaqoota_billing.finish(p_request,'state',p_restaurant,payload,jsonb_build_object('restaurant_id',p_restaurant,'entitlement',zaqoota_billing.entitlement(p_restaurant)));
end$$;
create function public.operator_void_charge(p_charge uuid,p_reason text,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare rid uuid;payload jsonb:=jsonb_build_array(p_charge);result jsonb;
begin perform zaqoota_billing.begin_action(p_reason);select restaurant_id into rid from zaqoota_billing.charges where id=p_charge;
 if rid is null then raise exception 'Charge not found' using errcode='P0002';end if;result:=zaqoota_billing.replay(p_request,'void',rid,payload);if result is not null then return result;end if;
 if exists(select 1 from zaqoota_billing.payment_allocations where charge_id=p_charge) then raise exception 'Allocated charges require a compensating financial correction' using errcode='23514';end if;
 insert into zaqoota_billing.void_charges(charge_id,restaurant_id,reason,actor,created_at) values(p_charge,rid,p_reason,auth.uid(),now()) on conflict do nothing;
 return zaqoota_billing.finish(p_request,'void',rid,payload,jsonb_build_object('charge_id',p_charge,'void',true));
end$$;
create function public.get_operator_billing(p_restaurant uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$begin
 if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501';end if;
 return jsonb_build_object('subscription',(select to_jsonb(s) from zaqoota_billing.restaurant_subscriptions s where restaurant_id=p_restaurant),'effective',zaqoota_billing.entitlement(p_restaurant),
 'dishes',(select coalesce(jsonb_agg(to_jsonb(i) order by i.name,i.id),'[]'::jsonb) from(select id,name,is_available,is_archived,ar_enabled,active_model_id from public.menu_items where restaurant_id=p_restaurant)i),
 'charges',(select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at desc),'[]'::jsonb) from(select c.*,exists(select 1 from zaqoota_billing.void_charges where charge_id=c.id) as voided,coalesce((select sum(amount_paisa) from zaqoota_billing.payment_allocations where charge_id=c.id),0) as allocated_paisa,exists(select 1 from zaqoota_billing.charge_applications where charge_id=c.id) as applied from zaqoota_billing.charges c where c.restaurant_id=p_restaurant order by c.created_at desc,id limit 100)c),
 'payments',(select coalesce(jsonb_agg(to_jsonb(p) order by p.created_at desc),'[]'::jsonb) from(select p.*,coalesce((select sum(amount_paisa) from zaqoota_billing.payment_allocations where payment_id=p.id),0) as allocated_paisa from zaqoota_billing.manual_payments p where restaurant_id=p_restaurant order by created_at desc,id limit 100)p),
 'audit',(select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc,a.id desc),'[]'::jsonb) from(select id,actor,action,relation,reason,created_at from zaqoota_billing.operator_audit where record_key=p_restaurant::text or before_record->>'restaurant_id'=p_restaurant::text or after_record->>'restaurant_id'=p_restaurant::text order by id desc limit 100)a));
end$$;

revoke all on all functions in schema zaqoota_billing from public,anon,authenticated,service_role;
-- Keep the existing overview's approved-model counter consistent with the new explicit AR switch.
do $$declare definition text;begin
 select pg_get_functiondef('public.get_operator_restaurants(text,integer)'::regprocedure) into definition;
 if position('m.review_status=''approved''' in definition)=0 then raise exception 'Review overview query compatibility';end if;
 execute replace(definition,'m.review_status=''approved''','m.review_status=''approved'' and i.ar_enabled');
end$$;
revoke all on function public.operator_assign_package(uuid,uuid,timestamptz,int,int,text,uuid,uuid[],uuid[]),public.operator_create_charge(uuid,text,text,bigint,uuid,int,text,uuid),public.operator_record_payment(uuid,uuid,bigint,text,text,timestamptz,text,uuid),public.operator_verify_payment(uuid,text,uuid),public.operator_subscription_state(uuid,text,text,uuid),public.operator_void_charge(uuid,text,uuid),public.get_operator_billing(uuid) from public,anon;
grant execute on function public.operator_assign_package(uuid,uuid,timestamptz,int,int,text,uuid,uuid[],uuid[]),public.operator_create_charge(uuid,text,text,bigint,uuid,int,text,uuid),public.operator_record_payment(uuid,uuid,bigint,text,text,timestamptz,text,uuid),public.operator_verify_payment(uuid,text,uuid),public.operator_subscription_state(uuid,text,text,uuid),public.operator_void_charge(uuid,text,uuid),public.get_operator_billing(uuid) to authenticated;
commit;
