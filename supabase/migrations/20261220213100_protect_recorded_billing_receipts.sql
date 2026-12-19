begin;

-- Additive index and RPC hardening; do not modify posted charges, receipts, or terms.
create index if not exists manual_payments_recorded_charge_idx
  on zaqoota_billing.manual_payments (intended_charge_id, restaurant_id) where status='recorded';

create or replace function public.operator_record_payment(p_restaurant uuid,p_charge uuid,p_amount bigint,p_method text,p_reference text,p_received timestamptz,p_reason text,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare payload jsonb:=jsonb_build_array(p_charge,p_amount,p_method,p_reference,p_received);result jsonb;payment uuid;
begin perform zaqoota_billing.begin_action(p_reason);result:=zaqoota_billing.replay(p_request,'record',p_restaurant,payload);if result is not null then return result;end if;
 if p_amount is null or p_amount<=0 or p_amount>1000000000 or p_received is null or p_received>now()+interval '1 day' or p_reference is null or length(btrim(p_reference)) not between 1 and 128 then raise exception 'Invalid payment receipt' using errcode='22023';end if;
 -- Serialize with voiding and verification on the intended charge before checking live state.
 perform 1 from zaqoota_billing.charges where id=p_charge and restaurant_id=p_restaurant and status='posted' for update;
 if not found or exists(select 1 from zaqoota_billing.void_charges where charge_id=p_charge) then raise exception 'Charge scope mismatch' using errcode='23503';end if;
 insert into zaqoota_billing.manual_payments(restaurant_id,intended_charge_id,amount_paisa,method,receipt_reference,idempotency_key,received_at,status)
 values(p_restaurant,p_charge,p_amount,p_method,btrim(p_reference),p_request,p_received,'recorded') returning id into payment;
 return zaqoota_billing.finish(p_request,'record',p_restaurant,payload,jsonb_build_object('payment_id',payment,'verified',false));
end$$;

create or replace function public.operator_void_charge(p_charge uuid,p_reason text,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare rid uuid;payload jsonb:=jsonb_build_array(p_charge);result jsonb;
begin perform zaqoota_billing.begin_action(p_reason);select restaurant_id into rid from zaqoota_billing.charges where id=p_charge for update;
 if rid is null then raise exception 'Charge not found' using errcode='P0002';end if;result:=zaqoota_billing.replay(p_request,'void',rid,payload);if result is not null then return result;end if;
 if exists(select 1 from zaqoota_billing.payment_allocations where charge_id=p_charge) then raise exception 'Allocated charges require a compensating financial correction' using errcode='23514';end if;
 if exists(select 1 from zaqoota_billing.manual_payments where intended_charge_id=p_charge and restaurant_id=rid and status='recorded') then raise exception 'Review the recorded receipt before voiding this charge' using errcode='23514';end if;
 insert into zaqoota_billing.void_charges(charge_id,restaurant_id,reason,actor,created_at) values(p_charge,rid,p_reason,auth.uid(),now()) on conflict do nothing;
 return zaqoota_billing.finish(p_request,'void',rid,payload,jsonb_build_object('charge_id',p_charge,'void',true));
end$$;

create or replace function public.get_operator_billing(p_restaurant uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$begin
 if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501';end if;
 return jsonb_build_object('subscription',(select to_jsonb(s) from zaqoota_billing.restaurant_subscriptions s where restaurant_id=p_restaurant),'effective',zaqoota_billing.entitlement(p_restaurant),
 'dishes',(select coalesce(jsonb_agg(to_jsonb(i) order by i.name,i.id),'[]'::jsonb) from(select id,name,is_available,is_archived,ar_enabled,active_model_id from public.menu_items where restaurant_id=p_restaurant)i),
 'charges',(select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at desc),'[]'::jsonb) from(select c.*,exists(select 1 from zaqoota_billing.void_charges where charge_id=c.id) as voided,exists(select 1 from zaqoota_billing.manual_payments m where m.intended_charge_id=c.id and m.restaurant_id=c.restaurant_id and m.status='recorded') as has_recorded_receipt,coalesce((select sum(amount_paisa) from zaqoota_billing.payment_allocations where charge_id=c.id),0) as allocated_paisa,exists(select 1 from zaqoota_billing.charge_applications where charge_id=c.id) as applied from zaqoota_billing.charges c where c.restaurant_id=p_restaurant order by c.created_at desc,id limit 100)c),
 'payments',(select coalesce(jsonb_agg(to_jsonb(p) order by p.created_at desc),'[]'::jsonb) from(select p.*,coalesce((select sum(amount_paisa) from zaqoota_billing.payment_allocations where payment_id=p.id),0) as allocated_paisa from zaqoota_billing.manual_payments p where restaurant_id=p_restaurant order by created_at desc,id limit 100)p),
 'audit',(select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc,a.id desc),'[]'::jsonb) from(select id,actor,action,relation,reason,created_at from zaqoota_billing.operator_audit where record_key=p_restaurant::text or before_record->>'restaurant_id'=p_restaurant::text or after_record->>'restaurant_id'=p_restaurant::text order by id desc limit 100)a));
end$$;

commit;
