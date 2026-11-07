DO $rehearse$
BEGIN
 BEGIN
 EXECUTE $forward$SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='45s';
ALTER TABLE public.categories ADD CONSTRAINT zaqoota_categories_tenant_key UNIQUE (restaurant_id,id);
ALTER TABLE public.menu_items ADD CONSTRAINT zaqoota_items_tenant_key UNIQUE (restaurant_id,id);
ALTER TABLE public.model_jobs ADD CONSTRAINT zaqoota_jobs_tenant_item_key UNIQUE (restaurant_id,item_id,id);
ALTER TABLE public.models ADD CONSTRAINT zaqoota_models_tenant_item_key UNIQUE (restaurant_id,item_id,id);
ALTER TABLE public.menu_items DROP CONSTRAINT menu_items_category_id_fkey;
ALTER TABLE public.menu_items ADD CONSTRAINT menu_items_category_id_fkey FOREIGN KEY (restaurant_id,category_id) REFERENCES public.categories(restaurant_id,id) ON DELETE SET NULL (category_id);
ALTER TABLE public.menu_items DROP CONSTRAINT menu_items_active_model_fk;
ALTER TABLE public.menu_items ADD CONSTRAINT menu_items_active_model_fk FOREIGN KEY (restaurant_id,id,active_model_id) REFERENCES public.models(restaurant_id,item_id,id) ON DELETE SET NULL (active_model_id);
ALTER TABLE public.item_photos DROP CONSTRAINT item_photos_item_id_fkey;
ALTER TABLE public.item_photos ADD CONSTRAINT item_photos_item_id_fkey FOREIGN KEY (restaurant_id,item_id) REFERENCES public.menu_items(restaurant_id,id) ON DELETE CASCADE;
ALTER TABLE public.model_jobs DROP CONSTRAINT model_jobs_item_id_fkey;
ALTER TABLE public.model_jobs ADD CONSTRAINT model_jobs_item_id_fkey FOREIGN KEY (restaurant_id,item_id) REFERENCES public.menu_items(restaurant_id,id) ON DELETE CASCADE;
ALTER TABLE public.models DROP CONSTRAINT models_item_id_fkey;
ALTER TABLE public.models ADD CONSTRAINT models_item_id_fkey FOREIGN KEY (restaurant_id,item_id) REFERENCES public.menu_items(restaurant_id,id) ON DELETE CASCADE;
ALTER TABLE public.models DROP CONSTRAINT models_job_id_fkey;
ALTER TABLE public.models ADD CONSTRAINT models_job_id_fkey FOREIGN KEY (restaurant_id,item_id,job_id) REFERENCES public.model_jobs(restaurant_id,item_id,id) ON DELETE SET NULL (job_id);
ALTER TABLE public.menu_items ADD CONSTRAINT zaqoota_poster_scoped CHECK (poster_path IS NULL OR (left(poster_path,length(restaurant_id::text||'/'||id::text||'/'))=restaurant_id::text||'/'||id::text||'/' AND position('..' in poster_path)=0));
ALTER TABLE public.item_photos ADD CONSTRAINT zaqoota_photo_scoped CHECK (left(storage_path,length(restaurant_id::text||'/'||item_id::text||'/'))=restaurant_id::text||'/'||item_id::text||'/' AND position('..' in storage_path)=0);
ALTER TABLE public.models ADD CONSTRAINT zaqoota_model_paths_scoped CHECK (left(glb_path,length(restaurant_id::text||'/'||item_id::text||'/'))=restaurant_id::text||'/'||item_id::text||'/' AND position('..' in glb_path)=0 AND (usdz_path IS NULL OR (left(usdz_path,length(restaurant_id::text||'/'||item_id::text||'/'))=restaurant_id::text||'/'||item_id::text||'/' AND position('..' in usdz_path)=0)));
REVOKE INSERT,UPDATE ON public.menu_items FROM PUBLIC,anon,authenticated;
GRANT INSERT(restaurant_id,category_id,name,description,price,is_available,sort_order,poster_path) ON public.menu_items TO authenticated;
GRANT UPDATE(category_id,name,description,price,is_available,sort_order,poster_path) ON public.menu_items TO authenticated;
REVOKE TRUNCATE ON public.restaurants FROM PUBLIC,anon,authenticated;
REVOKE TRUNCATE ON public.restaurant_members FROM PUBLIC,anon,authenticated;
REVOKE TRUNCATE ON public.platform_admins FROM PUBLIC,anon,authenticated;
REVOKE TRUNCATE ON public.dining_tables FROM PUBLIC,anon,authenticated;
REVOKE TRUNCATE ON public.categories FROM PUBLIC,anon,authenticated;
REVOKE TRUNCATE ON public.menu_items FROM PUBLIC,anon,authenticated;
REVOKE TRUNCATE ON public.item_photos FROM PUBLIC,anon,authenticated;
REVOKE TRUNCATE ON public.model_jobs FROM PUBLIC,anon,authenticated;
REVOKE TRUNCATE ON public.models FROM PUBLIC,anon,authenticated;
REVOKE TRUNCATE ON public.menu_events FROM PUBLIC,anon,authenticated;
REVOKE TRUNCATE ON public.gallery_request_limits FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.get_public_menu(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'restaurant', jsonb_build_object('name', r.name, 'logo_path', r.logo_path, 'currency', r.currency),
    'categories', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) ORDER BY c.sort_order)
      FROM public.categories c WHERE c.restaurant_id = r.id
    ), '[]'::jsonb),
    'items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', i.id, 'category_id', i.category_id, 'name', i.name,
        'description', i.description, 'price', i.price,
        'poster_path', i.poster_path,
        'glb_path', m.glb_path, 'usdz_path', m.usdz_path,
        'photos', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', ip.id, 'storage_path', ip.storage_path, 'sort_order', ip.sort_order
          ) ORDER BY ip.sort_order, ip.created_at, ip.id)
          FROM public.item_photos ip
          WHERE ip.item_id = i.id AND ip.restaurant_id = r.id
        ), '[]'::jsonb)
      ) ORDER BY i.sort_order, i.created_at, i.id)
      FROM public.menu_items i
      LEFT JOIN public.models m ON m.id = i.active_model_id AND m.review_status = 'approved' AND m.restaurant_id = i.restaurant_id AND m.item_id = i.id
      WHERE i.restaurant_id = r.id AND i.is_available
    ), '[]'::jsonb)
  )
  FROM public.restaurants r
  WHERE r.public_code = p_code AND r.is_published;
$function$;

CREATE OR REPLACE FUNCTION public.publish_dish_model(p_restaurant_id uuid, p_item_id uuid, p_glb_path text, p_usdz_path text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_version integer; v_size bigint; v_prefix text;
begin
 if (select auth.uid()) is null or not exists(
 select 1 from public.restaurant_members rm where rm.restaurant_id=p_restaurant_id and rm.user_id=(select auth.uid()) and rm.role in ('owner','staff')
 ) then raise exception 'Not authorized' using errcode='42501'; end if;
 perform 1 from public.menu_items where id=p_item_id and restaurant_id=p_restaurant_id for update;
 if not found then raise exception 'Dish not found'; end if;
 v_prefix:=p_restaurant_id::text||'/'||p_item_id::text||'/';
 if p_glb_path is null or left(p_glb_path,length(v_prefix))<>v_prefix or lower(right(p_glb_path,4))<>'.glb' or p_glb_path like '%..%' then raise exception 'Invalid GLB path'; end if;
 if p_usdz_path is not null and (left(p_usdz_path,length(v_prefix))<>v_prefix or lower(right(p_usdz_path,5))<>'.usdz' or p_usdz_path like '%..%') then raise exception 'Invalid USDZ path'; end if;
 select (metadata->>'size')::bigint into v_size from storage.objects where bucket_id='models' and name=p_glb_path;
 if v_size is null or v_size<1 or v_size>52428800 then raise exception 'GLB file missing or invalid size'; end if;
 if p_usdz_path is not null and not exists(select 1 from storage.objects where bucket_id='models' and name=p_usdz_path and (metadata->>'size')::bigint between 1 and 52428800) then raise exception 'USDZ file missing or invalid size'; end if;
 select id into v_id from public.models where restaurant_id=p_restaurant_id and item_id=p_item_id and glb_path=p_glb_path and usdz_path is not distinct from p_usdz_path order by created_at desc limit 1;
 if v_id is null then
 select coalesce(max(version),0)+1 into v_version from public.models where item_id=p_item_id;
 insert into public.models(restaurant_id,item_id,glb_path,usdz_path,size_bytes,version,review_status)
 values(p_restaurant_id,p_item_id,p_glb_path,p_usdz_path,v_size,v_version,'approved') returning id into v_id;
 end if;
 update public.models set review_status='rejected' where item_id=p_item_id and id<>v_id and review_status='approved';
 update public.models set review_status='approved' where id=v_id;
 update public.menu_items set active_model_id=v_id,model_status='approved' where id=p_item_id and restaurant_id=p_restaurant_id;
 return jsonb_build_object('success',true,'model_id',v_id,'glb_path',p_glb_path,'usdz_path',p_usdz_path);
end;
$function$;

CREATE OR REPLACE FUNCTION public.reconcile_dish_photos(p_restaurant_id uuid, p_item_id uuid, p_new_poster_path text, p_promoted_gallery_id uuid DEFAULT NULL::uuid, p_demoted_storage_path text DEFAULT NULL::text, p_gallery_orders jsonb DEFAULT '[]'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
   where rm.restaurant_id=p_restaurant_id and rm.user_id=v_user and rm.role in ('owner','staff')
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
$function$;

ALTER POLICY models_owner_admin_upload ON storage.objects WITH CHECK (((bucket_id = 'models'::text) AND (lower(storage.extension(name)) = ANY (ARRAY['glb'::text, 'usdz'::text])) AND (array_length(storage.foldername(name), 1) = 2) AND (EXISTS ( SELECT 1
   FROM (restaurant_members rm
     JOIN menu_items mi ON ((mi.restaurant_id = rm.restaurant_id)))
  WHERE ((rm.user_id = ( SELECT auth.uid() AS uid)) AND (rm.role = ANY (ARRAY['owner'::text, 'staff'::text])) AND ((rm.restaurant_id)::text = (storage.foldername(objects.name))[1]) AND ((mi.id)::text = (storage.foldername(objects.name))[2]))))));
ALTER POLICY posters_members_write ON storage.objects WITH CHECK (bucket_id='posters' AND public.is_member(public.storage_restaurant_id(name)) AND array_length(storage.foldername(name),1)=2 AND position('..' in name)=0 AND EXISTS (SELECT 1 FROM public.menu_items i WHERE i.restaurant_id::text=(storage.foldername(objects.name))[1] AND i.id::text=(storage.foldername(objects.name))[2]));
ALTER POLICY item_photos_members ON storage.objects WITH CHECK (bucket_id='item-photos' AND public.is_member(public.storage_restaurant_id(name)) AND array_length(storage.foldername(name),1)=2 AND position('..' in name)=0 AND EXISTS (SELECT 1 FROM public.menu_items i WHERE i.restaurant_id::text=(storage.foldername(objects.name))[1] AND i.id::text=(storage.foldername(objects.name))[2]));
NOTIFY pgrst,'reload schema';
$forward$;
 EXECUTE $undo$SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='45s';
CREATE OR REPLACE FUNCTION public.get_public_menu(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'restaurant', jsonb_build_object('name', r.name, 'logo_path', r.logo_path, 'currency', r.currency),
    'categories', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) ORDER BY c.sort_order)
      FROM public.categories c WHERE c.restaurant_id = r.id
    ), '[]'::jsonb),
    'items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', i.id, 'category_id', i.category_id, 'name', i.name,
        'description', i.description, 'price', i.price,
        'poster_path', i.poster_path,
        'glb_path', m.glb_path, 'usdz_path', m.usdz_path,
        'photos', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', ip.id, 'storage_path', ip.storage_path, 'sort_order', ip.sort_order
          ) ORDER BY ip.sort_order, ip.created_at, ip.id)
          FROM public.item_photos ip
          WHERE ip.item_id = i.id AND ip.restaurant_id = r.id
        ), '[]'::jsonb)
      ) ORDER BY i.sort_order, i.created_at, i.id)
      FROM public.menu_items i
      LEFT JOIN public.models m ON m.id = i.active_model_id AND m.review_status = 'approved'
      WHERE i.restaurant_id = r.id AND i.is_available
    ), '[]'::jsonb)
  )
  FROM public.restaurants r
  WHERE r.public_code = p_code AND r.is_published;
$function$;

CREATE OR REPLACE FUNCTION public.publish_dish_model(p_restaurant_id uuid, p_item_id uuid, p_glb_path text, p_usdz_path text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_version integer; v_size bigint; v_prefix text;
begin
 if (select auth.uid()) is null or not exists(
 select 1 from public.restaurant_members rm where rm.restaurant_id=p_restaurant_id and rm.user_id=(select auth.uid()) and rm.role in ('owner','admin')
 ) then raise exception 'Not authorized' using errcode='42501'; end if;
 perform 1 from public.menu_items where id=p_item_id and restaurant_id=p_restaurant_id for update;
 if not found then raise exception 'Dish not found'; end if;
 v_prefix:=p_restaurant_id::text||'/'||p_item_id::text||'/';
 if p_glb_path is null or left(p_glb_path,length(v_prefix))<>v_prefix or lower(right(p_glb_path,4))<>'.glb' or p_glb_path like '%..%' then raise exception 'Invalid GLB path'; end if;
 if p_usdz_path is not null and (left(p_usdz_path,length(v_prefix))<>v_prefix or lower(right(p_usdz_path,5))<>'.usdz' or p_usdz_path like '%..%') then raise exception 'Invalid USDZ path'; end if;
 select (metadata->>'size')::bigint into v_size from storage.objects where bucket_id='models' and name=p_glb_path;
 if v_size is null or v_size<1 or v_size>52428800 then raise exception 'GLB file missing or invalid size'; end if;
 if p_usdz_path is not null and not exists(select 1 from storage.objects where bucket_id='models' and name=p_usdz_path and (metadata->>'size')::bigint between 1 and 52428800) then raise exception 'USDZ file missing or invalid size'; end if;
 select id into v_id from public.models where restaurant_id=p_restaurant_id and item_id=p_item_id and glb_path=p_glb_path and usdz_path is not distinct from p_usdz_path order by created_at desc limit 1;
 if v_id is null then
 select coalesce(max(version),0)+1 into v_version from public.models where item_id=p_item_id;
 insert into public.models(restaurant_id,item_id,glb_path,usdz_path,size_bytes,version,review_status)
 values(p_restaurant_id,p_item_id,p_glb_path,p_usdz_path,v_size,v_version,'approved') returning id into v_id;
 end if;
 update public.models set review_status='rejected' where item_id=p_item_id and id<>v_id and review_status='approved';
 update public.models set review_status='approved' where id=v_id;
 update public.menu_items set active_model_id=v_id,model_status='approved' where id=p_item_id and restaurant_id=p_restaurant_id;
 return jsonb_build_object('success',true,'model_id',v_id,'glb_path',p_glb_path,'usdz_path',p_usdz_path);
end;
$function$;

CREATE OR REPLACE FUNCTION public.reconcile_dish_photos(p_restaurant_id uuid, p_item_id uuid, p_new_poster_path text, p_promoted_gallery_id uuid DEFAULT NULL::uuid, p_demoted_storage_path text DEFAULT NULL::text, p_gallery_orders jsonb DEFAULT '[]'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

ALTER TABLE public.menu_items DROP CONSTRAINT menu_items_category_id_fkey;
ALTER TABLE public.menu_items ADD CONSTRAINT menu_items_category_id_fkey FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE public.menu_items DROP CONSTRAINT menu_items_active_model_fk;
ALTER TABLE public.menu_items ADD CONSTRAINT menu_items_active_model_fk FOREIGN KEY (active_model_id) REFERENCES models(id) ON DELETE SET NULL;
ALTER TABLE public.item_photos DROP CONSTRAINT item_photos_item_id_fkey;
ALTER TABLE public.item_photos ADD CONSTRAINT item_photos_item_id_fkey FOREIGN KEY (item_id) REFERENCES menu_items(id) ON DELETE CASCADE;
ALTER TABLE public.model_jobs DROP CONSTRAINT model_jobs_item_id_fkey;
ALTER TABLE public.model_jobs ADD CONSTRAINT model_jobs_item_id_fkey FOREIGN KEY (item_id) REFERENCES menu_items(id) ON DELETE CASCADE;
ALTER TABLE public.models DROP CONSTRAINT models_item_id_fkey;
ALTER TABLE public.models ADD CONSTRAINT models_item_id_fkey FOREIGN KEY (item_id) REFERENCES menu_items(id) ON DELETE CASCADE;
ALTER TABLE public.models DROP CONSTRAINT models_job_id_fkey;
ALTER TABLE public.models ADD CONSTRAINT models_job_id_fkey FOREIGN KEY (job_id) REFERENCES model_jobs(id) ON DELETE SET NULL;
ALTER TABLE public.menu_items DROP CONSTRAINT zaqoota_poster_scoped;
ALTER TABLE public.item_photos DROP CONSTRAINT zaqoota_photo_scoped;
ALTER TABLE public.models DROP CONSTRAINT zaqoota_model_paths_scoped;
ALTER TABLE public.models DROP CONSTRAINT zaqoota_models_tenant_item_key;
ALTER TABLE public.model_jobs DROP CONSTRAINT zaqoota_jobs_tenant_item_key;
ALTER TABLE public.menu_items DROP CONSTRAINT zaqoota_items_tenant_key;
ALTER TABLE public.categories DROP CONSTRAINT zaqoota_categories_tenant_key;
ALTER POLICY models_owner_admin_upload ON storage.objects WITH CHECK (((bucket_id = 'models'::text) AND (lower(storage.extension(name)) = ANY (ARRAY['glb'::text, 'usdz'::text])) AND (array_length(storage.foldername(name), 1) = 2) AND (EXISTS ( SELECT 1
   FROM (restaurant_members rm
     JOIN menu_items mi ON ((mi.restaurant_id = rm.restaurant_id)))
  WHERE ((rm.user_id = ( SELECT auth.uid() AS uid)) AND (rm.role = ANY (ARRAY['owner'::text, 'admin'::text])) AND ((rm.restaurant_id)::text = (storage.foldername(objects.name))[1]) AND ((mi.id)::text = (storage.foldername(objects.name))[2]))))));
ALTER POLICY posters_members_write ON storage.objects WITH CHECK (((bucket_id = 'posters'::text) AND is_member(storage_restaurant_id(name))));
ALTER POLICY item_photos_members ON storage.objects WITH CHECK (((bucket_id = 'item-photos'::text) AND is_member(storage_restaurant_id(name))));
REVOKE INSERT(restaurant_id,category_id,name,description,price,is_available,sort_order,poster_path),UPDATE(category_id,name,description,price,is_available,sort_order,poster_path) ON public.menu_items FROM authenticated;
GRANT TRUNCATE ON public.restaurants TO authenticated;
GRANT TRUNCATE ON public.restaurant_members TO authenticated;
GRANT TRUNCATE ON public.platform_admins TO authenticated;
GRANT TRUNCATE ON public.dining_tables TO authenticated;
GRANT TRUNCATE ON public.categories TO authenticated;
GRANT INSERT ON public.menu_items TO authenticated;
GRANT UPDATE ON public.menu_items TO authenticated;
GRANT TRUNCATE ON public.menu_items TO authenticated;
GRANT TRUNCATE ON public.item_photos TO authenticated;
GRANT TRUNCATE ON public.model_jobs TO authenticated;
GRANT TRUNCATE ON public.models TO authenticated;
GRANT TRUNCATE ON public.menu_events TO authenticated;
GRANT TRUNCATE ON public.restaurants TO anon;
GRANT TRUNCATE ON public.restaurant_members TO anon;
GRANT TRUNCATE ON public.platform_admins TO anon;
GRANT TRUNCATE ON public.dining_tables TO anon;
GRANT TRUNCATE ON public.categories TO anon;
GRANT INSERT ON public.menu_items TO anon;
GRANT UPDATE ON public.menu_items TO anon;
GRANT TRUNCATE ON public.menu_items TO anon;
GRANT TRUNCATE ON public.item_photos TO anon;
GRANT TRUNCATE ON public.model_jobs TO anon;
GRANT TRUNCATE ON public.models TO anon;
GRANT TRUNCATE ON public.menu_events TO anon;
NOTIFY pgrst,'reload schema';
$undo$;
 IF pg_get_functiondef('public.get_public_menu(text)'::regprocedure) IS DISTINCT FROM $old$CREATE OR REPLACE FUNCTION public.get_public_menu(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'restaurant', jsonb_build_object('name', r.name, 'logo_path', r.logo_path, 'currency', r.currency),
    'categories', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) ORDER BY c.sort_order)
      FROM public.categories c WHERE c.restaurant_id = r.id
    ), '[]'::jsonb),
    'items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', i.id, 'category_id', i.category_id, 'name', i.name,
        'description', i.description, 'price', i.price,
        'poster_path', i.poster_path,
        'glb_path', m.glb_path, 'usdz_path', m.usdz_path,
        'photos', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', ip.id, 'storage_path', ip.storage_path, 'sort_order', ip.sort_order
          ) ORDER BY ip.sort_order, ip.created_at, ip.id)
          FROM public.item_photos ip
          WHERE ip.item_id = i.id AND ip.restaurant_id = r.id
        ), '[]'::jsonb)
      ) ORDER BY i.sort_order, i.created_at, i.id)
      FROM public.menu_items i
      LEFT JOIN public.models m ON m.id = i.active_model_id AND m.review_status = 'approved'
      WHERE i.restaurant_id = r.id AND i.is_available
    ), '[]'::jsonb)
  )
  FROM public.restaurants r
  WHERE r.public_code = p_code AND r.is_published;
$function$
$old$ THEN RAISE EXCEPTION 'Rollback function mismatch: get_public_menu(text)'; END IF;
IF pg_get_functiondef('public.publish_dish_model(uuid,uuid,text,text)'::regprocedure) IS DISTINCT FROM $old$CREATE OR REPLACE FUNCTION public.publish_dish_model(p_restaurant_id uuid, p_item_id uuid, p_glb_path text, p_usdz_path text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_version integer; v_size bigint; v_prefix text;
begin
 if (select auth.uid()) is null or not exists(
 select 1 from public.restaurant_members rm where rm.restaurant_id=p_restaurant_id and rm.user_id=(select auth.uid()) and rm.role in ('owner','admin')
 ) then raise exception 'Not authorized' using errcode='42501'; end if;
 perform 1 from public.menu_items where id=p_item_id and restaurant_id=p_restaurant_id for update;
 if not found then raise exception 'Dish not found'; end if;
 v_prefix:=p_restaurant_id::text||'/'||p_item_id::text||'/';
 if p_glb_path is null or left(p_glb_path,length(v_prefix))<>v_prefix or lower(right(p_glb_path,4))<>'.glb' or p_glb_path like '%..%' then raise exception 'Invalid GLB path'; end if;
 if p_usdz_path is not null and (left(p_usdz_path,length(v_prefix))<>v_prefix or lower(right(p_usdz_path,5))<>'.usdz' or p_usdz_path like '%..%') then raise exception 'Invalid USDZ path'; end if;
 select (metadata->>'size')::bigint into v_size from storage.objects where bucket_id='models' and name=p_glb_path;
 if v_size is null or v_size<1 or v_size>52428800 then raise exception 'GLB file missing or invalid size'; end if;
 if p_usdz_path is not null and not exists(select 1 from storage.objects where bucket_id='models' and name=p_usdz_path and (metadata->>'size')::bigint between 1 and 52428800) then raise exception 'USDZ file missing or invalid size'; end if;
 select id into v_id from public.models where restaurant_id=p_restaurant_id and item_id=p_item_id and glb_path=p_glb_path and usdz_path is not distinct from p_usdz_path order by created_at desc limit 1;
 if v_id is null then
 select coalesce(max(version),0)+1 into v_version from public.models where item_id=p_item_id;
 insert into public.models(restaurant_id,item_id,glb_path,usdz_path,size_bytes,version,review_status)
 values(p_restaurant_id,p_item_id,p_glb_path,p_usdz_path,v_size,v_version,'approved') returning id into v_id;
 end if;
 update public.models set review_status='rejected' where item_id=p_item_id and id<>v_id and review_status='approved';
 update public.models set review_status='approved' where id=v_id;
 update public.menu_items set active_model_id=v_id,model_status='approved' where id=p_item_id and restaurant_id=p_restaurant_id;
 return jsonb_build_object('success',true,'model_id',v_id,'glb_path',p_glb_path,'usdz_path',p_usdz_path);
end;
$function$
$old$ THEN RAISE EXCEPTION 'Rollback function mismatch: publish_dish_model(uuid,uuid,text,text)'; END IF;
IF pg_get_functiondef('public.reconcile_dish_photos(uuid,uuid,text,uuid,text,jsonb)'::regprocedure) IS DISTINCT FROM $old$CREATE OR REPLACE FUNCTION public.reconcile_dish_photos(p_restaurant_id uuid, p_item_id uuid, p_new_poster_path text, p_promoted_gallery_id uuid DEFAULT NULL::uuid, p_demoted_storage_path text DEFAULT NULL::text, p_gallery_orders jsonb DEFAULT '[]'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
$old$ THEN RAISE EXCEPTION 'Rollback function mismatch: reconcile_dish_photos(uuid,uuid,text,uuid,text,jsonb)'; END IF;
IF NOT has_column_privilege('authenticated','public.menu_items','active_model_id','UPDATE') THEN RAISE EXCEPTION 'Rollback grants mismatch'; END IF;
IF EXISTS(SELECT 1 FROM pg_constraint WHERE conname LIKE 'zaqoota_%') THEN RAISE EXCEPTION 'Rollback constraints mismatch'; END IF;

 RAISE EXCEPTION 'Rehearsal successful; discard all rehearsal changes' USING ERRCODE='ZA001';
 EXCEPTION WHEN SQLSTATE 'ZA001' THEN
 RAISE NOTICE 'Forward and rollback rehearsal passed; no object changes retained';
 END;
END $rehearse$;
