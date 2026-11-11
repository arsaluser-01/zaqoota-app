-- Disposable PostgreSQL database only. Minimal schema reproduces relevant RLS contracts.
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
create table public.members (restaurant_id uuid, user_id uuid);
create table public.admins (user_id uuid);
create function public.is_member(rid uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.members where restaurant_id=rid and user_id=auth.uid()) $$;
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.admins where user_id=auth.uid()) $$;
create table public.menu_items (id uuid primary key, restaurant_id uuid, name text);
create table public.menu_events (restaurant_id uuid, item_id uuid, event_type text, created_at timestamptz);
alter table public.menu_events enable row level security;
alter table public.menu_items enable row level security;
create policy events_read on public.menu_events for select to authenticated using (is_member(restaurant_id) or is_admin());
create policy items_read on public.menu_items for select to authenticated using (is_member(restaurant_id));
grant select on public.menu_events, public.menu_items to authenticated;
insert into public.members values ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001');
insert into public.admins values ('10000000-0000-0000-0000-000000000003');
insert into public.menu_items values ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','Dish A'), ('20000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002','Private other restaurant dish');
insert into public.menu_events select '00000000-0000-0000-0000-000000000001',null,'menu_open',now() from generate_series(1,1201);
insert into public.menu_events values
('00000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','item_view',now()),
('00000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002','item_view',now()),
('00000000-0000-0000-0000-000000000001',null,'item_view',now()),
('00000000-0000-0000-0000-000000000001',null,'ar_start',now()-interval '10 days'),
('00000000-0000-0000-0000-000000000001',null,'ar_failed',now()-interval '40 days'),
('00000000-0000-0000-0000-000000000001',null,'menu_open',now()+interval '1 day'),
('00000000-0000-0000-0000-000000000002',null,'menu_open',now());

