begin;
create table zaqoota_billing.preview_demo_access (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  dish_limit integer not null check (dish_limit between 0 and 200),
  ar_limit integer not null check (ar_limit between 0 and 50),
  reason text not null check (length(btrim(reason)) between 1 and 500),
  created_by text not null default current_user,
  created_at timestamptz not null default now(),
  check (expires_at > starts_at)
);
alter table zaqoota_billing.preview_demo_access enable row level security;
revoke all on zaqoota_billing.preview_demo_access from public, anon, authenticated, service_role;

create or replace function zaqoota_billing.entitlement(rid uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  s zaqoota_billing.restaurant_subscriptions;
  p zaqoota_billing.plan_versions;
  demo zaqoota_billing.preview_demo_access;
  live boolean;
  menu_ok boolean;
  ar_ok boolean;
  state text;
begin
  select * into demo from zaqoota_billing.preview_demo_access
    where restaurant_id = rid and starts_at <= now() and expires_at > now();
  if found then
    return jsonb_build_object('menu', true, 'ar', demo.ar_limit > 0, 'status', 'demo',
      'dish_limit', demo.dish_limit, 'ar_limit', demo.ar_limit);
  end if;
  select * into s from zaqoota_billing.restaurant_subscriptions where restaurant_id = rid;
  if not found then
    return jsonb_build_object('menu', exists(select 1 from zaqoota_billing.legacy_access where restaurant_id = rid),
      'ar', exists(select 1 from zaqoota_billing.legacy_access where restaurant_id = rid), 'status', 'unassigned');
  end if;
  select * into p from zaqoota_billing.plan_versions where id = s.plan_version_id;
  live := coalesce(s.starts_at <= now() and coalesce(s.grace_until, s.paid_until) > now() and s.paid_until > s.starts_at, false);
  menu_ok := live and not (s.status = 'suspended' and s.suspension_scope = 'full');
  ar_ok := menu_ok and s.status <> 'suspended' and coalesce(s.custom_ar_limit, p.ar_limit) > 0;
  state := case when s.status = 'suspended' then 'suspended' when s.starts_at > now() then 'upcoming'
    when s.paid_until <= s.starts_at then 'pending' when coalesce(s.grace_until, s.paid_until) <= now() then 'expired'
    when s.paid_until <= now() then 'grace' else 'active' end;
  return jsonb_build_object('menu', menu_ok, 'ar', ar_ok, 'status', state,
    'dish_limit', coalesce(s.custom_dish_limit, p.dish_limit), 'ar_limit', coalesce(s.custom_ar_limit, p.ar_limit));
end;
$$;

create or replace function zaqoota_billing.enforce_capacity(rid uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  s zaqoota_billing.restaurant_subscriptions;
  p zaqoota_billing.plan_versions;
  demo zaqoota_billing.preview_demo_access;
  dishes bigint;
  ar bigint;
begin
  select count(*), count(*) filter (where i.ar_enabled and exists (
    select 1 from public.models m where m.id = i.active_model_id and m.item_id = i.id
      and m.restaurant_id = i.restaurant_id and m.review_status = 'approved'))
    into dishes, ar from public.menu_items i
    where i.restaurant_id = rid and i.is_available and not i.is_archived;
  select * into demo from zaqoota_billing.preview_demo_access
    where restaurant_id = rid and starts_at <= now() and expires_at > now();
  if found then
    if dishes > demo.dish_limit or ar > demo.ar_limit then
      raise exception 'Demo access capacity reached; deactivate excess dishes or AR explicitly' using errcode = '23514';
    end if;
    return;
  end if;
  select * into s from zaqoota_billing.restaurant_subscriptions where restaurant_id = rid;
  if not found then
    if not exists (select 1 from zaqoota_billing.legacy_access where restaurant_id = rid) and dishes > 0 then
      raise exception 'Assign a package before activating dishes' using errcode = '23514';
    end if;
    return;
  end if;
  select * into p from zaqoota_billing.plan_versions where id = s.plan_version_id;
  if dishes > coalesce(s.custom_dish_limit, p.dish_limit) or ar > coalesce(s.custom_ar_limit, p.ar_limit) then
    raise exception 'Package capacity reached; deactivate excess dishes or AR explicitly' using errcode = '23514';
  end if;
end;
$$;
commit;