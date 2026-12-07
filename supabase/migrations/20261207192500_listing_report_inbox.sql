-- Authenticated listing reports. Reports never change listing availability.
create table zaqoota_support.listing_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  request_id uuid not null,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  item_id uuid not null,
  menu_code text not null,
  item_name text not null,
  item_description text,
  category text not null check (category in ('prohibited', 'unsafe', 'misleading', 'other')),
  created_at timestamptz not null default now(),
  unique (reporter_id, request_id)
);
alter table zaqoota_support.listing_reports enable row level security;
revoke all on table zaqoota_support.listing_reports from public, anon, authenticated, service_role;
create index listing_reports_reporter_recent on zaqoota_support.listing_reports (reporter_id, created_at desc);
create index listing_reports_restaurant_recent on zaqoota_support.listing_reports (restaurant_id, created_at desc, id desc);

create function zaqoota_support.submit_listing_report(p_code text, p_item uuid, p_request uuid, p_category text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare actor uuid := auth.uid(); target record; prior record; now_at timestamptz := statement_timestamp();
begin
  if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'Sign in to report a listing' using errcode = '42501';
  end if;
  if p_code is null or length(p_code) not between 1 and 100 or p_item is null or p_request is null or
     p_category is null or p_category not in ('prohibited','unsafe','misleading','other') then
    raise exception 'Invalid listing report' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('listing-reports:' || actor::text, 0));
  select r.item_id, r.category, r.menu_code into prior
  from zaqoota_support.listing_reports r
  where r.reporter_id=actor and r.request_id=p_request;
  if found then
    if prior.item_id is distinct from p_item or prior.menu_code is distinct from p_code or prior.category is distinct from p_category then
      raise exception 'Report request has changed' using errcode='22023';
    end if;
    return jsonb_build_object('status','received');
  end if;
  select t.id restaurant_id, i.name, i.description into target
    from public.restaurants t join public.menu_items i on i.restaurant_id=t.id
    where t.public_code=p_code and t.is_published and i.id=p_item and i.is_available and not i.is_archived
      and (zaqoota_billing.entitlement(t.id)->>'menu')::boolean is true;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  if exists(select 1 from zaqoota_support.listing_reports r where r.reporter_id=actor 
            and r.restaurant_id=target.restaurant_id and r.item_id=p_item and r.created_at>now_at-interval '24 hours') then
    return jsonb_build_object('status','already_reported');
  end if;
  if (select count(*) from zaqoota_support.listing_reports r where r.reporter_id=actor and r.created_at>now_at-interval '24 hours') >= 5 then
    return jsonb_build_object('status','limited');
  end if;
  insert into zaqoota_support.listing_reports(reporter_id, request_id, restaurant_id, item_id, menu_code, item_name, item_description, category)
  values(actor,p_request,target.restaurant_id,p_item,p_code,left(target.name,200),left(target.description,500),p_category);
  return jsonb_build_object('status','received');
end;
$$;

create function zaqoota_support.listing_report_page(p_restaurant uuid, p_offset integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() is distinct from true then
    raise exception 'Operator MFA required' using errcode='42501';
  end if;
  if p_restaurant is null or p_offset is null or p_offset<0 or p_offset>100000 or p_offset % 25<>0 then
    raise exception 'Invalid report page' using errcode='22023';
  end if;
  if not exists(select 1 from public.restaurants t where t.id=p_restaurant) then
    raise exception 'Restaurant not found' using errcode='P0002';
  end if;
  return (
    select jsonb_build_object('restaurant_id',p_restaurant,
      'total',(select count(*) from zaqoota_support.listing_reports r where r.restaurant_id=p_restaurant),
      'rows',coalesce((
        select jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id desc)
        from (select q.id,q.item_id,q.item_name,q.item_description,q.category,q.created_at
         from zaqoota_support.listing_reports q where q.restaurant_id=p_restaurant
         order by q.created_at desc,q.id desc offset p_offset limit 25) r
      ),'[]'::jsonb))
  );
end;
$$;

create function public.submit_listing_report(p_code text,p_item uuid,p_request uuid,p_category text)
returns jsonb language sql volatile security invoker set search_path = '' as $$
  select zaqoota_support.submit_listing_report(p_code,p_item,p_request,p_category);
$$;
create function public.get_operator_listing_reports(p_restaurant uuid,p_offset integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select zaqoota_support.listing_report_page(p_restaurant,p_offset);
$$;

revoke all on function zaqoota_support.submit_listing_report(text,uuid,uuid,text) from public, anon, service_role;
revoke all on function public.submit_listing_report(text,uuid,uuid,text) from public, anon, service_role;
revoke all on function zaqoota_support.listing_report_page(uuid,integer) from public, anon, service_role;
revoke all on function public.get_operator_listing_reports(uuid,integer) from public, anon, service_role;
grant execute on function zaqoota_support.submit_listing_report(text,uuid,uuid,text) to authenticated;
grant execute on function public.submit_listing_report(text,uuid,uuid,text) to authenticated;
grant execute on function zaqoota_support.listing_report_page(uuid,integer) to authenticated;
grant execute on function public.get_operator_listing_reports(uuid,integer) to authenticated;
