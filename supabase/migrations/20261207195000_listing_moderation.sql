-- Explicit, auditable item holds. Lifting a hold never republishes a listing.
create table zaqoota_support.listing_hold_actions (
  id uuid primary key,
  restaurant_id uuid not null,
  item_id uuid not null,
  report_id uuid not null,
  operator_id uuid not null,
  version integer not null check (version > 0),
  action text not null check (action in ('hold','lift')),
  reason text not null check (char_length(reason) between 8 and 500),
  created_at timestamptz not null default clock_timestamp(),
  unique (restaurant_id,item_id,version)
);
alter table zaqoota_support.listing_hold_actions enable row level security;
revoke all on table zaqoota_support.listing_hold_actions from public, anon, authenticated, service_role;

create function zaqoota_support.prevent_held_listing_publication()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_available and not new.is_archived and (
    select a.action from zaqoota_support.listing_hold_actions a
    where a.restaurant_id=new.restaurant_id and a.item_id=new.id
    order by a.version desc limit 1
  ) = 'hold' then
    raise exception 'Listing is on platform hold' using errcode='23514';
  end if;
  -- The listing's original scope cannot be changed to avoid an active hold.
  if TG_OP='UPDATE' then
    if (old.restaurant_id,old.id) is distinct from (new.restaurant_id,new.id) and (
      select a.action from zaqoota_support.listing_hold_actions a
      where a.restaurant_id=old.restaurant_id and a.item_id=old.id
      order by a.version desc limit 1
    ) = 'hold' then
      raise exception 'Listing is on platform hold' using errcode='23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function zaqoota_support.prevent_held_listing_publication() from public, anon, authenticated, service_role;
create trigger prevent_held_listing_publication after insert or update on public.menu_items
for each row execute function zaqoota_support.prevent_held_listing_publication();

create function zaqoota_support.set_listing_hold(
  p_restaurant uuid,p_item uuid,p_report uuid,p_request uuid,p_version integer,p_action text,p_reason text
)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  action_row zaqoota_support.listing_hold_actions%rowtype;
  normalized_reason text := btrim(p_reason);
begin
  if actor is null or public.is_admin() is distinct from true then
    raise exception 'Operator MFA required' using errcode='42501';
  end if;
  if p_restaurant is null or p_item is null or p_report is null or p_request is null or
     p_version is null or p_version < 0 or p_action is null or p_action not in ('hold','lift') or
     normalized_reason is null or char_length(normalized_reason) not between 8 and 500 or
     normalized_reason !~ '[^[:space:]]' then
    raise exception 'Invalid moderation action' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('listing-hold-request:'||p_request::text,0));
  select * into action_row from zaqoota_support.listing_hold_actions a where a.id=p_request;
  if found then
    if (action_row.operator_id,action_row.restaurant_id,action_row.item_id,action_row.report_id,action_row.action,action_row.reason,action_row.version-1)
       is distinct from (actor,p_restaurant,p_item,p_report,p_action,normalized_reason,p_version) then
      raise exception 'Moderation request has changed' using errcode='22023';
    end if;
    return jsonb_build_object('status','recorded','version',action_row.version);
  end if;

  perform 1 from zaqoota_support.listing_reports r
  where r.id=p_report and r.restaurant_id=p_restaurant and r.item_id=p_item;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  perform 1 from public.menu_items i where i.id=p_item and i.restaurant_id=p_restaurant
  for update;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  select * into action_row from zaqoota_support.listing_hold_actions a
  where a.restaurant_id=p_restaurant and a.item_id=p_item order by a.version desc limit 1;
  if coalesce(action_row.version,0) <> p_version or
     (coalesce(action_row.action='hold',false) = (p_action='hold')) then
    return jsonb_build_object('status','changed');
  end if;

  insert into zaqoota_support.listing_hold_actions(id,restaurant_id,item_id,report_id,operator_id,version,action,reason)
    values(p_request,p_restaurant,p_item,p_report,actor,p_version+1,p_action,normalized_reason);
  if p_action='hold' then
    update public.menu_items set is_available=false where id=p_item and restaurant_id=p_restaurant;
  end if;
  return jsonb_build_object('status','recorded','version',p_version+1);
end;
$$;

create function public.set_operator_listing_hold(
  p_restaurant uuid,p_item uuid,p_report uuid,p_request uuid,p_version integer,p_action text,p_reason text
)
returns jsonb language sql volatile security invoker set search_path = '' as $$
  select zaqoota_support.set_listing_hold(p_restaurant,p_item,p_report,p_request,p_version,p_action,p_reason);
$$;
revoke all on function zaqoota_support.set_listing_hold(uuid,uuid,uuid,uuid,integer,text,text) from public, anon, service_role;
revoke all on function public.set_operator_listing_hold(uuid,uuid,uuid,uuid,integer,text,text) from public, anon, service_role;
grant execute on function zaqoota_support.set_listing_hold(uuid,uuid,uuid,uuid,integer,text,text) to authenticated;
grant execute on function public.set_operator_listing_hold(uuid,uuid,uuid,uuid,integer,text,text) to authenticated;

create or replace function zaqoota_support.listing_report_page(p_restaurant uuid, p_offset integer)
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
        from (
          select q.id,q.item_id,q.item_name,q.item_description,q.category,q.created_at,
            i.id is not null as listing_exists,
            coalesce(a.actions,'[]'::jsonb) as decisions
          from (
            select * from zaqoota_support.listing_reports q
            where q.restaurant_id=p_restaurant
            order by q.created_at desc,q.id desc offset p_offset limit 25
          ) q
          left join public.menu_items i on i.id=q.item_id and i.restaurant_id=q.restaurant_id
          left join lateral (
            select jsonb_agg(to_jsonb(d) order by d.version desc) as actions
            from (
              select h.version,h.action,h.reason,h.created_at
              from zaqoota_support.listing_hold_actions h
              where h.restaurant_id=q.restaurant_id and h.item_id=q.item_id
              order by h.version desc limit 5
            ) d
          ) a on true
        ) r
      ),'[]'::jsonb))
  );
end;
$$;
