begin;

create or replace function public.submit_staff_table_order(
  p_restaurant uuid,
  p_table text,
  p_access_token uuid,
  p_idempotency_key uuid,
  p_lines jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  table_label text := btrim(p_table);
  code text;
  result jsonb;
  v_saved_batch uuid;
  entry jsonb;
begin
  if actor is null or not zaqoota_service.can_work(p_restaurant) then
    raise exception 'Restaurant staff access required' using errcode = '42501';
  end if;
  if table_label is null or length(table_label) not between 1 and 64 then
    raise exception 'Invalid table' using errcode = '22023';
  end if;
  if not zaqoota_service.can_manage(p_restaurant) and not exists (
    select 1 from zaqoota_service.staff_table_assignments a
    where a.restaurant_id = p_restaurant and a.user_id = actor and a.table_key = table_label
  ) then
    raise exception 'This table is not assigned to your account' using errcode = '42501';
  end if;
  if jsonb_typeof(p_lines) is distinct from 'array'
    or jsonb_array_length(p_lines) not between 1 and 20 then
    raise exception 'Invalid order lines' using errcode = '22023';
  end if;
  for entry in select e.value from jsonb_array_elements(p_lines) as e(value) loop
    if jsonb_typeof(entry) is distinct from 'object'
      or coalesce(jsonb_typeof(entry->'preparation_note'), 'null') not in ('null', 'string')
      or coalesce(length(entry->>'preparation_note'), 0) > 240 then
      raise exception 'Invalid preparation note' using errcode = '22023';
    end if;
  end loop;

  select r.public_code into code from public.restaurants r where r.id = p_restaurant;
  if code is null then return jsonb_build_object('status', 'unavailable'); end if;

  -- Central ordering remains authoritative for table sessions, item
  -- validation, current prices, options, offers, bundles and idempotency.
  result := public.submit_table_order(code, table_label, p_access_token, p_idempotency_key, p_lines);
  if result->>'status' = 'submitted' then
    v_saved_batch := (result->'batch'->>'id')::uuid;
    if coalesce((result->>'replayed')::boolean, false) then
      if exists (
        select 1
        from jsonb_array_elements(p_lines) with ordinality as supplied(value, ordinality)
        join zaqoota_orders.order_lines saved_line
          on saved_line.batch_id = v_saved_batch and saved_line.position = supplied.ordinality
        left join zaqoota_orders.staff_order_line_notes saved_note
          on saved_note.line_id = saved_line.id and saved_note.restaurant_id = p_restaurant
        where nullif(btrim(supplied.value->>'preparation_note'), '') is distinct from saved_note.preparation_note
      ) or (select count(*) from zaqoota_orders.order_lines l where l.batch_id = v_saved_batch)
          <> jsonb_array_length(p_lines) then
        raise exception 'This order key was already used for different items or notes' using errcode = '23505';
      end if;
    else
      insert into zaqoota_orders.staff_order_line_notes(line_id, restaurant_id, preparation_note)
      select saved_line.id, p_restaurant, btrim(supplied.value->>'preparation_note')
      from jsonb_array_elements(p_lines) with ordinality as supplied(value, ordinality)
      join zaqoota_orders.order_lines saved_line
        on saved_line.batch_id = v_saved_batch and saved_line.position = supplied.ordinality
      where nullif(btrim(supplied.value->>'preparation_note'), '') is not null;

      update zaqoota_orders.order_batches
        set submitted_by = actor
        where id = v_saved_batch and restaurant_id = p_restaurant
          and status = 'submitted' and submitted_by is null;
    end if;
    result := jsonb_set(result, '{batch}', zaqoota_orders.staff_batch_summary(v_saved_batch), false);
  end if;
  return result;
end;
$$;

revoke all on function public.submit_staff_table_order(uuid, text, uuid, uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.submit_staff_table_order(uuid, text, uuid, uuid, jsonb)
  to authenticated;

commit;
