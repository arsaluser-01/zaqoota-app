-- Additive, read-only reporting. Requires PR38/39 and their traffic/media prerequisites.
begin;
create or replace function zaqoota_billing.operator_restaurant_rows() returns setof jsonb
language sql stable security definer set search_path='' as $$
 select to_jsonb(r)||jsonb_build_object('plan_name',p.name,'plan_version',p.version,
  'recorded_status',s.status,'status',e.value->>'status','paid_until',s.paid_until,'starts_at',s.starts_at,
  'dish_limit',e.value->'dish_limit','ar_limit',e.value->'ar_limit',
  'effective_menu',(e.value->>'menu')::boolean,'effective_ar',(e.value->>'ar')::boolean,
  'active_dishes',(select count(*) from public.menu_items i where i.restaurant_id=r.id and i.is_available and not i.is_archived),
  'active_ar',(select count(*) from public.menu_items i join public.models m on m.id=i.active_model_id and m.restaurant_id=i.restaurant_id and m.item_id=i.id and m.review_status='approved' where i.restaurant_id=r.id and i.is_available and not i.is_archived and i.ar_enabled))
 from (select id,name,public_code,is_published,created_at from public.restaurants) r
 left join zaqoota_billing.restaurant_subscriptions s on s.restaurant_id=r.id
 left join zaqoota_billing.plan_versions p on p.id=s.plan_version_id
 cross join lateral (select zaqoota_billing.entitlement(r.id) value)e;
$$;
revoke all on function zaqoota_billing.operator_restaurant_rows() from public,anon,authenticated,service_role;

create or replace function public.get_operator_restaurant_page(p_search text default '',p_offset integer default 0,
 p_publication text default 'all',p_status text default 'all',p_sort text default 'newest') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501';end if;
 if p_search is null or length(p_search)>100 or p_offset is null or p_offset<0 or p_offset>100000
 or p_publication is null or p_publication not in ('all','published','draft')
 or p_status is null or p_status not in ('all','unassigned','active','pending','upcoming','grace','expired','suspended')
 or p_sort is null or p_sort not in ('newest','name','renewal') then raise exception 'Invalid restaurant filter' using errcode='22023';end if;
 with filtered as materialized(select j from zaqoota_billing.operator_restaurant_rows() j
 where (p_search='' or position(lower(p_search) in lower(j->>'name'))>0 or position(lower(p_search) in lower(j->>'public_code'))>0)
 and (p_publication='all' or (j->>'is_published')::boolean=(p_publication='published'))
 and (p_status='all' or j->>'status'=p_status)),
 numbered as(select j,row_number() over(order by
 case when p_sort='name' then lower(j->>'name') end,
 case when p_sort='renewal' then (j->>'paid_until')::timestamptz end nulls last,
 case when p_sort='newest' then (j->>'created_at')::timestamptz end desc,j->>'id') n from filtered)
 select jsonb_build_object('restaurants',coalesce((select jsonb_agg(j order by n) from numbered where n>p_offset and n<=p_offset+25),'[]'::jsonb),'total',(select count(*) from filtered)) into result;
 return result;
end $$;

create or replace function public.get_operator_financial_totals(p_restaurant uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501';end if;
 if p_restaurant is not null and not exists(select 1 from public.restaurants where id=p_restaurant) then raise exception 'Restaurant not found' using errcode='P0002';end if;
 return jsonb_build_object(
 'outstanding_paisa',(select coalesce(sum(greatest(c.amount_paisa-coalesce((select sum(a.amount_paisa) from zaqoota_billing.payment_allocations a where a.charge_id=c.id),0),0)),0) from zaqoota_billing.charges c where c.status='posted' and (p_restaurant is null or c.restaurant_id=p_restaurant) and not exists(select 1 from zaqoota_billing.void_charges v where v.charge_id=c.id)),
 'verified_receipts_paisa',(select coalesce(sum(amount_paisa),0) from zaqoota_billing.manual_payments where status='posted' and (p_restaurant is null or restaurant_id=p_restaurant)),
 'unverified_receipts_paisa',(select coalesce(sum(amount_paisa),0) from zaqoota_billing.manual_payments where status='recorded' and (p_restaurant is null or restaurant_id=p_restaurant)),
 'unallocated_credit_paisa',(select coalesce(sum(greatest(p.amount_paisa-coalesce((select sum(a.amount_paisa) from zaqoota_billing.payment_allocations a where a.payment_id=p.id),0),0)),0) from zaqoota_billing.manual_payments p where p.status='posted' and (p_restaurant is null or p.restaurant_id=p_restaurant)),
 'currency','PKR');
end $$;

create or replace function public.get_operator_dashboard() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501';end if;
 with rows as materialized(select j from zaqoota_billing.operator_restaurant_rows() j)
 select jsonb_build_object('generated_at',now(),'counts',jsonb_build_object(
 'restaurants',(select count(*) from rows),'published',(select count(*) from rows where (j->>'is_published')::boolean),
 'draft',(select count(*) from rows where not (j->>'is_published')::boolean),
 'active',(select count(*) from rows where j->>'status'='active'),
 'grace',(select count(*) from rows where j->>'status'='grace'),
 'pending',(select count(*) from rows where j->>'status'='pending'),
 'upcoming',(select count(*) from rows where j->>'status'='upcoming'),
 'expired',(select count(*) from rows where j->>'status'='expired'),
 'suspended',(select count(*) from rows where j->>'status'='suspended'),
 'unassigned',(select count(*) from rows where j->>'status'='unassigned'),
 'active_dishes',(select coalesce(sum((j->>'active_dishes')::bigint),0) from rows),
 'active_ar',(select coalesce(sum((j->>'active_ar')::bigint),0) from rows),
 'over_capacity',(select count(*) from rows where (j->>'active_dishes')::bigint>(j->>'dish_limit')::int or (j->>'active_ar')::bigint>(j->>'ar_limit')::int)),
 'renewals',(select coalesce(jsonb_agg(j order by (j->>'paid_until')::timestamptz,j->>'id'),'[]'::jsonb) from(select j from rows where j->>'status' in ('active','grace') and (j->>'paid_until')::timestamptz between now() and now()+interval '7 days' order by (j->>'paid_until')::timestamptz,j->>'id' limit 10)x),
 'packages',(select coalesce(jsonb_agg(to_jsonb(p) order by p.name,p.version),'[]'::jsonb) from(select coalesce(j->>'plan_name','Unassigned') name,(j->>'plan_version')::int version,count(*) restaurants from rows group by 1,2)p),
 'financial',public.get_operator_financial_totals(),
 'recent_actions',(select coalesce(jsonb_agg(to_jsonb(a) order by a.id desc),'[]'::jsonb) from(select a.id,a.action,a.relation,a.reason,a.created_at,coalesce(a.after_record->>'restaurant_id',a.before_record->>'restaurant_id') restaurant_id from zaqoota_billing.operator_audit a order by a.id desc limit 10)a)) into result;
 return result;
end $$;
revoke all on function public.get_operator_restaurant_page(text,int,text,text,text),public.get_operator_financial_totals(uuid),public.get_operator_dashboard() from public,anon,service_role;
grant execute on function public.get_operator_restaurant_page(text,int,text,text,text),public.get_operator_financial_totals(uuid),public.get_operator_dashboard() to authenticated;
commit;

