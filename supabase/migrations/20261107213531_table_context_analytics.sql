alter table public.menu_events add column if not exists table_label text;
alter table public.menu_events add constraint menu_events_table_label_length check (table_label is null or char_length(table_label) <= 64);

-- A label in a printed QR is not necessarily a UUID. Keep the legacy UUID RPC
-- available for old clients and expose a text-safe, tenant-scoped entrypoint.
create or replace function public.log_menu_event(p_code text, p_event text, p_table_context text default null, p_item uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_restaurant uuid;
  v_table uuid;
  v_context text := nullif(btrim(p_table_context), '');
  v_label text;
begin
  if p_event is null or p_event not in ('menu_open','item_view','ar_start','ar_failed') then return; end if;
  if v_context is not null and (char_length(v_context) > 64 or v_context ~ '[[:cntrl:]]') then return; end if;
  select id into v_restaurant from public.restaurants where public_code = p_code and is_published;
  if v_restaurant is null then return; end if;
  if p_item is not null and not exists (
    select 1 from public.menu_items where id = p_item and restaurant_id = v_restaurant and is_available and not is_archived
  ) then return; end if;
  select t.id, t.label into v_table, v_label from public.dining_tables t
  where t.restaurant_id = v_restaurant and (t.id::text = v_context or t.label = v_context)
  order by (t.id::text = v_context) desc limit 1;
  insert into public.menu_events (restaurant_id, table_id, table_label, item_id, event_type)
  values (v_restaurant, v_table, coalesce(v_label, v_context), p_item, p_event);
end;
$$;
revoke all on function public.log_menu_event(text,text,text,uuid) from public;
grant execute on function public.log_menu_event(text,text,text,uuid) to anon, authenticated;
