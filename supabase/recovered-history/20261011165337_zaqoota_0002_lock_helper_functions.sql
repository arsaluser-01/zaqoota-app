-- Helper functions are only needed by signed-in users (RLS policies). Anonymous visitors do not need them.
revoke execute on function public.is_member(uuid) from public, anon;
revoke execute on function public.is_admin()      from public, anon;
grant  execute on function public.is_member(uuid) to authenticated;
grant  execute on function public.is_admin()      to authenticated;
