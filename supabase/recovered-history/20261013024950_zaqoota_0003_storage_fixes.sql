-- Fix 1: 2D display photos must be PUBLIC. item-photos stays private (source photos for 3D only).
-- Fix 2: policies no longer depend on a uuid cast that can fail on non-uuid folder names.
-- Fix 3: size and file-type limits on every bucket we own.

create or replace function public.storage_restaurant_id(p_name text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return ((string_to_array(p_name, '/'))[1])::uuid;
exception when others then
  return null;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('posters', 'posters', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

update storage.buckets set file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'] where id = 'item-photos';
update storage.buckets set file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'] where id = 'branding';
update storage.buckets set file_size_limit = 52428800 where id = 'models';

drop policy if exists item_photos_members on storage.objects;
drop policy if exists branding_members_write on storage.objects;

create policy item_photos_members on storage.objects for all to authenticated
  using (bucket_id = 'item-photos' and public.is_member(public.storage_restaurant_id(name)))
  with check (bucket_id = 'item-photos' and public.is_member(public.storage_restaurant_id(name)));

create policy branding_members_write on storage.objects for all to authenticated
  using (bucket_id = 'branding' and public.is_member(public.storage_restaurant_id(name)))
  with check (bucket_id = 'branding' and public.is_member(public.storage_restaurant_id(name)));

create policy posters_members_write on storage.objects for all to authenticated
  using (bucket_id = 'posters' and public.is_member(public.storage_restaurant_id(name)))
  with check (bucket_id = 'posters' and public.is_member(public.storage_restaurant_id(name)));

comment on column public.menu_items.poster_path is 'Path inside the public posters bucket: {restaurant_id}/{item_id}/file';
