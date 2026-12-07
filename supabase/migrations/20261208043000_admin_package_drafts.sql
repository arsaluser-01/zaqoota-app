begin;

-- An unpublished version is never returned by the existing assignment catalog.
-- The command receipt also marks versions created by this append-only editor.
create table zaqoota_billing.package_draft_requests (
  request_id uuid primary key,
  actor uuid not null,
  draft_id uuid not null unique references zaqoota_billing.plan_versions(id),
  payload jsonb not null,
  created_at timestamptz not null default now()
);
alter table zaqoota_billing.package_draft_requests enable row level security;
revoke all on zaqoota_billing.package_draft_requests from public, anon, authenticated, service_role;

create function zaqoota_billing.protect_package_draft() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_table_name='package_draft_requests' then
    raise exception 'Package draft receipts are append-only' using errcode='23514';
  end if;
  if exists (select 1 from zaqoota_billing.package_draft_requests where draft_id=old.id) then
    raise exception 'Create a new package draft version instead' using errcode='23514';
  end if;
  return case when tg_op='DELETE' then old else new end;
end;
$$;
revoke all on function zaqoota_billing.protect_package_draft() from public, anon, authenticated, service_role;
create trigger protect_package_draft before update or delete on zaqoota_billing.plan_versions
for each row execute function zaqoota_billing.protect_package_draft();
create trigger package_draft_receipts_immutable before update or delete on zaqoota_billing.package_draft_requests
for each row execute function zaqoota_billing.protect_package_draft();

create function public.get_operator_package_drafts() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'Operator MFA required' using errcode='42501'; end if;
  return jsonb_build_object(
    'latest', (select coalesce(jsonb_agg(to_jsonb(p) order by p.code), '[]'::jsonb) from (
      select distinct on (code) id, code, version, name, monthly_price_paisa, setup_price_paisa,
        standard_model_price_paisa, dish_limit, ar_limit, published_at
      from zaqoota_billing.plan_versions where code ~ '^[a-z][a-z0-9_]{1,39}$' order by code, version desc
    ) p),
    'history', (select coalesce(jsonb_agg(to_jsonb(d) order by d.created_at desc, d.id), '[]'::jsonb) from (
      select p.id, p.code, p.version, p.name, p.monthly_price_paisa, p.setup_price_paisa,
        p.standard_model_price_paisa, p.dish_limit, p.ar_limit, p.published_at,
        r.created_at, r.payload->>'reason' as reason
      from zaqoota_billing.package_draft_requests r join zaqoota_billing.plan_versions p on p.id=r.draft_id
      order by r.created_at desc, p.id limit 100
    ) d)
  );
end;
$$;

create function public.create_operator_package_draft(
  p_request uuid, p_base uuid, p_code text, p_name text, p_monthly bigint,
  p_setup bigint, p_model bigint, p_dishes integer, p_ar integer, p_reason text
) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_code text := lower(btrim(p_code));
  v_name text := btrim(p_name);
  v_reason text := btrim(p_reason);
  v_actor uuid := auth.uid();
  v_payload jsonb;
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
  v_payload := jsonb_build_object('base', p_base, 'code', v_code, 'name', v_name, 'monthly', p_monthly,
    'setup', p_setup, 'model', p_model, 'dishes', p_dishes, 'ar', p_ar, 'reason', v_reason);
  perform pg_advisory_xact_lock(hashtextextended('package_draft_request:' || p_request::text, 0));
  select * into v_existing from zaqoota_billing.package_draft_requests where request_id=p_request;
  if found then
    if v_existing.actor is distinct from v_actor or v_existing.payload is distinct from v_payload then
      raise exception 'Draft request does not match' using errcode='23514';
    end if;
    return (select jsonb_build_object('id', id, 'code', code, 'version', version)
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
      coalesce(v_base.features, '{"ordering":false}'::jsonb), null)
    returning * into v_new;
  perform set_config('zaqoota.audit_reason', coalesce(v_prior_reason,''), true);
  insert into zaqoota_billing.package_draft_requests(request_id, actor, draft_id, payload)
    values(p_request, v_actor, v_new.id, v_payload);
  return jsonb_build_object('id', v_new.id, 'code', v_new.code, 'version', v_new.version);
end;
$$;

revoke all on function public.get_operator_package_drafts(), public.create_operator_package_draft(uuid,uuid,text,text,bigint,bigint,bigint,integer,integer,text) from public, anon, service_role;
grant execute on function public.get_operator_package_drafts(), public.create_operator_package_draft(uuid,uuid,text,text,bigint,bigint,bigint,integer,integer,text) to authenticated;
commit;
