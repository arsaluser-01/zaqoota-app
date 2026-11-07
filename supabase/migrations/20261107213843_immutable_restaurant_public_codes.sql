create or replace function public.prevent_restaurant_public_code_change()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.public_code is distinct from old.public_code then
    raise exception 'Restaurant public codes are immutable because printed QR links depend on them' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function public.prevent_restaurant_public_code_change() from public, anon, authenticated;
create trigger restaurants_public_code_immutable
before update of public_code on public.restaurants
for each row execute function public.prevent_restaurant_public_code_change();
