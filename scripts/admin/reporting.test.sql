-- Synthetic local database or isolated staging only. All fixture changes roll back.
begin;
do $$declare uid uuid;begin
 select id into uid from auth.users order by created_at limit 1;
 if uid is null then raise exception 'Synthetic Auth fixture required';end if;
 insert into public.platform_admins(user_id) values(uid) on conflict do nothing;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated','aal','aal2')::text,true);
end$$;
insert into public.restaurants(slug,name,public_code)
select 'report-fixture-'||gen_random_uuid(),'Reporting fixture '||lpad(n::text,2,'0'),'rp'||substr(md5(gen_random_uuid()::text),1,6) from generate_series(1,30)n;
set local role authenticated;
do $$declare d jsonb;a jsonb;b jsonb;expected bigint;begin
 d:=public.get_operator_dashboard();
 select count(*) into expected from public.restaurants;
 if (d->'counts'->>'restaurants')::bigint<>expected then raise exception 'Dashboard count mismatch';end if;
 a:=public.get_operator_restaurant_page('Reporting fixture',0,'draft','unassigned','name');
 b:=public.get_operator_restaurant_page('Reporting fixture',25,'draft','unassigned','name');
 if jsonb_array_length(a->'restaurants')<>25 or jsonb_array_length(b->'restaurants')<>5 or (a->>'total')::int<>30 then raise exception 'Pagination/filter mismatch';end if;
 if a->'restaurants'->0->>'name'<>'Reporting fixture 01' or b->'restaurants'->0->>'name'<>'Reporting fixture 26' then raise exception 'Stable sort mismatch';end if;
 a:=public.get_operator_restaurant_page('Reporting fixture',0,'published','all','newest');
 if (a->>'total')::int<>0 then raise exception 'Publication filter mismatch';end if;
 a:=public.get_operator_financial_totals();
 if a->>'currency'<>'PKR' then raise exception 'Financial report unavailable';end if;
end$$;
reset role;
do $$declare a jsonb;begin
 a:=public.get_operator_financial_totals();
 if (a->>'unverified_receipts_paisa')::bigint<>(select coalesce(sum(amount_paisa),0) from zaqoota_billing.manual_payments where status='recorded') then raise exception 'Unverified receipt mismatch';end if;
 if (a->>'verified_receipts_paisa')::bigint<>(select coalesce(sum(amount_paisa),0) from zaqoota_billing.manual_payments where status='posted') then raise exception 'Verified receipt mismatch';end if;
 if has_function_privilege('anon','public.get_operator_dashboard()','execute') or has_function_privilege('service_role','public.get_operator_dashboard()','execute') or has_function_privilege('authenticated','zaqoota_billing.operator_restaurant_rows()','execute') then raise exception 'Unexpected report grant';end if;
end$$;
set local role authenticated;
do $$begin
 begin perform public.get_operator_restaurant_page('',-1);raise exception 'Negative page accepted';exception when invalid_parameter_value then null;end;
 begin perform public.get_operator_restaurant_page('',0,'all','all','name;drop table restaurants');raise exception 'Invalid sort accepted';exception when invalid_parameter_value then null;end;
 begin perform public.get_operator_restaurant_page(null);raise exception 'Null search accepted';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',auth.uid(),'role','authenticated','aal','aal1')::text,true);
 begin perform public.get_operator_dashboard();raise exception 'AAL1 report accepted';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"sub":"ffffffff-ffff-4fff-8fff-ffffffffffff","role":"authenticated","aal":"aal2"}',true);
 begin perform public.get_operator_dashboard();raise exception 'Nonoperator report accepted';exception when insufficient_privilege then null;end;
 begin perform public.get_operator_financial_totals();raise exception 'Nonoperator finance accepted';exception when insufficient_privilege then null;end;
end$$;
rollback;
