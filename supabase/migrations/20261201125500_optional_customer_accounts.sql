begin;

-- Optional customer accounts own only their saved dishes and orders submitted
-- while signed in. Existing anonymous table sessions and history stay private.
create table public.customer_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  restaurant_code text not null references public.restaurants(public_code) on delete cascade,
  menu_item_id text not null check (length(menu_item_id) between 1 and 128),
  created_at timestamptz not null default clock_timestamp(),
  primary key (user_id, restaurant_code, menu_item_id)
);

alter table public.customer_favorites enable row level security;
revoke all on public.customer_favorites from public, anon, authenticated;
grant select, insert, delete on public.customer_favorites to authenticated;

create policy customer_favorites_read_own on public.customer_favorites
  for select to authenticated using (user_id = (select auth.uid()));
create policy customer_favorites_add_own on public.customer_favorites
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy customer_favorites_remove_own on public.customer_favorites
  for delete to authenticated using (user_id = (select auth.uid()));

alter table zaqoota_orders.order_batches
  add column customer_user_id uuid references auth.users(id) on delete set null;
create index order_batches_customer_history
  on zaqoota_orders.order_batches (customer_user_id, restaurant_id, created_at desc)
  where customer_user_id is not null;

create function zaqoota_orders.capture_customer_order_user()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare marker text := current_setting('zaqoota.customer_order_user_id', true);
begin
  if marker is not null and (select auth.uid()) is not null
      and marker = (select auth.uid())::text then
    new.customer_user_id := (select auth.uid());
  end if;
  return new;
end;
$$;
revoke all on function zaqoota_orders.capture_customer_order_user() from public, anon, authenticated;
create trigger capture_customer_order_user
  before insert on zaqoota_orders.order_batches
  for each row execute function zaqoota_orders.capture_customer_order_user();

-- Preserve all existing central validation/pricing by wrapping the established
-- submission RPC. A transaction-local marker links only this authenticated
-- customer path; staff submissions and anonymous orders remain unlinked.
create function public.customer_submit_table_order(
  p_code text, p_table text, p_access_token uuid, p_idempotency_key uuid, p_lines jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Customer account required' using errcode = '42501';
  end if;
  perform set_config('zaqoota.customer_order_user_id', (select auth.uid())::text, true);
  return public.submit_table_order(p_code, p_table, p_access_token, p_idempotency_key, p_lines);
end;
$$;
revoke all on function public.customer_submit_table_order(text,text,uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.customer_submit_table_order(text,text,uuid,uuid,jsonb) to authenticated;

create function public.customer_order_history(p_code text, p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  rid uuid;
  result jsonb;
  row_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
begin
  if (select auth.uid()) is null then
    raise exception 'Customer account required' using errcode = '42501';
  end if;
  select r.id into rid from public.restaurants r
    where r.public_code = p_code and r.is_published;
  if rid is null then return '[]'::jsonb; end if;

  select coalesce(jsonb_agg(page.payload order by page.created_at desc), '[]'::jsonb)
    into result
    from (
      select b.created_at, jsonb_build_object(
        'id', b.id,
        'batch_no', b.batch_no,
        'status', b.status,
        'created_at', b.created_at,
        'currency', (select l.currency from zaqoota_orders.order_lines l where l.batch_id = b.id order by l.position limit 1),
        'estimated_total', coalesce((select sum(l.unit_price * l.quantity) from zaqoota_orders.order_lines l where l.batch_id = b.id), 0),
        'lines', coalesce((select jsonb_agg(jsonb_build_object(
          'menu_item_id', l.menu_item_id,
          'offer_id', l.offer_id,
          'name', l.item_name,
          'quantity', l.quantity,
          'unit_price', l.unit_price,
          'components', l.components
        ) order by l.position) from zaqoota_orders.order_lines l where l.batch_id = b.id), '[]'::jsonb)
      ) as payload
      from zaqoota_orders.order_batches b
      where b.restaurant_id = rid and b.customer_user_id = (select auth.uid())
        and b.status <> 'cancelled'
      order by b.created_at desc
      limit row_limit
    ) page;
  return result;
end;
$$;
revoke all on function public.customer_order_history(text,integer) from public, anon, authenticated;
grant execute on function public.customer_order_history(text,integer) to authenticated;

commit;
