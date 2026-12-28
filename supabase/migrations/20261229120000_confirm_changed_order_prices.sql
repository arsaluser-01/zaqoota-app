-- A guest is never charged a price they did not see.
-- The reviewed order function moves unchanged to a private schema. The public function with the same
-- name and arguments calls it, then compares each saved price with the optional "expected_unit_price"
-- of that line. Any difference undoes the whole order and returns the current prices.
-- Lines without that field (older app versions, staff orders) behave exactly as before.
begin;
set local lock_timeout = '3s';

do $guard$
begin
  if encode(sha256(convert_to(pg_get_functiondef('public.submit_table_order(text,text,uuid,uuid,jsonb)'::regprocedure), 'UTF8')), 'hex')
     is distinct from '72700509b958bb5f9d763832f608c412574eb41f832bdae9234dab338604c4f4' then
    raise exception 'Unexpected table-order function definition; migration stopped';
  end if;
end;
$guard$;

alter function public.submit_table_order(text,text,uuid,uuid,jsonb) set schema zaqoota_orders;
alter function zaqoota_orders.submit_table_order(text,text,uuid,uuid,jsonb) rename to place_table_order;
revoke all on function zaqoota_orders.place_table_order(text,text,uuid,uuid,jsonb) from public, anon, authenticated, service_role;

create function public.submit_table_order(
  p_code text, p_table text, p_access_token uuid, p_idempotency_key uuid, p_lines jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
  changes jsonb;
begin
  if jsonb_typeof(p_lines) = 'array' and exists (
    select 1 from jsonb_array_elements(p_lines) line(value)
    where jsonb_typeof(line.value) = 'object' and line.value ? 'expected_unit_price'
      and case when jsonb_typeof(line.value->'expected_unit_price') = 'number'
        then (line.value->>'expected_unit_price')::numeric not between 0 and 9999999999 else true end
  ) then
    raise exception 'Invalid order payload' using errcode = '22023';
  end if;

  begin
    result := zaqoota_orders.place_table_order(p_code, p_table, p_access_token, p_idempotency_key, p_lines);
    -- A replay is an order that already exists at the price agreed then. It is never questioned again.
    if result->>'status' = 'submitted' and not (result->>'replayed')::boolean then
      select jsonb_agg(jsonb_build_object('position', saved.position, 'unit_price', saved.unit_price) order by saved.position)
        into changes
        from jsonb_array_elements(p_lines) with ordinality as sent(value, position)
        join zaqoota_orders.order_lines saved
          on saved.batch_id = (result#>>'{batch,id}')::uuid and saved.position = sent.position
        where sent.value ? 'expected_unit_price'
          and round((sent.value->>'expected_unit_price')::numeric, 2) <> saved.unit_price;
      if changes is not null then
        -- Leaving this block with an error removes the order, its lines and any visit it opened.
        raise exception 'Order price changed' using errcode = 'ZQ001';
      end if;
    end if;
  exception when sqlstate 'ZQ001' then
    return jsonb_build_object('status', 'price_changed', 'changes', changes);
  end;
  return result;
end;
$$;
revoke all on function public.submit_table_order(text,text,uuid,uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.submit_table_order(text,text,uuid,uuid,jsonb) to anon, authenticated;

commit;
