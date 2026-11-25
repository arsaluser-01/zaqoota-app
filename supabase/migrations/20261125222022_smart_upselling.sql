begin;
create schema zaqoota_recommendations;
revoke all on schema zaqoota_recommendations from public, anon, authenticated;

create table zaqoota_recommendations.settings (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  enabled boolean not null default false,
  rules jsonb not null default '[]' check (jsonb_typeof(rules) = 'array' and jsonb_array_length(rules) <= 40)
);
alter table zaqoota_recommendations.settings enable row level security;
revoke all on zaqoota_recommendations.settings from public, anon, authenticated;

create function zaqoota_recommendations.require_owner(rid uuid)
returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from public.restaurant_members m where m.restaurant_id = rid
    and m.user_id = (select auth.uid()) and m.role::text = 'owner') then
    raise exception 'Restaurant owner access required' using errcode = '42501';
  end if;
end;
$$;

create function zaqoota_recommendations.valid_target(rid uuid, target jsonb, visible_only boolean)
returns boolean language sql stable set search_path = '' as $$
  select case target->>'kind'
    when 'dish' then exists (
      select 1 from public.menu_items m where m.restaurant_id = rid and m.id::text = target->>'id'
        and not coalesce(m.is_archived,false) and (not visible_only or (m.is_available and m.price >= 0)))
    when 'category' then exists (
      select 1 from public.categories c where c.restaurant_id = rid and c.id::text = target->>'id'
        and (not visible_only or exists (select 1 from public.menu_items m where m.restaurant_id = rid
          and m.category_id = c.id and m.is_available and not coalesce(m.is_archived,false) and m.price >= 0)))
    else false end;
$$;

create function public.owner_recommendation_settings(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform zaqoota_recommendations.require_owner(p_restaurant);
  return coalesce((select jsonb_build_object('enabled',s.enabled,'rules',s.rules)
    from zaqoota_recommendations.settings s where s.restaurant_id=p_restaurant),
    jsonb_build_object('enabled',false,'rules','[]'::jsonb));
end;
$$;

create function public.save_recommendation_settings(p_restaurant uuid, p_enabled boolean, p_rules jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  rule jsonb;
  source jsonb;
  target jsonb;
  clean jsonb := '[]';
begin
  perform zaqoota_recommendations.require_owner(p_restaurant);
  if p_enabled is null or jsonb_typeof(p_rules) is distinct from 'array'
    or octet_length(p_rules::text) > 14000
  then raise exception 'Invalid recommendation settings' using errcode = '22023'; end if;
  if jsonb_array_length(p_rules) > 40
  then raise exception 'Maximum of 40 recommendation rules' using errcode = '22023'; end if;

  for rule in select value from jsonb_array_elements(p_rules) loop
    source := rule->'from';
    target := rule->'to';
    if source is null or (source <> 'null'::jsonb and not zaqoota_recommendations.valid_target(p_restaurant,source,false))
      or not zaqoota_recommendations.valid_target(p_restaurant,target,false)
      or (rule ? 'excluded' and jsonb_typeof(rule->'excluded') <> 'boolean')
      or (coalesce((rule->>'excluded')::boolean,false) and source <> 'null'::jsonb)
      or jsonb_typeof(rule->'priority') is distinct from 'number'
      or rule->>'priority' !~ '^([1-9][0-9]?|100)$'
      or (source->>'kind' = target->>'kind' and source->>'id' = target->>'id')
    then raise exception 'Invalid recommendation rule or menu reference' using errcode = '22023'; end if;
    clean := clean || jsonb_build_array(jsonb_build_object(
      'from', case when source = 'null'::jsonb then null else jsonb_build_object('kind',source->>'kind','id',source->>'id') end,
      'to', jsonb_build_object('kind',target->>'kind','id',target->>'id'),
      'excluded',coalesce((rule->>'excluded')::boolean,false),
      'priority',(rule->>'priority')::integer));
  end loop;
  if (select count(distinct jsonb_build_array(r->'from',r->'to',r->'excluded')) from jsonb_array_elements(clean) r) <> jsonb_array_length(clean)
  then raise exception 'Duplicate recommendation rule' using errcode = '22023'; end if;

  insert into zaqoota_recommendations.settings(restaurant_id,enabled,rules)
    values(p_restaurant,p_enabled,clean)
    on conflict(restaurant_id) do update set enabled=excluded.enabled,rules=excluded.rules;
end;
$$;

create function public.get_menu_recommendations(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('links', projection.links, 'featured', projection.featured,
    'allowed', case when exists (select 1 from jsonb_array_elements(s.rules) rule where (rule->>'excluded')::boolean)
      then (select coalesce(jsonb_agg(m.id::text order by m.id), '[]'::jsonb) from public.menu_items m
        where m.restaurant_id=r.id and m.is_available and not coalesce(m.is_archived,false) and m.price >= 0
          and not exists (select 1 from jsonb_array_elements(s.rules) rule where (rule->>'excluded')::boolean and (
            (rule->'to'->>'kind'='dish' and rule->'to'->>'id'=m.id::text) or
            (rule->'to'->>'kind'='category' and rule->'to'->>'id'=m.category_id::text))))
      else null end)
  from public.restaurants r join zaqoota_recommendations.settings s on s.restaurant_id=r.id and s.enabled
  cross join lateral (
    select
      coalesce(jsonb_agg(jsonb_build_object('from',rule->'from','to',rule->'to')
        order by (rule->>'priority')::integer, ord) filter (where rule->'from' <> 'null'::jsonb),'[]'::jsonb) as links,
      coalesce(jsonb_agg(rule->'to' order by (rule->>'priority')::integer,ord)
        filter (where rule->'from' = 'null'::jsonb),'[]'::jsonb) as featured
    from jsonb_array_elements(s.rules) with ordinality as config(rule,ord)
    where not (rule->>'excluded')::boolean and zaqoota_recommendations.valid_target(r.id,rule->'to',true)
      and (rule->'from' = 'null'::jsonb or zaqoota_recommendations.valid_target(r.id,rule->'from',true))
  ) projection
  where r.public_code=p_code and r.is_published;
$$;

revoke all on all functions in schema zaqoota_recommendations from public,anon,authenticated;
revoke all on function public.get_menu_recommendations(text), public.owner_recommendation_settings(uuid),
  public.save_recommendation_settings(uuid,boolean,jsonb) from public,anon,authenticated;
grant execute on function public.get_menu_recommendations(text) to anon,authenticated;
grant execute on function public.owner_recommendation_settings(uuid), public.save_recommendation_settings(uuid,boolean,jsonb) to authenticated;
commit;
