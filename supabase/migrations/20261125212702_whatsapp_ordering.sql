begin;

create schema zaqoota_ordering;
revoke all on schema zaqoota_ordering from public, anon, authenticated;

create table zaqoota_ordering.whatsapp_settings (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  enabled boolean not null default false,
  phone text check (phone ~ '^923[0-9]{9}$'),
  modes text[] not null default '{}' check (
    modes <@ array['dine_in', 'takeaway', 'delivery'] and cardinality(modes) <= 3
  ),
  check (not enabled or (phone is not null and cardinality(modes) > 0))
);

alter table zaqoota_ordering.whatsapp_settings enable row level security;
revoke all on zaqoota_ordering.whatsapp_settings from public, anon, authenticated;

create function zaqoota_ordering.require_owner(p_restaurant uuid)
returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = p_restaurant and m.user_id = (select auth.uid()) and m.role::text = 'owner'
  ) then
    raise exception 'Restaurant owner access required' using errcode = '42501';
  end if;
end;
$$;
revoke all on function zaqoota_ordering.require_owner(uuid) from public, anon, authenticated;

create function public.get_public_whatsapp_ordering(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('enabled', true, 'phone', s.phone, 'modes', s.modes)
  from public.restaurants r
  join zaqoota_ordering.whatsapp_settings s on s.restaurant_id = r.id and s.enabled
  where r.public_code = p_code and r.is_published;
$$;

create function public.get_owner_whatsapp_ordering(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform zaqoota_ordering.require_owner(p_restaurant);
  return (
    select jsonb_build_object('enabled', enabled, 'phone', phone, 'modes', modes)
    from zaqoota_ordering.whatsapp_settings where restaurant_id = p_restaurant
  );
end;
$$;

create function public.set_owner_whatsapp_ordering(
  p_restaurant uuid, p_enabled boolean, p_phone text, p_modes text[]
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform zaqoota_ordering.require_owner(p_restaurant);
  if p_enabled is null or p_modes is null
    or not p_modes <@ array['dine_in', 'takeaway', 'delivery']
    or cardinality(p_modes) > 3
    or (p_phone is not null and p_phone !~ '^923[0-9]{9}$')
    or (p_enabled and (p_phone is null or cardinality(p_modes) = 0))
  then
    raise exception 'Invalid WhatsApp ordering settings' using errcode = '22023';
  end if;

  insert into zaqoota_ordering.whatsapp_settings (restaurant_id, enabled, phone, modes)
  values (p_restaurant, p_enabled, p_phone, array(
    select distinct mode from unnest(p_modes) as offered(mode) order by mode
  ))
  on conflict (restaurant_id) do update
    set enabled = excluded.enabled, phone = excluded.phone, modes = excluded.modes;
end;
$$;

revoke all on function public.get_public_whatsapp_ordering(text),
  public.get_owner_whatsapp_ordering(uuid), public.set_owner_whatsapp_ordering(uuid, boolean, text, text[])
  from public, anon, authenticated;
grant execute on function public.get_public_whatsapp_ordering(text) to anon, authenticated;
grant execute on function public.get_owner_whatsapp_ordering(uuid),
  public.set_owner_whatsapp_ordering(uuid, boolean, text, text[]) to authenticated;

commit;
