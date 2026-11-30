begin;

-- Notes are internal kitchen/service instructions. Keep them outside the
-- customer-facing batch_summary and expose them only through staff RPCs.
alter table zaqoota_orders.order_lines
  add constraint order_lines_id_restaurant_unique unique (id, restaurant_id);

create table zaqoota_orders.staff_order_line_notes (
  line_id uuid primary key,
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  preparation_note text not null check (
    preparation_note = btrim(preparation_note)
    and length(preparation_note) between 1 and 240
  ),
  created_at timestamptz not null default clock_timestamp(),
  foreign key (line_id, restaurant_id)
    references zaqoota_orders.order_lines(id, restaurant_id) on delete restrict
);
alter table zaqoota_orders.staff_order_line_notes enable row level security;
revoke all on zaqoota_orders.staff_order_line_notes from public, anon, authenticated, service_role;

create trigger staff_order_line_notes_immutable
  before update or delete on zaqoota_orders.staff_order_line_notes
  for each row execute function zaqoota_orders.deny_history_edit();

create or replace function zaqoota_orders.staff_batch_summary(p_batch uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  batch_restaurant uuid;
  submitter uuid;
  summary jsonb;
begin
  select b.restaurant_id, b.submitted_by, zaqoota_orders.batch_summary(b.id)
    into batch_restaurant, submitter, summary
    from zaqoota_orders.order_batches b where b.id = p_batch;
  if summary is null then return null; end if;

  return summary || jsonb_build_object(
    'submitted_by', submitter,
    'lines', coalesce((
      select jsonb_agg(line.value || jsonb_build_object('preparation_note', note.preparation_note)
        order by line.ordinality)
      from jsonb_array_elements(summary->'lines') with ordinality as line(value, ordinality)
      join zaqoota_orders.order_lines saved_line
        on saved_line.id = (line.value->>'id')::uuid and saved_line.batch_id = p_batch
      left join zaqoota_orders.staff_order_line_notes note
        on note.line_id = saved_line.id and note.restaurant_id = batch_restaurant
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function zaqoota_orders.staff_batch_summary(uuid) from public, anon, authenticated;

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
  batch_id uuid;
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
    batch_id := (result->'batch'->>'id')::uuid;
    if coalesce((result->>'replayed')::boolean, false) then
      -- The central fingerprint intentionally ignores staff-only fields.
      -- Compare them here so reusing a key with changed notes is a conflict.
      if exists (
        select 1
        from jsonb_array_elements(p_lines) with ordinality as supplied(value, ordinality)
        join zaqoota_orders.order_lines saved_line
          on saved_line.batch_id = batch_id and saved_line.position = supplied.ordinality
        left join zaqoota_orders.staff_order_line_notes saved_note
          on saved_note.line_id = saved_line.id and saved_note.restaurant_id = p_restaurant
        where nullif(btrim(supplied.value->>'preparation_note'), '') is distinct from saved_note.preparation_note
      ) or (select count(*) from zaqoota_orders.order_lines l where l.batch_id = batch_id)
          <> jsonb_array_length(p_lines) then
        raise exception 'This order key was already used for different items or notes' using errcode = '23505';
      end if;
    else
      insert into zaqoota_orders.staff_order_line_notes(line_id, restaurant_id, preparation_note)
      select saved_line.id, p_restaurant, btrim(supplied.value->>'preparation_note')
      from jsonb_array_elements(p_lines) with ordinality as supplied(value, ordinality)
      join zaqoota_orders.order_lines saved_line
        on saved_line.batch_id = batch_id and saved_line.position = supplied.ordinality
      where nullif(btrim(supplied.value->>'preparation_note'), '') is not null;

      update zaqoota_orders.order_batches
        set submitted_by = actor
        where id = batch_id and restaurant_id = p_restaurant
          and status = 'submitted' and submitted_by is null;
    end if;
    result := jsonb_set(result, '{batch}', zaqoota_orders.staff_batch_summary(batch_id), false);
  end if;
  return result;
end;
$$;

revoke all on function public.submit_staff_table_order(uuid, text, uuid, uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.submit_staff_table_order(uuid, text, uuid, uuid, jsonb)
  to authenticated;

commit;
