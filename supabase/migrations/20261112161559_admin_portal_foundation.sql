-- Source only. No operator bootstrap, restaurant plan assignment or enforcement cutover.
begin;
create schema zaqoota_billing;
revoke all on schema zaqoota_billing from public,anon,authenticated;

-- Cover existing admin bypasses as well as the new portal. Owner membership stays unchanged.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and coalesce((select auth.jwt())->>'aal','')='aal2'
 and exists(select 1 from public.platform_admins where user_id=(select auth.uid()));
$$;
revoke all on function public.is_admin() from public,anon;
grant execute on function public.is_admin() to authenticated;

create function public.get_operator_access() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('operator',exists(select 1 from public.platform_admins where user_id=(select auth.uid())),
 'allowed',public.is_admin());
$$;
revoke all on function public.get_operator_access() from public,anon;
grant execute on function public.get_operator_access() to authenticated;

create table zaqoota_billing.plan_versions(
 id uuid primary key default gen_random_uuid(), code text not null, version int not null check(version>0),
 name text not null, currency text not null default 'PKR' check(currency='PKR'),
 monthly_price_paisa bigint not null check(monthly_price_paisa>=0),
 dish_limit int not null check(dish_limit>=0), ar_limit int not null check(ar_limit>=0),
 setup_price_paisa bigint not null check(setup_price_paisa>=0),
 standard_model_price_paisa bigint not null default 300000 check(standard_model_price_paisa>=0),
 features jsonb not null default '{"ordering":false}' check(jsonb_typeof(features)='object'),
 published_at timestamptz, unique(code,version)
);
create table zaqoota_billing.restaurant_subscriptions(
 restaurant_id uuid primary key references public.restaurants(id),
 plan_version_id uuid not null references zaqoota_billing.plan_versions(id),
 paid_until timestamptz, grace_until timestamptz, billing_anchor_day int check(billing_anchor_day between 1 and 31),
 status text not null default 'pending' check(status in ('pending','active','suspended','expired')),
 custom_dish_limit int check(custom_dish_limit>=0), custom_ar_limit int check(custom_ar_limit>=0),
 feature_overrides jsonb not null default '{}' check(jsonb_typeof(feature_overrides)='object'),
 suspension_scope text check(suspension_scope in ('ar_only','full')), suspension_reason text,
 revision bigint not null default 1, created_at timestamptz not null default now(),
 check(status<>'active' or paid_until is not null),
 check(grace_until is null or paid_until is not null and grace_until>=paid_until),
 check(status<>'suspended' or suspension_scope is not null and nullif(btrim(suspension_reason),'') is not null)
);
create table zaqoota_billing.charges(
 id uuid primary key default gen_random_uuid(),restaurant_id uuid not null references public.restaurants(id),
 plan_version_id uuid references zaqoota_billing.plan_versions(id),
 kind text not null check(kind in ('subscription','standard_model','setup','photography','adjustment')),
 amount_paisa bigint not null check(amount_paisa>0), currency text not null default 'PKR' check(currency='PKR'),
 description text not null, price_snapshot jsonb not null check(jsonb_typeof(price_snapshot)='object'),
 service_reference text not null, model_id uuid,item_id uuid, period_start timestamptz,period_end timestamptz,
 status text not null default 'draft' check(status in ('draft','posted')),
 created_at timestamptz not null default now(),unique(restaurant_id,service_reference),unique(restaurant_id,id),
 check(period_end is null or period_start is not null and period_end>period_start),
 check((model_id is null)=(item_id is null)),
 foreign key(restaurant_id,item_id,model_id) references public.models(restaurant_id,item_id,id)
);
create table zaqoota_billing.manual_payments(
 id uuid primary key default gen_random_uuid(),restaurant_id uuid not null references public.restaurants(id),
 amount_paisa bigint not null check(amount_paisa>0),currency text not null default 'PKR' check(currency='PKR'),
 method text not null check(method in ('cash','bank_transfer','easypaisa','jazzcash','other')),
 receipt_reference text not null, idempotency_key uuid not null unique,
 received_at timestamptz not null,verified_by uuid references auth.users(id),
 status text not null default 'recorded' check(status in ('recorded','posted')),
 reversal_of uuid,created_at timestamptz not null default now(),
 foreign key(restaurant_id,reversal_of) references zaqoota_billing.manual_payments(restaurant_id,id),
 unique(restaurant_id,id), unique(method,receipt_reference),check(reversal_of is null or reversal_of<>id)
);
create table zaqoota_billing.payment_allocations(
 id uuid primary key default gen_random_uuid(),restaurant_id uuid not null references public.restaurants(id),
 payment_id uuid not null,charge_id uuid not null,amount_paisa bigint not null check(amount_paisa>0),
 foreign key(restaurant_id,payment_id) references zaqoota_billing.manual_payments(restaurant_id,id),
 foreign key(restaurant_id,charge_id) references zaqoota_billing.charges(restaurant_id,id),
 unique(payment_id,charge_id)
);
create table zaqoota_billing.operator_audit(
 id bigint generated always as identity primary key,actor uuid, database_role text not null,
 action text not null, relation text not null, record_key text not null,
 before_record jsonb,after_record jsonb, reason text,created_at timestamptz not null default now()
);
create index subscriptions_expiry on zaqoota_billing.restaurant_subscriptions(paid_until);
create index charges_restaurant on zaqoota_billing.charges(restaurant_id,created_at desc);
create index payments_restaurant on zaqoota_billing.manual_payments(restaurant_id,received_at desc);
create index audit_record on zaqoota_billing.operator_audit(relation,record_key,created_at desc);
alter table zaqoota_billing.plan_versions enable row level security;
alter table zaqoota_billing.restaurant_subscriptions enable row level security;
alter table zaqoota_billing.charges enable row level security;
alter table zaqoota_billing.manual_payments enable row level security;
alter table zaqoota_billing.payment_allocations enable row level security;
alter table zaqoota_billing.operator_audit enable row level security;
revoke all on all tables in schema zaqoota_billing from public,anon,authenticated,service_role;
revoke all on all sequences in schema zaqoota_billing from public,anon,authenticated,service_role;

create function zaqoota_billing.audit_change() returns trigger language plpgsql security definer set search_path='' as $$
declare oldrow jsonb;newrow jsonb;
begin
 if tg_op<>'INSERT' then oldrow:=to_jsonb(old);end if;
 if tg_op<>'DELETE' then newrow:=to_jsonb(new);end if;
 insert into zaqoota_billing.operator_audit(actor,database_role,action,relation,record_key,before_record,after_record,reason)
 values((select auth.uid()),session_user,tg_op,tg_table_name,
 coalesce(newrow->>'id',newrow->>'restaurant_id',newrow->>'user_id',oldrow->>'id',oldrow->>'restaurant_id',oldrow->>'user_id'),oldrow,newrow,
 nullif(current_setting('zaqoota.audit_reason',true),''));
 return coalesce(new,old);
end $$;
create function zaqoota_billing.prevent_history_change() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='operator_audit' or (tg_table_name='plan_versions' and to_jsonb(old)->>'published_at' is not null)
 or (tg_table_name in ('charges','manual_payments') and to_jsonb(old)->>'status'='posted') then
 raise exception 'Historical records are immutable; use a new version or compensating record' using errcode='23514';end if;
 return coalesce(new,old);
end $$;
create trigger audit_append_only before update or delete on zaqoota_billing.operator_audit for each row execute function zaqoota_billing.prevent_history_change();
create trigger plans_immutable before update or delete on zaqoota_billing.plan_versions for each row execute function zaqoota_billing.prevent_history_change();
create trigger charges_immutable before update or delete on zaqoota_billing.charges for each row execute function zaqoota_billing.prevent_history_change();
create trigger payments_immutable before update or delete on zaqoota_billing.manual_payments for each row execute function zaqoota_billing.prevent_history_change();
create trigger plans_audit after insert or update or delete on zaqoota_billing.plan_versions for each row execute function zaqoota_billing.audit_change();
create trigger subscriptions_audit after insert or update or delete on zaqoota_billing.restaurant_subscriptions for each row execute function zaqoota_billing.audit_change();
create trigger charges_audit after insert or update or delete on zaqoota_billing.charges for each row execute function zaqoota_billing.audit_change();
create trigger payments_audit after insert or update or delete on zaqoota_billing.manual_payments for each row execute function zaqoota_billing.audit_change();
create trigger allocations_audit after insert or update or delete on zaqoota_billing.payment_allocations for each row execute function zaqoota_billing.audit_change();
create trigger platform_admins_audit after insert or update or delete on public.platform_admins for each row execute function zaqoota_billing.audit_change();
create function zaqoota_billing.check_allocation() returns trigger language plpgsql set search_path='' as $$
declare payment_total bigint;charge_total bigint;
begin
 select amount_paisa into payment_total from zaqoota_billing.manual_payments where id=new.payment_id and restaurant_id=new.restaurant_id for update;
 select amount_paisa into charge_total from zaqoota_billing.charges where id=new.charge_id and restaurant_id=new.restaurant_id for update;
 if payment_total is null or charge_total is null then raise exception 'Allocation tenant mismatch' using errcode='23503';end if;
 if new.amount_paisa+coalesce((select sum(amount_paisa) from zaqoota_billing.payment_allocations where payment_id=new.payment_id and id<>new.id),0)>payment_total
 or new.amount_paisa+coalesce((select sum(amount_paisa) from zaqoota_billing.payment_allocations where charge_id=new.charge_id and id<>new.id),0)>charge_total then
 raise exception 'Allocation exceeds outstanding amount' using errcode='23514';end if;
 return new;
end $$;
create trigger allocation_budget before insert or update on zaqoota_billing.payment_allocations for each row execute function zaqoota_billing.check_allocation();
revoke all on all functions in schema zaqoota_billing from public,anon,authenticated,service_role;
select set_config('zaqoota.audit_reason','Version 1 packages, source migration',true);
insert into zaqoota_billing.plan_versions(code,version,name,monthly_price_paisa,dish_limit,ar_limit,setup_price_paisa,published_at) values
 ('basic',1,'Basic',199000,40,0,350000,now()),
 ('ar_starter',1,'AR Starter',299000,80,5,650000,now()),
 ('ar_premium',1,'AR Premium',449000,150,15,1150000,now());

create function public.get_operator_restaurants(p_search text default '',p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501';end if;
 if p_search is null or length(p_search)>100 or p_offset is null or p_offset<0 or p_offset>100000 then raise exception 'Invalid filter' using errcode='22023';end if;
 with filtered as(select r.id,r.name,r.public_code,r.is_published,r.created_at from public.restaurants r
 where p_search='' or position(lower(p_search) in lower(r.name))>0 or position(lower(p_search) in lower(r.public_code))>0),
 page as(select * from filtered order by created_at desc,id limit 25 offset p_offset),
 summaries as(select r.*,p.name as plan_name,p.version as plan_version,s.status,s.paid_until,
 coalesce(s.custom_dish_limit,p.dish_limit) as dish_limit,coalesce(s.custom_ar_limit,p.ar_limit) as ar_limit,
 (select count(*) from public.menu_items i where i.restaurant_id=r.id and i.is_available and not i.is_archived) as active_dishes,
 (select count(*) from public.menu_items i join public.models m on m.id=i.active_model_id and m.restaurant_id=i.restaurant_id and m.item_id=i.id and m.review_status='approved'
 where i.restaurant_id=r.id and i.is_available and not i.is_archived) as active_ar
 from page r left join zaqoota_billing.restaurant_subscriptions s on s.restaurant_id=r.id left join zaqoota_billing.plan_versions p on p.id=s.plan_version_id)
 select jsonb_build_object('restaurants',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id) from summaries x),'[]'::jsonb),
 'total',(select count(*) from filtered)) into result;
 return result;
end $$;
create function public.get_operator_restaurant(p_restaurant uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501';end if;
 if not exists(select 1 from public.restaurants where id=p_restaurant) then raise exception 'Restaurant not found' using errcode='P0002';end if;
 return jsonb_build_object('restaurant',(select jsonb_build_object('id',id,'name',name,'public_code',public_code,'currency',currency,'is_published',is_published,'created_at',created_at) from public.restaurants where id=p_restaurant),
 'membership_count',(select count(*) from public.restaurant_members where restaurant_id=p_restaurant),
 'subscription',(select to_jsonb(s) from zaqoota_billing.restaurant_subscriptions s where restaurant_id=p_restaurant),
 'plan',(select to_jsonb(p) from zaqoota_billing.plan_versions p join zaqoota_billing.restaurant_subscriptions s on s.plan_version_id=p.id where s.restaurant_id=p_restaurant),
 'charges',(select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at desc),'[]'::jsonb) from (select id,kind,amount_paisa,currency,description,status,created_at from zaqoota_billing.charges where restaurant_id=p_restaurant order by created_at desc,id limit 25)c),
 'payments',(select coalesce(jsonb_agg(to_jsonb(p) order by p.received_at desc),'[]'::jsonb) from (select id,amount_paisa,currency,method,status,received_at from zaqoota_billing.manual_payments where restaurant_id=p_restaurant order by received_at desc,id limit 25)p));
end $$;
create function public.get_operator_plans() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501';end if;
 return(select coalesce(jsonb_agg(to_jsonb(p) order by p.monthly_price_paisa,p.version),'[]'::jsonb) from zaqoota_billing.plan_versions p where published_at is not null);
end $$;
revoke all on function public.get_operator_restaurants(text,int),public.get_operator_restaurant(uuid),public.get_operator_plans() from public,anon;
grant execute on function public.get_operator_restaurants(text,int),public.get_operator_restaurant(uuid),public.get_operator_plans() to authenticated;
commit;
