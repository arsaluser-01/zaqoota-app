-- Read-only Stage 1 probes. Run in a privileged SQL session, never in the browser.
-- Role/claim simulation tests database RLS; it does not test Auth token issuance.
-- No persistent data or schema changes. Each transaction ends with ROLLBACK.
-- Owner probe requires an existing membership fixture; confirm it selects the intended account.
-- anonymous
begin read only;
set local role anon;
select jsonb_build_object('role',current_user,'restaurants',(select count(*) from public.restaurants),'memberships',(select count(*) from public.restaurant_members),'categories',(select count(*) from public.categories),'items',(select count(*) from public.menu_items),'photos',(select count(*) from public.item_photos),'models',(select count(*) from public.models),'events',(select count(*) from public.menu_events),'public_menu_available',public.get_public_menu('6182f307') is not null,'unknown_menu_hidden',public.get_public_menu('stage1-does-not-exist') is null) as checks;
rollback;

-- owner
begin read only;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select user_id from public.restaurant_members order by restaurant_id limit 1),'role','authenticated')::text,true);
set local role authenticated;
select jsonb_build_object('role',current_user,'memberships',(select count(*) from public.restaurant_members),'restaurants',(select count(*) from public.restaurants),'items',(select count(*) from public.menu_items),'foreign_items',(select count(*) from public.menu_items i where not exists(select 1 from public.restaurant_members m where m.restaurant_id=i.restaurant_id and m.user_id=auth.uid())),'foreign_photos',(select count(*) from public.item_photos i where not exists(select 1 from public.restaurant_members m where m.restaurant_id=i.restaurant_id and m.user_id=auth.uid())),'foreign_models',(select count(*) from public.models i where not exists(select 1 from public.restaurant_members m where m.restaurant_id=i.restaurant_id and m.user_id=auth.uid())),'foreign_promotions',(select count(*) from public.promotions i where not exists(select 1 from public.restaurant_members m where m.restaurant_id=i.restaurant_id and m.user_id=auth.uid())),'visible_storage_objects',(select count(*) from storage.objects),'foreign_storage_objects',(select count(*) from storage.objects o where not exists(select 1 from public.restaurant_members m where m.restaurant_id::text=split_part(o.name,'/',1) and m.user_id=auth.uid()))) as checks;
rollback;

-- nonmember
begin read only;
select set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-4000-8000-000000000000','role','authenticated')::text,true);
set local role authenticated;
select jsonb_build_object('role',current_user,'memberships',(select count(*) from public.restaurant_members),'restaurants',(select count(*) from public.restaurants),'items',(select count(*) from public.menu_items),'photos',(select count(*) from public.item_photos),'models',(select count(*) from public.models),'promotions',(select count(*) from public.promotions),'events',(select count(*) from public.menu_events),'storage_objects',(select count(*) from storage.objects)) as checks;
rollback;
