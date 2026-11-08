-- Internal event/row trigger helpers are not application RPCs. Revoking direct
-- invocation does not change trigger ownership or the application's RLS helpers.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
