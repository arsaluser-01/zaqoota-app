create or replace function public.reconcile_dish_photos(
 p_restaurant_id uuid,
 p_item_id uuid,
 p_new_poster_path text,
 p_promoted_gallery_id uuid default null,
 p_demoted_storage_path text default null,
 p_gallery_orders jsonb default '[]'::jsonb
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
 v_user uuid := (select auth.uid());
 v_old_poster text;
 v_new_gallery_id uuid;
 v_current_gallery_id uuid;
 v_expected int;
 v_provided int;
 v_row record;
 v_count int;
begin
 if v_user is null or not exists (
   select 1 from public.restaurant_members rm
   where rm.restaurant_id=p_restaurant_id and rm.user_id=v_user and rm.role in ('owner','admin')
 ) then raise exception 'Not authorized to manage dish photos' using errcode='42501'; end if;
 if p_gallery_orders is null or jsonb_typeof(p_gallery_orders)<>'array' or jsonb_array_length(p_gallery_orders)>100 then
   raise exception 'Invalid gallery ordering';
 end if;
 if p_new_poster_path is null or left(p_new_poster_path,length(p_restaurant_id::text||'/'||p_item_id::text||'/')) <> p_restaurant_id::text||'/'||p_item_id::text||'/' or p_new_poster_path ~ '(\.\.|//)' then
   raise exception 'Invalid cover path';
 end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='posters' and o.name=p_new_poster_path) then
   raise exception 'Cover file missing from posters';
 end if;
 if p_demoted_storage_path is not null then
   if left(p_demoted_storage_path,length(p_restaurant_id::text||'/'||p_item_id::text||'/')) <> p_restaurant_id::text||'/'||p_item_id::text||'/' or p_demoted_storage_path ~ '(\.\.|//)' then
     raise exception 'Invalid demoted gallery path';
   end if;
   if not exists(select 1 from storage.objects o where o.bucket_id='item-photos' and o.name=p_demoted_storage_path) then
     raise exception 'Demoted cover file missing';
   end if;
 end if;
 select poster_path into v_old_poster from public.menu_items
 where id=p_item_id and restaurant_id=p_restaurant_id for update;
 if not found then raise exception 'Dish not found'; end if;
 -- A retry after a successful commit must not duplicate the demoted cover.
 if v_old_poster=p_new_poster_path then
   select id into v_new_gallery_id from public.item_photos
   where item_id=p_item_id and restaurant_id=p_restaurant_id and storage_path=p_demoted_storage_path
   order by created_at limit 1;
   return jsonb_build_object('success',true,'already_applied',true,'new_poster_path',p_new_poster_path,'new_gallery_id',v_new_gallery_id);
 end if;
 if p_promoted_gallery_id is not null then
   if not exists(select 1 from public.item_photos p where p.id=p_promoted_gallery_id and p.item_id=p_item_id and p.restaurant_id=p_restaurant_id) then
     raise exception 'Promoted gallery record not found';
   end if;
   if p_demoted_storage_path is null and v_old_poster is not null then
     raise exception 'Previous cover must be preserved';
   end if;
   delete from public.item_photos where id=p_promoted_gallery_id and item_id=p_item_id and restaurant_id=p_restaurant_id;
 end if;
 if p_demoted_storage_path is not null then
   select id into v_new_gallery_id from public.item_photos
   where item_id=p_item_id and restaurant_id=p_restaurant_id and storage_path=p_demoted_storage_path limit 1;
   if v_new_gallery_id is null then
     insert into public.item_photos(restaurant_id,item_id,storage_path,sort_order)
     values(p_restaurant_id,p_item_id,p_demoted_storage_path,1) returning id into v_new_gallery_id;
   end if;
 end if;
 select count(*) into v_expected from public.item_photos
 where item_id=p_item_id and restaurant_id=p_restaurant_id and (v_new_gallery_id is null or id<>v_new_gallery_id);
 select count(*) into v_provided from jsonb_array_elements(p_gallery_orders);
 if v_expected<>v_provided then raise exception 'Gallery order must list every remaining gallery record'; end if;
 if exists(
   select 1 from jsonb_to_recordset(p_gallery_orders) as x(id uuid,sort_order int)
   where x.id is null or x.sort_order is null or x.sort_order<1 or
     (v_new_gallery_id is not null and x.id=v_new_gallery_id) or
     not exists(select 1 from public.item_photos p where p.id=x.id and p.item_id=p_item_id and p.restaurant_id=p_restaurant_id)
 ) then raise exception 'Invalid gallery order entry'; end if;
 if (select count(distinct x.id) from jsonb_to_recordset(p_gallery_orders) x(id uuid,sort_order int))<>v_provided then
   raise exception 'Duplicate gallery order entries';
 end if;
 -- Normalize ordering in a single transaction, rather than trusting client indices.
 for v_row in select x.id, row_number() over(order by x.sort_order,x.id)::integer as new_order
   from jsonb_to_recordset(p_gallery_orders) x(id uuid,sort_order int)
 loop
   update public.item_photos set sort_order=v_row.new_order + case when v_new_gallery_id is null then 0 else 1 end
   where id=v_row.id and item_id=p_item_id and restaurant_id=p_restaurant_id;
 end loop;
 if v_new_gallery_id is not null then
   update public.item_photos set sort_order=1 where id=v_new_gallery_id;
 end if;
 update public.menu_items set poster_path=p_new_poster_path where id=p_item_id and restaurant_id=p_restaurant_id;
 return jsonb_build_object('success',true,'new_poster_path',p_new_poster_path,'new_gallery_id',v_new_gallery_id);
end;
$$;
revoke all on function public.reconcile_dish_photos(uuid,uuid,text,uuid,text,jsonb) from public,anon;
grant execute on function public.reconcile_dish_photos(uuid,uuid,text,uuid,text,jsonb) to authenticated;
