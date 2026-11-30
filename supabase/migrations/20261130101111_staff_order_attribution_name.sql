begin;

create or replace function zaqoota_orders.staff_batch_summary(p_batch uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  batch_restaurant uuid;
  submitter uuid;
  summary jsonb;
  display_label text;
begin
  select b.restaurant_id, b.submitted_by, zaqoota_orders.batch_summary(b.id)
    into batch_restaurant, submitter, summary
    from zaqoota_orders.order_batches b where b.id = p_batch;
  if summary is null then return null; end if;

  select nullif(btrim(s.display_name), '') into display_label
    from zaqoota_service.staff s
    where s.restaurant_id = batch_restaurant and s.user_id = submitter;
  if display_label is null and exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = batch_restaurant and m.user_id = submitter and m.role::text = 'owner'
  ) then
    display_label := 'Owner';
  end if;

  return summary || jsonb_build_object(
    'submitted_by', submitter,
    'submitted_by_name', display_label,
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

commit;
