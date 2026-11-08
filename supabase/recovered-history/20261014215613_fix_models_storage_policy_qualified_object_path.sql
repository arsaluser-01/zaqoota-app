drop policy if exists models_owner_admin_upload on storage.objects;
create policy models_owner_admin_upload on storage.objects for insert to authenticated
with check (
 bucket_id='models'
 and lower(storage.extension(storage.objects.name)) in ('glb','usdz')
 and array_length(storage.foldername(storage.objects.name),1)=2
 and exists(
  select 1 from public.restaurant_members rm
  join public.menu_items mi on mi.restaurant_id=rm.restaurant_id
  where rm.user_id=(select auth.uid()) and rm.role in ('owner','admin')
  and rm.restaurant_id::text=(storage.foldername(storage.objects.name))[1]
  and mi.id::text=(storage.foldername(storage.objects.name))[2]
 )
);
