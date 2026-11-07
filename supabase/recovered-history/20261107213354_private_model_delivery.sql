-- Apply only after the signed-delivery Edge Function and customer/owner clients
-- have been deployed and verified. Existing approval/upload behavior is retained.
begin;
do $$ begin
if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'models_members_read_signed') then
create policy models_members_read_signed on storage.objects
for select to authenticated
using (
  bucket_id = 'models'
  and array_length(storage.foldername(name), 1) = 2
  and exists (
    select 1 from public.restaurant_members rm
    join public.menu_items mi on mi.restaurant_id = rm.restaurant_id
    where rm.user_id = (select auth.uid())
      and rm.restaurant_id::text = (storage.foldername(objects.name))[1]
      and mi.id::text = (storage.foldername(objects.name))[2]
  )
);
end if;
end $$;
do $$ begin
  if not exists (select 1 from storage.buckets where id = 'models') then
    raise exception 'Expected existing models bucket';
  end if;
  update storage.buckets set public = false where id = 'models';
end $$;
commit;
