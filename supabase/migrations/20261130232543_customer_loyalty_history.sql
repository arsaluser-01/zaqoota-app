begin;

-- Customer access is limited to their own card capability. Never return staff IDs,
-- receipt references, purchase values, or owner-only adjustment notes.
create index if not exists loyalty_ledger_member_recent
  on zaqoota_loyalty.ledger (restaurant_id, member_id, created_at desc, id desc);

create function public.loyalty_customer_history(p_code text, p_credential uuid, p_page integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  rid uuid;
  history jsonb;
  has_more boolean;
begin
  if p_page is null or p_page not between 0 and 1000000 then
    raise exception 'Invalid loyalty history page' using errcode = '22023';
  end if;
  if p_code is null or p_credential is null
    or substring(p_credential::text from 15 for 1) <> '4'
    or substring(p_credential::text from 20 for 1) not in ('8','9','a','b') then
    return jsonb_build_object('entries','[]'::jsonb,'has_more',false);
  end if;

  select r.id into rid
    from public.restaurants r
    where r.public_code = p_code and r.is_published
      and exists (select 1 from zaqoota_loyalty.programs p where p.restaurant_id = r.id and p.enabled);
  if rid is null then return null; end if;

  with page_rows as (
    select l.id, l.kind, l.delta, l.balance_after, l.reward, l.created_at,
      row_number() over (order by l.created_at desc, l.id desc) as row_number
    from zaqoota_loyalty.ledger l
    where l.restaurant_id = rid
      and l.member_id in (
        select m.id from zaqoota_loyalty.members m
        where m.restaurant_id = rid and m.credential_hash = sha256(uuid_send(p_credential))
      )
    order by l.created_at desc, l.id desc
    offset (p_page::bigint * 20) limit 21
  )
  select coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'kind', p.kind, 'delta', p.delta, 'balance_after', p.balance_after,
        'reward', p.reward, 'created_at', p.created_at
      ) order by p.row_number)
      from page_rows p where p.row_number <= 20
    ), '[]'::jsonb),
    exists (select 1 from page_rows p where p.row_number = 21)
    into history, has_more;

  return jsonb_build_object('entries', history, 'has_more', has_more);
end;
$$;

revoke all on function public.loyalty_customer_history(text,uuid,integer) from public, anon, authenticated;
grant execute on function public.loyalty_customer_history(text,uuid,integer) to anon, authenticated;

commit;
