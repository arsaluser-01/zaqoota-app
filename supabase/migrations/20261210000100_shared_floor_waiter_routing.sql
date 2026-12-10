begin;
set local lock_timeout='4s';

-- private-claim
-- Dormant Shared floor foundation: no public grants, no tenant opts in automatically.
create schema zaqoota_shared_floor;
revoke all on schema zaqoota_shared_floor from public,anon,authenticated,service_role;
create table zaqoota_shared_floor.policies(
 restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
 mode text not null check(mode in ('fixed','shared')),
 changed_by uuid not null, changed_at timestamptz not null default clock_timestamp()
);
create table zaqoota_shared_floor.claims(
 restaurant_id uuid not null,
 table_key text not null,
 waiter_id uuid not null,
 claimed_at timestamptz not null default clock_timestamp(),
 primary key(restaurant_id,table_key),
 foreign key(restaurant_id,table_key) references zaqoota_service.active_tables(restaurant_id,table_key) on delete cascade,
 foreign key(restaurant_id,waiter_id) references zaqoota_service.staff(restaurant_id,user_id) on delete cascade
);
create index shared_claims_waiter on zaqoota_shared_floor.claims(restaurant_id,waiter_id);
alter table zaqoota_shared_floor.policies enable row level security;
alter table zaqoota_shared_floor.claims enable row level security;
revoke all on all tables in schema zaqoota_shared_floor from public,anon,authenticated,service_role;

create function zaqoota_shared_floor.handling_waiter(p_restaurant uuid,p_table text)
returns uuid language sql stable set search_path='' as $routing$
 select case
   when p.mode is distinct from 'shared' then f.user_id
   else coalesce(case when cs.role='waiter' and cs.availability='available' then c.waiter_id end,
                 case when fs.role='waiter' and fs.availability='available' then f.user_id end)
 end
 from zaqoota_service.active_tables t
 left join zaqoota_shared_floor.policies p on p.restaurant_id=t.restaurant_id
 left join zaqoota_service.staff_table_assignments f on (f.restaurant_id,f.table_key)=(t.restaurant_id,t.table_key)
 left join zaqoota_service.staff fs on (fs.restaurant_id,fs.user_id)=(f.restaurant_id,f.user_id)
 left join zaqoota_shared_floor.claims c on (c.restaurant_id,c.table_key)=(t.restaurant_id,t.table_key)
 left join zaqoota_service.staff cs on (cs.restaurant_id,cs.user_id)=(c.restaurant_id,c.waiter_id)
 where t.restaurant_id=p_restaurant and t.table_key=p_table
$routing$;
revoke all on function zaqoota_shared_floor.handling_waiter(uuid,text) from public,anon,authenticated,service_role;

-- Preview intentionally excludes order contents, prices, and staff/guest identifiers.
create function zaqoota_shared_floor.waiting_tables(p_restaurant uuid)
returns jsonb language plpgsql stable set search_path='' as $waiting$
declare caller uuid:=auth.uid();
begin
 if caller is null then raise exception 'Signed-in waiter required' using errcode='42501'; end if;
 if not exists(select 1 from zaqoota_shared_floor.policies p where p.restaurant_id=p_restaurant and p.mode='shared')
   or not exists(select 1 from zaqoota_service.staff s where s.restaurant_id=p_restaurant
     and s.user_id=caller and s.role='waiter' and s.availability='available') then
   return '[]'::jsonb;
 end if;
 return coalesce((
   select jsonb_agg(jsonb_build_object('table',t.table_key,'waiting_orders',o.count,
      'waiting_requests',r.count,'since',least(o.since,r.since)) order by least(o.since,r.since),t.table_key)
   from zaqoota_service.active_tables t
   cross join lateral(
     select count(*) as count,min(b.created_at) as since
     from zaqoota_orders.dining_sessions s
     join zaqoota_orders.order_batches b on (b.session_id,b.restaurant_id)=(s.id,s.restaurant_id)
     where s.restaurant_id=t.restaurant_id and s.table_key=t.table_key and s.status='open' and b.status<>'cancelled'
   ) o
   cross join lateral(
     select count(*) as count,min(q.created_at) as since from public.table_service_requests q
     where q.restaurant_id=t.restaurant_id and q.table_key=t.table_key and q.status in ('pending','accepted')
       and q.created_at>statement_timestamp()-interval '4 hours'
   ) r
   where t.restaurant_id=p_restaurant and o.count+r.count>0
     and zaqoota_shared_floor.handling_waiter(p_restaurant,t.table_key) is null
 ),'[]'::jsonb);
end;
$waiting$;
revoke all on function zaqoota_shared_floor.waiting_tables(uuid) from public,anon,authenticated,service_role;

create function zaqoota_shared_floor.claim_table(p_restaurant uuid,p_table text)
returns jsonb language plpgsql set search_path='' as $claim$
declare caller uuid:=auth.uid();
  current_waiter uuid;
  mode text;
  table_label text:=btrim(p_table);
begin
  if caller is null then raise exception 'Signed-in waiter required' using errcode='42501'; end if;
  if table_label is null or length(table_label) not between 1 and 64 then
    return jsonb_build_object('status','unavailable');
  end if;
  -- Keep policy, table and roster stable while resolving a claim.
  select p.mode into mode from zaqoota_shared_floor.policies p
    where p.restaurant_id=p_restaurant for share;
  if mode is distinct from 'shared' then return jsonb_build_object('status','unavailable'); end if;
  perform 1 from zaqoota_service.active_tables t
    where t.restaurant_id=p_restaurant and t.table_key=table_label for update;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  perform 1 from zaqoota_service.staff s
    where s.restaurant_id=p_restaurant and s.user_id=caller and s.role='waiter' and s.availability='available' for share;
  if not found then return jsonb_build_object('status','not_available'); end if;
  -- Do not interrupt current valid coverage. A fixed assignment is the fallback when nobody has claimed.
  current_waiter:=zaqoota_shared_floor.handling_waiter(p_restaurant,table_label);
  if current_waiter=caller then return jsonb_build_object('status','claimed','replayed',true); end if;
  if current_waiter is not null then return jsonb_build_object('status','already_covered'); end if;
  if not (exists(select 1 from zaqoota_orders.dining_sessions s
        where s.restaurant_id=p_restaurant and s.table_key=table_label and s.status='open'
        and exists(select 1 from zaqoota_orders.order_batches b
          where b.restaurant_id=s.restaurant_id and b.session_id=s.id and b.status<>'cancelled'))
      or exists(select 1 from public.table_service_requests r
        where r.restaurant_id=p_restaurant and r.table_key=table_label and r.status in ('pending','accepted')
        and r.created_at>clock_timestamp()-interval '4 hours')) then
    return jsonb_build_object('status','no_work');
  end if;
  insert into zaqoota_shared_floor.claims(restaurant_id,table_key,waiter_id) values(p_restaurant,table_label,caller)
    on conflict(restaurant_id,table_key) do update set waiter_id=excluded.waiter_id,claimed_at=excluded.claimed_at;
  return jsonb_build_object('status','claimed','replayed',false);
end;
$claim$;
revoke all on function zaqoota_shared_floor.claim_table(uuid,text) from public,anon,authenticated,service_role;
-- A break or shift end removes only the temporary shared claim.
create function zaqoota_shared_floor.drop_unavailable_claims()
returns trigger language plpgsql set search_path='' as $availability$
begin
 if new.availability is distinct from 'available' or new.role is distinct from 'waiter' then
   delete from zaqoota_shared_floor.claims
   where restaurant_id=new.restaurant_id and waiter_id=new.user_id;
 end if;
 return new;
end;
$availability$;
revoke all on function zaqoota_shared_floor.drop_unavailable_claims() from public,anon,authenticated,service_role;
create trigger clear_shared_claim_when_unavailable after update of availability,role on zaqoota_service.staff
 for each row execute function zaqoota_shared_floor.drop_unavailable_claims();

-- order-routing
-- Orders-only integration slice; service/bill/loyalty and activation require follow-up.
create view zaqoota_shared_floor.effective_assignments with (security_invoker=true) as
with shared as (select restaurant_id from zaqoota_shared_floor.policies where mode='shared')
select f.restaurant_id,f.table_key,f.user_id from zaqoota_service.staff_table_assignments f
where not exists(select 1 from shared s where s.restaurant_id=f.restaurant_id)
union all
select t.restaurant_id,t.table_key,w.user_id
from shared s join zaqoota_service.active_tables t using(restaurant_id)
cross join lateral (select zaqoota_shared_floor.handling_waiter(t.restaurant_id,t.table_key) user_id) w
where w.user_id is not null;
revoke all on zaqoota_shared_floor.effective_assignments from public,anon,authenticated,service_role;

do $install$
declare
 entry record; target regprocedure; original text; revised text; before_meta record; after_meta record;
 old_relation constant text:='zaqoota_service.staff_table_assignments';
begin
 for entry in select * from (values
    ('public.get_staff_order_catalog(uuid)', '6f9cffd588bdcf484249c00af6041651b1eb2299517527c843fd1ae2ac3fb670', 1),
    ('public.get_staff_order_queue(uuid)', '928acb0854818e31cc50e220f446d7425ed7e6807f48c894e4fedbe39681848c', 2),
    ('public.submit_staff_table_order(uuid,text,uuid,uuid,jsonb)', '3f448f0694d349bf91406d095f2556c22a7bd0601e577119811fb92566b2717f', 1),
    ('public.transition_table_order(uuid,uuid,text,text)', 'ad2cce5376bba0af08f4e5ad6b9566f5dd0660ebbd57a20dad8325f0c4c120b1', 1),
    ('public.service_restaurants()', '39e82ce1aaaae3ed7e4f401d24daae7041c672984193d49cdc92ab1c84dd0f32', 1)
 ) as checks(signature,digest,expected_references) loop
   target:=pg_catalog.to_regprocedure(entry.signature);
   if target is null then raise exception 'Shared floor dependency missing: %',entry.signature; end if;
   original:=pg_catalog.pg_get_functiondef(target);
   if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(original,'UTF8')),'hex') is distinct from entry.digest
      or (length(original)-length(replace(original,old_relation,''))) <> length(old_relation)*entry.expected_references
   then raise exception 'Shared floor source changed: %',entry.signature; end if;
   select oid,proowner,proacl,prosecdef,provolatile,proconfig into before_meta
   from pg_catalog.pg_proc where oid=target;
   revised:=replace(original,old_relation,'zaqoota_shared_floor.effective_assignments');
   execute revised;
   select oid,proowner,proacl,prosecdef,provolatile,proconfig into after_meta
   from pg_catalog.pg_proc where oid=target;
   if pg_catalog.pg_get_functiondef(target) is distinct from revised or before_meta is distinct from after_meta
   then raise exception 'Shared floor dependency metadata changed: %',entry.signature; end if;
 end loop;
end;
$install$;

create function public.foodlantern_shared_floor(p_restaurant uuid,p_claim_table text default null)
returns jsonb language plpgsql security definer set search_path='' as $api$
declare caller uuid:=auth.uid();
begin
 if caller is null then raise exception 'Signed-in waiter required' using errcode='42501'; end if;
 if not exists(select 1 from zaqoota_shared_floor.policies p where p.restaurant_id=p_restaurant and p.mode='shared')
   or not exists(select 1 from zaqoota_service.staff s where s.restaurant_id=p_restaurant
     and s.user_id=caller and s.role='waiter' and s.availability='available') then
   return jsonb_build_object('status','unavailable','waiting','[]'::jsonb);
 end if;
 if p_claim_table is not null then return zaqoota_shared_floor.claim_table(p_restaurant,p_claim_table); end if;
 return jsonb_build_object('status','ready','waiting',zaqoota_shared_floor.waiting_tables(p_restaurant));
end;
$api$;
revoke all on function public.foodlantern_shared_floor(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_shared_floor(uuid,text) to authenticated;

-- service-routing
-- Service integration, still a disposable candidate; no policy changes.
do $services$
declare e record; f regprocedure; source text; replacement text; before_meta record; after_meta record;
 old_relation constant text := 'zaqoota_service.staff_table_assignments';
begin
 for e in select * from (values
    ('public.service_dispatch_request(uuid,uuid,uuid)','462036419a17f3271f13cbe8c9d6f902ab5e27ecf5506fc435bc16034f1813e2',1),
    ('public.service_escalate_request(uuid,uuid)','fcbc019c3672f0dc19a631f9421d16952ef0f8c0fc1c6db586a081d671c6d736',1),
    ('public.service_queue(uuid)','3355696ab99ca1e382da027eed25386228e2988380c77b953ac85dd989dc01f4',1),
    ('public.service_transition(uuid,uuid,boolean)','264784f43181188c7cfc7159666fa0c7d8012e560c181666450dbaa2896f6058',1)
 ) as checks(signature,digest,count_of_refs) loop
   f:=pg_catalog.to_regprocedure(e.signature);
   if f is null then raise exception 'Shared floor service dependency missing: %',e.signature; end if;
   source:=pg_catalog.pg_get_functiondef(f);
   if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(source,'UTF8')),'hex') is distinct from e.digest
     or (length(source)-length(replace(source,old_relation,''))) <> length(old_relation)*e.count_of_refs
   then raise exception 'Shared floor service source changed: %',e.signature; end if;
   select oid,proowner,proacl,prosecdef,provolatile,proconfig into before_meta from pg_catalog.pg_proc where oid=f;
   replacement:=replace(source,old_relation,'zaqoota_shared_floor.effective_assignments');
   execute replacement;
   select oid,proowner,proacl,prosecdef,provolatile,proconfig into after_meta from pg_catalog.pg_proc where oid=f;
   if pg_catalog.pg_get_functiondef(f) is distinct from replacement or before_meta is distinct from after_meta
   then raise exception 'Shared floor service metadata changed: %',e.signature; end if;
 end loop;
end;
$services$;

-- Take only unaccepted service requests. Already-accepted tasks remain auditable
-- and require explicit manager handover when coverage becomes unavailable.
create function zaqoota_shared_floor.route_pending_after_claim()
returns trigger language plpgsql set search_path='' as $pending$
begin
 update public.table_service_requests q
 set assigned_to=new.waiter_id,dispatched_by=new.waiter_id,dispatched_at=clock_timestamp()
 where q.restaurant_id=new.restaurant_id and q.table_key=new.table_key
   and q.status='pending' and q.created_at>statement_timestamp()-interval '4 hours'
   and (q.assigned_to is null or not exists(
     select 1 from zaqoota_service.staff s where s.restaurant_id=q.restaurant_id and s.user_id=q.assigned_to
     and s.role='waiter' and s.availability='available'
   ));
 return new;
end;
$pending$;
revoke all on function zaqoota_shared_floor.route_pending_after_claim() from public,anon,authenticated,service_role;
create trigger shared_route_waiting_requests after insert or update of waiter_id on zaqoota_shared_floor.claims
 for each row execute function zaqoota_shared_floor.route_pending_after_claim();

create function zaqoota_shared_floor.flag_handoff_when_unavailable()
returns trigger language plpgsql set search_path='' as $handoff$
begin
 if old.availability='available' and new.availability in ('break','off_shift')
 and exists(select 1 from zaqoota_shared_floor.policies p where p.restaurant_id=new.restaurant_id and p.mode='shared') then
   update public.table_service_requests q set escalated_at=coalesce(escalated_at,clock_timestamp())
   where q.restaurant_id=new.restaurant_id and q.created_at>statement_timestamp()-interval '4 hours'
     and q.status='accepted' and coalesce(q.assigned_to,q.accepted_by)=new.user_id;
 end if;
 return new;
end;
$handoff$;
revoke all on function zaqoota_shared_floor.flag_handoff_when_unavailable() from public,anon,authenticated,service_role;
create trigger flag_shared_floor_handoff after update of availability on zaqoota_service.staff
 for each row execute function zaqoota_shared_floor.flag_handoff_when_unavailable();

-- billing-routing
-- Preserve the waiter from the paid visit without exposing it to the next table claimant.
alter table zaqoota_shared_floor.claims add column session_id uuid;
alter table zaqoota_shared_floor.claims add foreign key(session_id,restaurant_id)
 references zaqoota_orders.dining_sessions(id,restaurant_id) on delete cascade;
create index shared_claims_visit on zaqoota_shared_floor.claims(session_id,restaurant_id);
create table zaqoota_shared_floor.closed_coverage(
 session_id uuid primary key,
 restaurant_id uuid not null,
 waiter_id uuid not null,
 foreign key(session_id,restaurant_id) references zaqoota_orders.dining_sessions(id,restaurant_id) on delete cascade
);
alter table zaqoota_shared_floor.closed_coverage enable row level security;
revoke all on zaqoota_shared_floor.closed_coverage from public,anon,authenticated,service_role;

create function zaqoota_shared_floor.bind_claim_to_visit()
returns trigger language plpgsql set search_path='' as $bind$
begin
 select s.id into new.session_id from zaqoota_orders.dining_sessions s
  where s.restaurant_id=new.restaurant_id and s.table_key=new.table_key and s.status='open';
 return new;
end;
$bind$;
revoke all on function zaqoota_shared_floor.bind_claim_to_visit() from public,anon,authenticated,service_role;
create trigger shared_claim_visit_binding before insert or update of waiter_id on zaqoota_shared_floor.claims
 for each row execute function zaqoota_shared_floor.bind_claim_to_visit();

create function zaqoota_shared_floor.visit_lifecycle()
returns trigger language plpgsql set search_path='' as $lifecycle$
declare waiter uuid; temporary_waiter uuid;
begin
 if not exists(select 1 from zaqoota_shared_floor.policies p where p.restaurant_id=new.restaurant_id and p.mode='shared')
   then return new; end if;
 if tg_op='INSERT' then
   delete from zaqoota_shared_floor.claims c where c.restaurant_id=new.restaurant_id and c.table_key=new.table_key
     and c.session_id is not null and c.session_id<>new.id;
   update zaqoota_shared_floor.claims c set session_id=new.id where c.restaurant_id=new.restaurant_id and c.table_key=new.table_key
     and c.session_id is null;
 elsif old.status='open' and new.status='closed' then
   waiter:=zaqoota_shared_floor.handling_waiter(new.restaurant_id,new.table_key);
   if waiter is not null then
     insert into zaqoota_shared_floor.closed_coverage(session_id,restaurant_id,waiter_id)
       values(new.id,new.restaurant_id,waiter) on conflict(session_id) do nothing;
   end if;
   delete from zaqoota_shared_floor.claims c
     where c.session_id=new.id and c.restaurant_id=new.restaurant_id returning c.waiter_id into temporary_waiter;
   if temporary_waiter is not null then
     update public.table_service_requests q
       set assigned_to=null,dispatched_at=null,dispatched_by=null
     where q.restaurant_id=new.restaurant_id and q.table_key=new.table_key and q.status='pending'
       and q.assigned_to=temporary_waiter and q.created_at>statement_timestamp()-interval '4 hours';
     update public.table_service_requests q set escalated_at=coalesce(escalated_at,clock_timestamp())
     where q.restaurant_id=new.restaurant_id and q.table_key=new.table_key and q.status='accepted'
       and coalesce(q.assigned_to,q.accepted_by)=temporary_waiter and q.created_at>statement_timestamp()-interval '4 hours';
   end if;
 end if;
 return new;
end;
$lifecycle$;
revoke all on function zaqoota_shared_floor.visit_lifecycle() from public,anon,authenticated,service_role;
create trigger shared_floor_visit_lifecycle after insert or update of status on zaqoota_orders.dining_sessions
 for each row execute function zaqoota_shared_floor.visit_lifecycle();

create view zaqoota_shared_floor.visit_assignments with (security_invoker=true) as
select s.id as session_id,s.restaurant_id,s.table_key,w.user_id
from zaqoota_orders.dining_sessions s
left join zaqoota_shared_floor.policies p on p.restaurant_id=s.restaurant_id
left join zaqoota_shared_floor.effective_assignments a on (a.restaurant_id,a.table_key)=(s.restaurant_id,s.table_key)
left join zaqoota_shared_floor.closed_coverage c on (c.session_id,c.restaurant_id)=(s.id,s.restaurant_id)
left join zaqoota_service.staff staff on (staff.restaurant_id,staff.user_id)=(c.restaurant_id,c.waiter_id)
cross join lateral (select case when s.status='closed' and (p.mode='shared' or c.session_id is not null)
 then case when staff.role='waiter' and staff.availability='available' then c.waiter_id end else a.user_id end as user_id) w
where w.user_id is not null;
revoke all on zaqoota_shared_floor.visit_assignments from public,anon,authenticated,service_role;

do $billing$
declare e record; f regprocedure; source text; replacement text; before_meta record; after_meta record;
 old_relation constant text := 'zaqoota_service.staff_table_assignments a';
 new_relation constant text := '(select * from zaqoota_shared_floor.visit_assignments where session_id=p_session) a';
begin
 for e in select * from (values
    ('zaqoota_visit_billing.confirm_and_close(uuid,uuid,jsonb)', '8892b495ab57c92ae487c200f5a9896c395dd54f667aadc898133ffacbd02142'),
    ('zaqoota_visit_billing.award_visit(uuid,uuid,uuid,boolean)', '185a8b3d6ca4637c1192c478e156f81ed5d8da6742defebd8713699855df8b57'),
    ('public.foodlantern_staff_bill(uuid,uuid,text,jsonb)', '98f100867f83aa1ca15c47b8108f23b305ee05af3c48ec440b7d642012c44db5')
 ) as checks(signature,digest) loop
  f:=pg_catalog.to_regprocedure(e.signature);
  if f is null then raise exception 'Shared floor billing dependency missing: %',e.signature; end if;
  source:=pg_catalog.pg_get_functiondef(f);
  if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(source,'UTF8')),'hex') is distinct from e.digest
    or (length(source)-length(replace(source,old_relation,'')))<>length(old_relation)
    then raise exception 'Shared floor billing source changed: %',e.signature; end if;
  select oid,proowner,proacl,prosecdef,provolatile,proconfig into before_meta from pg_catalog.pg_proc where oid=f;
  replacement:=replace(source,old_relation,new_relation);
  execute replacement;
  select oid,proowner,proacl,prosecdef,provolatile,proconfig into after_meta from pg_catalog.pg_proc where oid=f;
  if pg_catalog.pg_get_functiondef(f) is distinct from replacement or before_meta is distinct from after_meta
    then raise exception 'Shared floor billing metadata changed: %',e.signature; end if;
 end loop;
end;
$billing$;
do $queue$
declare f regprocedure:='public.get_staff_order_queue(uuid)'::regprocedure; source text; replacement text;
 old_relation constant text := 'zaqoota_shared_floor.effective_assignments a';
 new_relation constant text := '(select * from zaqoota_shared_floor.visit_assignments assigned where assigned.session_id=s.id) a';
begin
 source:=pg_catalog.pg_get_functiondef(f);
 if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
  replace(source,'zaqoota_shared_floor.effective_assignments','zaqoota_service.staff_table_assignments'),'UTF8')),'hex')
  is distinct from '928acb0854818e31cc50e220f446d7425ed7e6807f48c894e4fedbe39681848c'
  or (length(source)-length(replace(source,old_relation,'')))<>2*length(old_relation)
 then raise exception 'Shared floor visit queue baseline changed'; end if;
 replacement:=replace(source,old_relation,new_relation);
 execute replacement;
 if pg_catalog.pg_get_functiondef(f) is distinct from replacement then raise exception 'Unable to verify Shared floor visit queue rewrite'; end if;
end;
$queue$;

-- manager-routing
-- Shared floor is off for every existing restaurant until a manager opts in.
create function public.foodlantern_floor_mode(p_restaurant uuid,p_mode text default null)
returns jsonb language plpgsql security definer set search_path='' as $mode$
declare actor uuid:=auth.uid(); current_mode text;
begin
 if actor is null or not zaqoota_service.can_manage(p_restaurant)
 then raise exception 'Manager access required' using errcode='42501'; end if;
 if p_mode is null then
   select p.mode into current_mode from zaqoota_shared_floor.policies p where p.restaurant_id=p_restaurant;
   return jsonb_build_object('status','ready','mode',coalesce(current_mode,'fixed'));
 end if;
 if p_mode not in ('fixed','shared') then raise exception 'Choose Fixed tables or Shared floor' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('foodlantern_floor_mode:'||p_restaurant::text,0));
 select p.mode into current_mode from zaqoota_shared_floor.policies p where p.restaurant_id=p_restaurant for update;
 current_mode:=coalesce(current_mode,'fixed');
 if p_mode=current_mode then return jsonb_build_object('status','saved','mode',current_mode,'unchanged',true); end if;
 if p_mode='fixed' and exists(
   select 1 from zaqoota_shared_floor.claims c where c.restaurant_id=p_restaurant
    and (exists(select 1 from zaqoota_orders.dining_sessions s where s.restaurant_id=c.restaurant_id and s.table_key=c.table_key and s.status='open')
      or exists(select 1 from public.table_service_requests q where q.restaurant_id=c.restaurant_id and q.table_key=c.table_key
         and q.status in ('pending','accepted') and q.created_at>clock_timestamp()-interval '4 hours'))
 ) then return jsonb_build_object('status','active_coverage','mode','shared'); end if;
 insert into zaqoota_shared_floor.policies(restaurant_id,mode,changed_by) values(p_restaurant,p_mode,actor)
 on conflict(restaurant_id) do update set mode=excluded.mode,changed_by=excluded.changed_by,changed_at=clock_timestamp();
 if p_mode='fixed' then delete from zaqoota_shared_floor.claims where restaurant_id=p_restaurant; end if;
 return jsonb_build_object('status','saved','mode',p_mode,'unchanged',false);
end;
$mode$;
revoke all on function public.foodlantern_floor_mode(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_floor_mode(uuid,text) to authenticated;

-- Serve manager dispatch UI with live coverage but keep fixed assignment lists intact.
create function public.foodlantern_manager_floor_roster(p_restaurant uuid)
returns jsonb language plpgsql security definer set search_path='' as $roster$
declare result jsonb; roster jsonb;
begin
 if not zaqoota_service.can_manage(p_restaurant) then raise exception 'Manager access required' using errcode='42501'; end if;
 result:=public.service_manager_settings(p_restaurant);
 select coalesce(jsonb_agg(member.value||jsonb_build_object('coverage_tables',coalesce((
   select jsonb_agg(a.table_key order by a.table_key) from zaqoota_shared_floor.effective_assignments a
   where a.restaurant_id=p_restaurant and a.user_id=(member.value->>'id')::uuid),'[]'::jsonb))
   order by member.ordinality),'[]'::jsonb) into roster
 from jsonb_array_elements(result->'staff') with ordinality member(value,ordinality);
 return jsonb_set(result,'{staff}',roster,false);
end;
$roster$;
revoke all on function public.foodlantern_manager_floor_roster(uuid) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_manager_floor_roster(uuid) to authenticated;

-- Serialize fixed assignments and claims on the same table row in Shared floor only.
create function zaqoota_shared_floor.lock_fixed_assignment_table()
returns trigger language plpgsql set search_path='' as $tablelock$
declare rid uuid:=coalesce(new.restaurant_id,old.restaurant_id);
 label text:=coalesce(new.table_key,old.table_key);
begin
 if exists(select 1 from zaqoota_shared_floor.policies p where p.restaurant_id=rid and p.mode='shared') then
   perform 1 from zaqoota_service.active_tables t where t.restaurant_id=rid and t.table_key=label for update;
 end if;
 return coalesce(new,old);
end;
$tablelock$;
revoke all on function zaqoota_shared_floor.lock_fixed_assignment_table() from public,anon,authenticated,service_role;
create trigger lock_shared_table_for_fixed_assignment before insert or update of user_id or delete
 on zaqoota_service.staff_table_assignments for each row execute function zaqoota_shared_floor.lock_fixed_assignment_table();

-- A deliberate management assignment overrides only temporary coverage.
create function zaqoota_shared_floor.fixed_assignment_override()
returns trigger language plpgsql set search_path='' as $override$
declare rid uuid:=coalesce(new.restaurant_id,old.restaurant_id);
 label text:=coalesce(new.table_key,old.table_key);
begin
 if tg_op='UPDATE' and old.user_id is not distinct from new.user_id then return new; end if;
 if not exists(select 1 from zaqoota_shared_floor.policies p where p.restaurant_id=rid and p.mode='shared')
 then return coalesce(new,old); end if;
 delete from zaqoota_shared_floor.claims c where c.restaurant_id=rid and c.table_key=label;
 return coalesce(new,old);
end;
$override$;
revoke all on function zaqoota_shared_floor.fixed_assignment_override() from public,anon,authenticated,service_role;
create trigger manager_fixed_assignment_overrides_cover after insert or update of user_id on zaqoota_service.staff_table_assignments
 for each row execute function zaqoota_shared_floor.fixed_assignment_override();

-- waiting-work
-- Classify real work before making an uncovered table claimable.
create function zaqoota_shared_floor.waiting_work(p_restaurant uuid,p_table text)
returns table(new_orders bigint,confirmed_orders bigint,service_requests bigint,manager_handoffs bigint,bill_requests bigint,since timestamptz)
language sql stable set search_path='' as $facts$
 with orders as (
  select count(*) filter(where b.status='submitted') as new_orders,
         count(*) filter(where b.status='confirmed') as confirmed_orders,
         min(b.created_at) as since
  from zaqoota_orders.dining_sessions s
  join zaqoota_orders.order_batches b on (b.session_id,b.restaurant_id)=(s.id,s.restaurant_id)
  where s.restaurant_id=p_restaurant and s.table_key=p_table and s.status='open'
    and b.status in ('submitted','confirmed')
 ), service as (
  select count(*) filter(where q.status='pending') as service_requests,
         count(*) filter(where q.status='accepted') as manager_handoffs,
         min(q.created_at) as since
  from public.table_service_requests q
  where q.restaurant_id=p_restaurant and q.table_key=p_table and q.status in ('pending','accepted')
    and q.created_at>statement_timestamp()-interval '4 hours'
 ), bills as (
  select count(*) as bill_requests,min(coalesce(b.requested_at,b.issued_at)) as since
  from zaqoota_orders.dining_sessions s join zaqoota_visit_billing.bill_requests b
    on (b.session_id,b.restaurant_id)=(s.id,s.restaurant_id)
  where s.restaurant_id=p_restaurant and s.table_key=p_table and s.status='open'
 )
 select o.new_orders,o.confirmed_orders,q.service_requests,q.manager_handoffs,b.bill_requests,
   least(o.since,q.since,b.since)
 from orders o cross join service q cross join bills b
$facts$;
revoke all on function zaqoota_shared_floor.waiting_work(uuid,text) from public,anon,authenticated,service_role;

create or replace function zaqoota_shared_floor.waiting_tables(p_restaurant uuid)
returns jsonb language plpgsql stable set search_path='' as $waiting$
declare caller uuid:=auth.uid();
begin
 if caller is null then raise exception 'Signed-in waiter required' using errcode='42501'; end if;
 if not exists(select 1 from zaqoota_shared_floor.policies p where p.restaurant_id=p_restaurant and p.mode='shared')
   or not exists(select 1 from zaqoota_service.staff s where s.restaurant_id=p_restaurant
       and s.user_id=caller and s.role='waiter' and s.availability='available') then
   return '[]'::jsonb;
 end if;
 return coalesce((
  select jsonb_agg(jsonb_build_object('table',t.table_key,
    'waiting_orders',w.new_orders+w.confirmed_orders,'new_orders',w.new_orders,'confirmed_orders',w.confirmed_orders,
    'waiting_requests',w.service_requests,'handover_requests',w.manager_handoffs,'bill_requests',w.bill_requests,'since',w.since)
    order by (w.new_orders>0) desc,w.since,t.table_key)
  from zaqoota_service.active_tables t
  cross join lateral zaqoota_shared_floor.waiting_work(t.restaurant_id,t.table_key) w
  where t.restaurant_id=p_restaurant and w.since is not null
    and zaqoota_shared_floor.handling_waiter(p_restaurant,t.table_key) is null
 ),'[]'::jsonb);
end;
$waiting$;

create or replace function zaqoota_shared_floor.claim_table(p_restaurant uuid,p_table text)
returns jsonb language plpgsql set search_path='' as $claim$
declare caller uuid:=auth.uid();
  current_waiter uuid;
  mode text;
  table_label text:=btrim(p_table);
begin
  if caller is null then raise exception 'Signed-in waiter required' using errcode='42501'; end if;
  if table_label is null or length(table_label) not between 1 and 64 then
    return jsonb_build_object('status','unavailable');
  end if;
  -- Keep policy, table and roster stable while resolving a claim.
  select p.mode into mode from zaqoota_shared_floor.policies p
    where p.restaurant_id=p_restaurant for share;
  if mode is distinct from 'shared' then return jsonb_build_object('status','unavailable'); end if;
  perform 1 from zaqoota_service.active_tables t
    where t.restaurant_id=p_restaurant and t.table_key=table_label for update;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  perform 1 from zaqoota_service.staff s
    where s.restaurant_id=p_restaurant and s.user_id=caller and s.role='waiter' and s.availability='available' for share;
  if not found then return jsonb_build_object('status','not_available'); end if;
  -- Do not interrupt current valid coverage. A fixed assignment is the fallback when nobody has claimed.
  current_waiter:=zaqoota_shared_floor.handling_waiter(p_restaurant,table_label);
  if current_waiter=caller then return jsonb_build_object('status','claimed','replayed',true); end if;
  if current_waiter is not null then return jsonb_build_object('status','already_covered'); end if;
  if not exists (select 1 from zaqoota_shared_floor.waiting_work(p_restaurant,table_label) w where w.since is not null) then
    return jsonb_build_object('status','no_work');
  end if;
  insert into zaqoota_shared_floor.claims(restaurant_id,table_key,waiter_id) values(p_restaurant,table_label,caller)
    on conflict(restaurant_id,table_key) do update set waiter_id=excluded.waiter_id,claimed_at=excluded.claimed_at;
  return jsonb_build_object('status','claimed','replayed',false);
end;
$claim$;

commit;
