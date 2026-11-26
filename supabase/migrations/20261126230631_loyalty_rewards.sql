create schema zaqoota_loyalty;
revoke all on schema zaqoota_loyalty from public, anon, authenticated;

create table zaqoota_loyalty.programs (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  enabled boolean not null default false,
  name text not null default 'Loyalty rewards' check (char_length(name) between 1 and 80),
  target integer not null default 5 check (target between 1 and 50),
  reward text not null default 'Free dessert' check (char_length(reward) between 1 and 200),
  minimum_minor integer not null default 0 check (minimum_minor between 0 and 100000000),
  terms text not null default '' check (char_length(terms) <= 1000),
  revision bigint not null default 1
);

create table zaqoota_loyalty.members (
  restaurant_id uuid not null references zaqoota_loyalty.programs on delete cascade,
  id uuid not null default gen_random_uuid(),
  credential_hash bytea not null,
  balance integer not null default 0 check (balance >= 0),
  code_hash bytea,
  code_action text check (code_action in ('award','redeem')),
  code_expires_at timestamptz,
  code_revision bigint,
  last_redemption_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (restaurant_id, id),
  unique (restaurant_id, credential_hash),
  unique (restaurant_id, code_hash)
);
create index loyalty_members_recent on zaqoota_loyalty.members (restaurant_id, joined_at desc, id desc);

create table zaqoota_loyalty.ledger (
  restaurant_id uuid not null,
  id uuid not null default gen_random_uuid(),
  member_id uuid not null,
  actor_id uuid not null,
  kind text not null check (kind in ('award','redeem','adjust')),
  delta integer not null check (delta <> 0),
  balance_after integer not null check (balance_after >= 0),
  purchase_reference text,
  purchase_minor integer,
  reward text,
  adjustment_reason text,
  created_at timestamptz not null default clock_timestamp(),
  primary key (restaurant_id, id),
  foreign key (restaurant_id, member_id) references zaqoota_loyalty.members on delete cascade,
  unique (restaurant_id, purchase_reference)
);
create index loyalty_ledger_recent on zaqoota_loyalty.ledger (restaurant_id, created_at desc, id desc);

alter table zaqoota_loyalty.programs enable row level security;
alter table zaqoota_loyalty.members enable row level security;
alter table zaqoota_loyalty.ledger enable row level security;
revoke all on all tables in schema zaqoota_loyalty from public, anon, authenticated;

create function zaqoota_loyalty.is_owner(rid uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.restaurant_members
    where restaurant_id = rid and user_id = (select auth.uid()) and role::text = 'owner');
$$;

-- Staff PR #50 is optional. Its permission helper is resolved only when installed.
create function zaqoota_loyalty.can_operate(rid uuid)
returns boolean language plpgsql stable set search_path = '' as $$
declare permitted boolean;
begin
  if auth.uid() is null then return false; end if;
  if zaqoota_loyalty.is_owner(rid) then return true; end if;
  if to_regprocedure('zaqoota_service.can_work(uuid)') is null then return false; end if;
  execute 'select zaqoota_service.can_work($1)' into permitted using rid;
  return coalesce(permitted, false);
end;
$$;

create function zaqoota_loyalty.program_json(p zaqoota_loyalty.programs)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('enabled', p.enabled, 'name', p.name, 'target', p.target,
    'reward', p.reward, 'minimum_minor', p.minimum_minor, 'terms', p.terms);
$$;

-- A card credential is a browser-generated random v4 UUID. Only its hash is stored.
create function public.loyalty_card(p_code text, p_credential uuid, p_join boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  program zaqoota_loyalty.programs;
  member zaqoota_loyalty.members;
  credential bytea;
  currency text;
  restaurant_name text;
begin
  select r.id, r.name, r.currency into rid, restaurant_name, currency
    from public.restaurants r where r.public_code = p_code and r.is_published;
  select * into program from zaqoota_loyalty.programs where restaurant_id = rid and enabled for share;
  if not found then return null; end if;

  if p_credential is not null then
    if substring(p_credential::text from 15 for 1) <> '4'
      or substring(p_credential::text from 20 for 1) not in ('8','9','a','b') then
      raise exception 'Invalid card credential' using errcode = '22023';
    end if;
    credential := sha256(uuid_send(p_credential));
    select * into member from zaqoota_loyalty.members where restaurant_id = rid and credential_hash = credential;
    if not found and p_join is true then
      perform pg_advisory_xact_lock(hashtextextended('loyalty-enroll:' || rid::text, 0));
      select * into member from zaqoota_loyalty.members where restaurant_id = rid and credential_hash = credential;
      if not found then
        if exists (select 1 from zaqoota_loyalty.members where restaurant_id = rid
          and joined_at > clock_timestamp() - interval '1 minute' offset 59 limit 1) then
          raise exception 'Enrollment limit reached' using errcode = '22023';
        end if;
        insert into zaqoota_loyalty.members (restaurant_id, credential_hash, joined_at)
        values (rid, credential, clock_timestamp()) returning * into member;
      end if;
    end if;
  end if;

  return zaqoota_loyalty.program_json(program) || jsonb_build_object(
    'restaurant_name', restaurant_name, 'currency', currency, 'member', case when member.id is not null then jsonb_build_object(
      'balance', member.balance, 'last_redemption_at', member.last_redemption_at) else null end);
end;
$$;

create function public.loyalty_present(p_code text, p_credential uuid, p_action text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  program zaqoota_loyalty.programs;
  code uuid := gen_random_uuid();
  expires timestamptz := clock_timestamp() + interval '5 minutes';
begin
  if p_action is null or p_action not in ('award','redeem') then
    raise exception 'Invalid card action' using errcode = '22023';
  end if;
  select p.* into program from zaqoota_loyalty.programs p join public.restaurants r on r.id = p.restaurant_id
    where r.public_code = p_code and r.is_published and p.enabled for share of p;
  if not found then return null; end if;
  update zaqoota_loyalty.members
    set code_hash = sha256(uuid_send(code)), code_action = p_action, code_expires_at = expires,
      code_revision = program.revision
    where restaurant_id = program.restaurant_id and credential_hash = sha256(uuid_send(p_credential))
      and (p_action = 'award' or balance >= program.target);
  if not found then return null; end if;
  return jsonb_build_object('code', code, 'expires_at', expires);
end;
$$;

create function public.loyalty_operator_restaurant(p_code text)
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.restaurants where public_code = p_code and zaqoota_loyalty.can_operate(id);
$$;

create function public.loyalty_operate(
  p_restaurant uuid, p_code uuid, p_action text, p_purchase_reference text, p_purchase_minor integer
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  program zaqoota_loyalty.programs;
  member zaqoota_loyalty.members;
  ref text := nullif(lower(btrim(p_purchase_reference)), '');
  delta integer;
  transaction_id uuid;
begin
  if not zaqoota_loyalty.can_operate(p_restaurant) then
    raise exception 'Loyalty staff access required' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('check','award','redeem') then
    raise exception 'Invalid loyalty action' using errcode = '22023';
  end if;

  select p.* into program from zaqoota_loyalty.programs p join public.restaurants r on r.id = p.restaurant_id
    where p.restaurant_id = p_restaurant and r.is_published and p.enabled for share of p;
  if not found then return jsonb_build_object('status','disabled'); end if;
  select * into member from zaqoota_loyalty.members where restaurant_id = p_restaurant
    and code_hash = sha256(uuid_send(p_code)) for update;
  if not found or member.code_expires_at <= clock_timestamp() or member.code_revision <> program.revision
    or (p_action <> 'check' and member.code_action <> p_action) then
    return jsonb_build_object('status','invalid_code');
  end if;

  if p_action = 'check' then
    return jsonb_build_object('status','valid', 'action',member.code_action,'balance',member.balance,
      'minimum_minor',program.minimum_minor,'target',program.target,'reward',program.reward);
  elsif p_action = 'award' then
    if ref is null or char_length(ref) > 80 or (p_purchase_minor is not null and p_purchase_minor < 0)
      or (program.minimum_minor > 0 and coalesce(p_purchase_minor, -1) < program.minimum_minor) then
      return jsonb_build_object('status','invalid_purchase');
    end if;
    delta := 1;
  else
    if member.balance < program.target then return jsonb_build_object('status','insufficient'); end if;
    delta := -program.target;
    ref := null;
  end if;

  insert into zaqoota_loyalty.ledger (restaurant_id, member_id, actor_id, kind, delta, balance_after,
    purchase_reference, purchase_minor, reward)
  values (p_restaurant, member.id, auth.uid(), p_action, delta, member.balance + delta, ref,
    case when p_action = 'award' then p_purchase_minor end, case when p_action = 'redeem' then program.reward end)
  on conflict (restaurant_id, purchase_reference) do nothing returning id into transaction_id;
  if not found then return jsonb_build_object('status','duplicate_purchase'); end if;

  update zaqoota_loyalty.members set balance = balance + delta, code_hash = null, code_action = null,
    code_expires_at = null, code_revision = null,
    last_redemption_at = case when p_action = 'redeem' then clock_timestamp() else last_redemption_at end
    where restaurant_id = p_restaurant and id = member.id;
  return jsonb_build_object('status','confirmed','balance',member.balance + delta,'transaction_id',transaction_id,
    'reward',case when p_action = 'redeem' then program.reward end);
end;
$$;

create function public.loyalty_save_program(
  p_restaurant uuid, p_enabled boolean, p_name text, p_target integer, p_reward text, p_minimum_minor integer, p_terms text
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not zaqoota_loyalty.is_owner(p_restaurant) then raise exception 'Loyalty owner access required' using errcode = '42501'; end if;
  insert into zaqoota_loyalty.programs (restaurant_id, enabled, name, target, reward, minimum_minor, terms)
  values (p_restaurant, p_enabled, btrim(p_name), p_target, btrim(p_reward), p_minimum_minor, btrim(p_terms))
  on conflict (restaurant_id) do update set enabled = excluded.enabled, name = excluded.name, target = excluded.target,
    reward = excluded.reward, minimum_minor = excluded.minimum_minor, terms = excluded.terms,
    revision = zaqoota_loyalty.programs.revision + 1;
end;
$$;

create function public.loyalty_adjust(p_restaurant uuid, p_member uuid, p_request uuid, p_delta integer, p_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare current_balance integer; previous zaqoota_loyalty.ledger;
begin
  if not zaqoota_loyalty.is_owner(p_restaurant) then raise exception 'Loyalty owner access required' using errcode = '42501'; end if;
  if p_request is null or p_delta is null or p_delta = 0 or p_delta not between -50 and 50
    or p_reason is null or char_length(btrim(p_reason)) not between 1 and 300 then
    raise exception 'Invalid loyalty adjustment' using errcode = '22023';
  end if;
  select balance into current_balance from zaqoota_loyalty.members
    where restaurant_id = p_restaurant and id = p_member for update;
  if not found then raise exception 'Card not found' using errcode = '22023'; end if;
  select * into previous from zaqoota_loyalty.ledger where restaurant_id = p_restaurant and id = p_request;
  if found then
    if previous.kind = 'adjust' and previous.member_id = p_member and previous.delta = p_delta
      and previous.adjustment_reason = btrim(p_reason) and previous.actor_id = auth.uid() then return previous.balance_after; end if;
    raise exception 'Adjustment reference already used' using errcode = '22023';
  end if;
  if current_balance + p_delta < 0 then raise exception 'Adjustment would produce a negative balance' using errcode = '22023'; end if;
  insert into zaqoota_loyalty.ledger (restaurant_id,id,member_id,actor_id,kind,delta,balance_after,adjustment_reason)
  values (p_restaurant,p_request,p_member,auth.uid(),'adjust',p_delta,current_balance + p_delta,btrim(p_reason));
  update zaqoota_loyalty.members set balance = current_balance + p_delta where restaurant_id = p_restaurant and id = p_member;
  return current_balance + p_delta;
end;
$$;

create function public.loyalty_owner_report(p_restaurant uuid, p_page integer, p_members boolean)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  program zaqoota_loyalty.programs;
  entries jsonb;
  totals jsonb;
begin
  if not zaqoota_loyalty.is_owner(p_restaurant) then raise exception 'Loyalty owner access required' using errcode = '42501'; end if;
  if p_page is null or p_page not between 0 and 1000000 or p_members is null then
    raise exception 'Invalid loyalty page' using errcode = '22023';
  end if;
  select * into program from zaqoota_loyalty.programs where restaurant_id = p_restaurant;
  if not found then
    program.enabled := false; program.name := 'Loyalty rewards'; program.target := 5;
    program.reward := 'Free dessert'; program.minimum_minor := 0; program.terms := '';
  end if;
  if p_members then
    select jsonb_agg(to_jsonb(m) order by joined_at desc,id desc) into entries from (
      select id,balance,joined_at from zaqoota_loyalty.members where restaurant_id = p_restaurant
      order by joined_at desc,id desc offset p_page * 20 limit 21
    ) m;
  else
    select jsonb_agg(to_jsonb(l) order by created_at desc,id desc) into entries from (
      select id,member_id,actor_id,kind,delta,balance_after,purchase_reference,purchase_minor,reward,adjustment_reason,created_at
      from zaqoota_loyalty.ledger where restaurant_id = p_restaurant order by created_at desc,id desc offset p_page * 20 limit 21
    ) l;
  end if;
  select jsonb_build_object('issued',count(*) filter(where kind = 'award'),
    'redeemed',count(*) filter(where kind = 'redeem'),
    'members',(select count(*) from zaqoota_loyalty.members where restaurant_id = p_restaurant))
    into totals from zaqoota_loyalty.ledger where restaurant_id = p_restaurant;
  return jsonb_build_object('program',zaqoota_loyalty.program_json(program),'entries',coalesce(entries,'[]'::jsonb),'totals',totals);
end;
$$;

revoke all on all functions in schema zaqoota_loyalty from public, anon, authenticated;
revoke all on function public.loyalty_card(text,uuid,boolean), public.loyalty_present(text,uuid,text),
  public.loyalty_operator_restaurant(text),public.loyalty_operate(uuid,uuid,text,text,integer),
  public.loyalty_save_program(uuid,boolean,text,integer,text,integer,text),public.loyalty_adjust(uuid,uuid,uuid,integer,text),
  public.loyalty_owner_report(uuid,integer,boolean) from public, anon, authenticated;
grant execute on function public.loyalty_card(text,uuid,boolean),public.loyalty_present(text,uuid,text) to anon, authenticated;
grant execute on function public.loyalty_operator_restaurant(text),public.loyalty_operate(uuid,uuid,text,text,integer),
  public.loyalty_save_program(uuid,boolean,text,integer,text,integer,text),public.loyalty_adjust(uuid,uuid,uuid,integer,text),
  public.loyalty_owner_report(uuid,integer,boolean) to authenticated;
