begin;

-- Draft Analytics metadata only. Preserve v1/v2/v3 saves and receipts.
create or replace function public.get_operator_package_drafts() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501'; end if;
  return jsonb_build_object(
    'latest', (select coalesce(jsonb_agg(to_jsonb(p) order by p.code), '[]'::jsonb) from (
      select distinct on (code) id, code, version, name, monthly_price_paisa, setup_price_paisa,
        standard_model_price_paisa, dish_limit, ar_limit, published_at, features->'package_checklist' as package_checklist, features->'proposed_dish_photo_limit' as dish_photo_limit, features->'proposed_analytics_level' as analytics_level,
        case when jsonb_typeof(features->'analytics') = 'boolean' then features->'analytics' end as legacy_analytics_flag
      from zaqoota_billing.plan_versions where code ~ '^[a-z][a-z0-9_]{1,39}$' order by code, version desc
    ) p),
    'history', (select coalesce(jsonb_agg(to_jsonb(d) order by d.created_at desc, d.id), '[]'::jsonb) from (
      select p.id, p.code, p.version, p.name, p.monthly_price_paisa, p.setup_price_paisa,
        p.standard_model_price_paisa, p.dish_limit, p.ar_limit, p.published_at,
        p.features->'package_checklist' as package_checklist, p.features->'proposed_dish_photo_limit' as dish_photo_limit, p.features->'proposed_analytics_level' as analytics_level,
        case when jsonb_typeof(p.features->'analytics') = 'boolean' then p.features->'analytics' end as legacy_analytics_flag, r.created_at, r.payload->>'reason' as reason
      from zaqoota_billing.package_draft_requests r join zaqoota_billing.plan_versions p on p.id=r.draft_id
      order by r.created_at desc, p.id limit 100
    ) d)
  );
end;
$$;

create function public.create_operator_package_draft_v4(
  p_request uuid, p_base uuid, p_code text, p_name text, p_monthly bigint,
  p_setup bigint, p_model bigint, p_dishes integer, p_ar integer, p_reason text, p_checklist jsonb, p_photo_limit integer, p_analytics_level text
) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_code text := lower(btrim(p_code));
  v_name text := btrim(p_name);
  v_reason text := btrim(p_reason);
  v_actor uuid := auth.uid();
  v_payload jsonb;
  v_checklist jsonb;
  v_prior_reason text;
  v_existing zaqoota_billing.package_draft_requests%rowtype;
  v_base zaqoota_billing.plan_versions%rowtype;
  v_new zaqoota_billing.plan_versions%rowtype;
begin
  if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501'; end if;
  if p_request is null or v_code is null or v_code !~ '^[a-z][a-z0-9_]{1,39}$'
    or v_name is null or length(v_name) not between 2 and 80 or v_name ~ '[[:cntrl:]]'
    or v_reason is null or length(v_reason) not between 5 and 500 or v_reason ~ '[[:cntrl:]]'
    or p_monthly is null or p_monthly not between 0 and 1000000000
    or p_setup is null or p_setup not between 0 and 1000000000
    or p_model is null or p_model not between 0 and 1000000000
    or p_dishes is null or p_dishes not between 0 and 100000
    or p_ar is null or p_ar not between 0 and p_dishes
  then raise exception 'Invalid package draft fields' using errcode='22023'; end if;
  if p_photo_limit is not null and p_photo_limit not in (1,3) then
    raise exception 'Dish photo limit must be 1 or 3' using errcode='22023';
  end if;
  if p_analytics_level is not null and p_analytics_level not in ('none','limited','full') then
    raise exception 'Unknown Analytics proposal level' using errcode='22023';
  end if;
  if p_checklist is null or jsonb_typeof(p_checklist) <> 'array' then
    raise exception 'Package checklist must be an array' using errcode='22023';
  end if;
  if jsonb_array_length(p_checklist) > 11 or not (p_checklist <@ '["ordering","table_service","analytics","feedback","loyalty","whatsapp_ordering","menu_import","recommendations","service_monitor","offers","promotions"]'::jsonb)
  then raise exception 'Unknown package checklist feature' using errcode='22023'; end if;
  if p_analytics_level is not null and p_checklist ? 'analytics' then
    raise exception 'Use a level or keep the legacy Analytics selection' using errcode='22023';
  end if;
  select coalesce(jsonb_agg(k order by k collate "C"),'[]'::jsonb) into v_checklist
    from (select distinct value as k from jsonb_array_elements_text(p_checklist)) keys;
  if jsonb_array_length(v_checklist) <> jsonb_array_length(p_checklist) then
    raise exception 'Duplicate package checklist feature' using errcode='22023';
  end if;
  v_payload := jsonb_build_object('base', p_base, 'code', v_code, 'name', v_name, 'monthly', p_monthly,
    'setup', p_setup, 'model', p_model, 'dishes', p_dishes, 'ar', p_ar, 'reason', v_reason, 'package_checklist', v_checklist, 'dish_photo_limit', p_photo_limit, 'analytics_level', p_analytics_level);
  perform pg_advisory_xact_lock(hashtextextended('package_draft_request:' || p_request::text, 0));
  select * into v_existing from zaqoota_billing.package_draft_requests where request_id=p_request;
  if found then
    if v_existing.actor is distinct from v_actor or v_existing.payload is distinct from v_payload then
      raise exception 'Draft request does not match' using errcode='23514';
    end if;
    return (select jsonb_build_object('id', id, 'code', code, 'version', version, 'package_checklist', features->'package_checklist', 'dish_photo_limit', features->'proposed_dish_photo_limit', 'analytics_level', features->'proposed_analytics_level')
      from zaqoota_billing.plan_versions where id=v_existing.draft_id);
  end if;
  perform pg_advisory_xact_lock(hashtextextended('package_draft_code:' || v_code, 0));
  select * into v_base from zaqoota_billing.plan_versions where code=v_code order by version desc limit 1;
  if v_base.id is distinct from p_base then
    raise exception 'Package changed; load the latest version' using errcode='40001';
  end if;
  v_prior_reason := current_setting('zaqoota.audit_reason', true);
  perform set_config('zaqoota.audit_reason', v_reason, true);
  insert into zaqoota_billing.plan_versions
    (code, version, name, monthly_price_paisa, setup_price_paisa, standard_model_price_paisa,
     dish_limit, ar_limit, features, published_at)
    values(v_code, coalesce(v_base.version,0)+1, v_name, p_monthly, p_setup, p_model, p_dishes, p_ar,
      coalesce(v_base.features, '{"ordering":false}'::jsonb) || jsonb_build_object('package_checklist',v_checklist,'proposed_dish_photo_limit',p_photo_limit,'proposed_analytics_level',p_analytics_level), null)
    returning * into v_new;
  perform set_config('zaqoota.audit_reason', coalesce(v_prior_reason,''), true);
  insert into zaqoota_billing.package_draft_requests(request_id, actor, draft_id, payload)
    values(p_request, v_actor, v_new.id, v_payload);
  return jsonb_build_object('id', v_new.id, 'code', v_new.code, 'version', v_new.version, 'package_checklist', v_new.features->'package_checklist', 'dish_photo_limit', v_new.features->'proposed_dish_photo_limit', 'analytics_level', v_new.features->'proposed_analytics_level');
end;
$$;

revoke all on function public.create_operator_package_draft_v4(uuid,uuid,text,text,bigint,bigint,bigint,integer,integer,text,jsonb,integer,text) from public, anon, service_role;
grant execute on function public.create_operator_package_draft_v4(uuid,uuid,text,text,bigint,bigint,bigint,integer,integer,text,jsonb,integer,text) to authenticated;
commit;
