create table if not exists public.gallery_request_limits (
  client_hash text not null,
  minute_bucket timestamptz not null,
  request_count integer not null default 0,
  primary key (client_hash, minute_bucket)
);
alter table public.gallery_request_limits enable row level security;
revoke all on public.gallery_request_limits from public, anon, authenticated;
create or replace function public.check_gallery_rate_limit(p_client_hash text, p_max_requests integer default 20)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_count integer;
begin
  if p_client_hash is null or length(p_client_hash) <> 64 or p_client_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;
  insert into public.gallery_request_limits (client_hash, minute_bucket, request_count)
  values (p_client_hash, date_trunc('minute', now()), 1)
  on conflict (client_hash, minute_bucket) do update
  set request_count = public.gallery_request_limits.request_count + 1
  returning request_count into v_count;
  return v_count <= least(greatest(p_max_requests, 1), 60);
end;
$$;
revoke all on function public.check_gallery_rate_limit(text,integer) from public, anon, authenticated;
grant execute on function public.check_gallery_rate_limit(text,integer) to service_role;
