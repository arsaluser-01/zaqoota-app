create policy models_owner_admin_upload on storage.objects for insert to authenticated
with check (
 bucket_id='models'
 and (storage.foldername(name))[1] is not null
 and exists (
 select 1 from public.restaurant_members rm
 join public.menu_items mi on mi.restaurant_id=rm.restaurant_id
 where rm.user_id=(select auth.uid()) and rm.role in ('owner','admin')
 and rm.restaurant_id::text=(storage.foldername(name))[1]
 and mi.id::text=(storage.foldername(name))[2]
 )
 and lower(storage.extension(name)) in ('glb','usdz')
);
create or replace function public.publish_dish_model(
 p_restaurant_id uuid,p_item_id uuid,p_glb_path text,p_usdz_path text default null
) returns jsonb language plpgsql security definer set search_path=''
as $$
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
$$;
revoke all on function public.publish_dish_model(uuid,uuid,text,text) from public,anon;
grant execute on function public.publish_dish_model(uuid,uuid,text,text) to authenticated;
