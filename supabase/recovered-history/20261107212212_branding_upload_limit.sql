-- Match the existing shared frontend photo validator (5 * 1024 * 1024).
-- Keep branding public and preserve existing tenant write policies.
do $$
begin
  if not exists (select 1 from storage.buckets where id = 'branding') then
    raise exception 'Expected existing branding bucket; reconcile the backend baseline first';
  end if;
  update storage.buckets
  set file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
  where id = 'branding';
end;
$$;
