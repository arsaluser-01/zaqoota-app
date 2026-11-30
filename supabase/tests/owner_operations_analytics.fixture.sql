create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table public.restaurant_members(restaurant_id uuid, user_id uuid, role text);
create table public.admin_users(user_id uuid);
create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.admin_users a where a.user_id = (select auth.uid()))
$$;
create schema zaqoota_orders;
create table zaqoota_orders.order_batches(id uuid, restaurant_id uuid, status text, created_at timestamptz);
create table zaqoota_orders.order_lines(batch_id uuid, restaurant_id uuid, item_name text, quantity integer);
create table public.table_service_requests(restaurant_id uuid, kind text, status text, created_at timestamptz, accepted_at timestamptz);
create schema zaqoota_feedback;
create table zaqoota_feedback.responses(restaurant_id uuid, overall integer, created_at timestamptz);
create schema zaqoota_loyalty;
create table zaqoota_loyalty.ledger(restaurant_id uuid, kind text, delta integer, created_at timestamptz);

insert into public.restaurant_members values
 ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','owner'),
 ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003','manager'),
 ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000004','waiter'),
 ('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','owner'),
 ('00000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000005','owner');
insert into public.admin_users values ('10000000-0000-0000-0000-000000000009');
insert into zaqoota_orders.order_batches values
 ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','submitted',now()),
 ('20000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','confirmed',now()),
 ('20000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','served',now()),
 ('20000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001','cancelled',now()),
 ('20000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000002','served',now()),
 ('20000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000001','served',now()-interval '14 days'),
 ('20000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000001','served',now()-interval '35 days');
insert into zaqoota_orders.order_lines values
 ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','Chicken Karahi',1),
 ('20000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Chicken Karahi',2),
 ('20000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','Mint Lemonade',1),
 ('20000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001','Cancelled Dish',9),
 ('20000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000002','Foreign Dish',20),
 ('20000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000001','Thirty Day Dish',4),
 ('20000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000001','Old Dish',40);
insert into public.table_service_requests values
 ('00000000-0000-0000-0000-000000000001','waiter','completed',now()-interval '10 minutes',now()-interval '8 minutes'),
 ('00000000-0000-0000-0000-000000000001','water','accepted',now()-interval '6 minutes',now()-interval '3 minutes'),
 ('00000000-0000-0000-0000-000000000001','bill','pending',now(),null),
 ('00000000-0000-0000-0000-000000000001','assistance','completed',now()-interval '20 days',now()-interval '19 days'),
 ('00000000-0000-0000-0000-000000000002','waiter','completed',now(),now());
insert into zaqoota_feedback.responses values
 ('00000000-0000-0000-0000-000000000001',2,now()), ('00000000-0000-0000-0000-000000000001',5,now()),
 ('00000000-0000-0000-0000-000000000002',1,now());
insert into zaqoota_loyalty.ledger values
 ('00000000-0000-0000-0000-000000000001','award',2,now()), ('00000000-0000-0000-0000-000000000001','redeem',-3,now()),
 ('00000000-0000-0000-0000-000000000002','award',200,now());
