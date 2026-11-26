create schema zaqoota_feedback;
revoke all on schema zaqoota_feedback from public, anon, authenticated;

create table zaqoota_feedback.settings (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  enabled boolean not null default false,
  google_review_url text
);

create table zaqoota_feedback.responses (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  id uuid not null,
  submission_key bytea not null,
  overall integer not null check (overall between 1 and 5),
  food integer check (food between 1 and 5),
  service integer check (service between 1 and 5),
  cleanliness integer check (cleanliness between 1 and 5),
  value integer check (value between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  table_label text,
  created_at timestamptz not null default clock_timestamp(),
  reviewed_at timestamptz,
  archived_at timestamptz,
  primary key (restaurant_id, id)
);

alter table zaqoota_feedback.settings enable row level security;
alter table zaqoota_feedback.responses enable row level security;
revoke all on all tables in schema zaqoota_feedback from public, anon, authenticated;
create index feedback_recent on zaqoota_feedback.responses (restaurant_id, created_at desc, id desc);
create index feedback_submission_limit on zaqoota_feedback.responses (restaurant_id, submission_key, created_at desc);

create function zaqoota_feedback.require_owner(p_restaurant uuid)
returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (
    select 1 from public.restaurant_members
    where restaurant_id = p_restaurant and user_id = (select auth.uid()) and role::text = 'owner'
  ) then
    raise exception 'Restaurant owner access is required' using errcode = '42501';
  end if;
end;
$$;

create function public.feedback_available(p_code text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurants r
    join zaqoota_feedback.settings s on s.restaurant_id = r.id
    where r.public_code = p_code and r.is_published and s.enabled
  );
$$;

create function public.submit_menu_feedback(
  p_code text, p_request uuid, p_visit uuid, p_overall integer,
  p_food integer, p_service integer, p_cleanliness integer, p_value integer,
  p_comment text, p_table text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  restaurant uuid;
  google_url text;
  visit_key bytea;
  valid_table text;
  submitted_at timestamptz;
begin
  if p_request is null or p_visit is null or p_overall is null
    or exists (
      select 1 from unnest(array[p_overall, p_food, p_service, p_cleanliness, p_value]) as rating
      where rating not between 1 and 5
    )
    or char_length(p_comment) > 1000 then
    raise exception 'Rating or comment is invalid' using errcode = '22023';
  end if;

  select r.id, s.google_review_url into restaurant, google_url
  from public.restaurants r join zaqoota_feedback.settings s on s.restaurant_id = r.id
  where r.public_code = p_code and r.is_published and s.enabled
  for share of s;
  if not found then
    return jsonb_build_object('status', 'disabled');
  end if;

  -- Serialize the indexed limits and insert for this restaurant only.
  perform pg_advisory_xact_lock(hashtextextended('zaqoota_feedback:' || restaurant::text, 0));
  visit_key := sha256(convert_to(restaurant::text || ':' || p_visit::text, 'UTF8'));
  if exists (
    select 1 from zaqoota_feedback.responses
    where restaurant_id = restaurant and id = p_request and submission_key = visit_key
  ) then
    return jsonb_build_object('status', 'submitted', 'google_review_url', google_url);
  end if;

  submitted_at := clock_timestamp();
  if exists (
    select 1 from zaqoota_feedback.responses
    where restaurant_id = restaurant and submission_key = visit_key
      and created_at > submitted_at - interval '30 minutes'
  ) or exists (
    select 1 from zaqoota_feedback.responses
    where restaurant_id = restaurant and created_at > submitted_at - interval '1 minute'
    offset 59 limit 1
  ) then
    return jsonb_build_object('status', 'limited');
  end if;

  if char_length(p_table) between 1 and 80 then
    select t.label into valid_table from public.dining_tables t
    where t.restaurant_id = restaurant and (t.id::text = p_table or t.label = btrim(p_table))
    order by (t.id::text = p_table) desc, t.id limit 1;
  end if;

  insert into zaqoota_feedback.responses (
    restaurant_id, id, submission_key, overall, food, service, cleanliness, value, comment, table_label
  ) values (
    restaurant, p_request, visit_key, p_overall, p_food, p_service, p_cleanliness, p_value,
    nullif(btrim(p_comment), ''), valid_table
  ) on conflict (restaurant_id, id) do nothing;
  if not found then
    return jsonb_build_object('status', 'limited');
  end if;

  return jsonb_build_object('status', 'submitted', 'google_review_url', google_url);
end;
$$;

create function public.owner_feedback_settings(p_restaurant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform zaqoota_feedback.require_owner(p_restaurant);
  return coalesce((
    select jsonb_build_object('enabled', enabled, 'google_review_url', google_review_url)
    from zaqoota_feedback.settings where restaurant_id = p_restaurant
  ), '{"enabled":false,"google_review_url":null}'::jsonb);
end;
$$;

create function public.save_owner_feedback_settings(p_restaurant uuid, p_enabled boolean, p_google_url text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  review_url text := nullif(btrim(p_google_url), '');
begin
  perform zaqoota_feedback.require_owner(p_restaurant);
  if p_enabled is null or char_length(review_url) > 500
    or review_url !~ '^https://(g[.]page/r/[A-Za-z0-9_-]+/review|search[.]google[.]com/local/writereview[?]placeid=[A-Za-z0-9_-]+)$' then
    raise exception 'Enter a direct Google review link' using errcode = '22023';
  end if;

  insert into zaqoota_feedback.settings (restaurant_id, enabled, google_review_url)
  values (p_restaurant, p_enabled, review_url)
  on conflict (restaurant_id) do update set enabled = excluded.enabled, google_review_url = excluded.google_review_url;
end;
$$;

create function public.owner_feedback_report(
  p_restaurant uuid, p_days integer, p_rating integer, p_archived boolean, p_offset integer
)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform zaqoota_feedback.require_owner(p_restaurant);
  if p_days is null or p_days not in (7, 30, 90) or p_archived is null
    or p_offset is null or p_offset < 0 or (p_rating is not null and p_rating not between 1 and 5) then
    raise exception 'Invalid feedback filter' using errcode = '22023';
  end if;

  return (
    with stats as (
      select count(*) as total, round(avg(overall), 2) as overall,
        round(avg(food), 2) as food, round(avg(service), 2) as service,
        round(avg(cleanliness), 2) as cleanliness, round(avg(value), 2) as value,
        array[count(*) filter (where overall = 1), count(*) filter (where overall = 2),
          count(*) filter (where overall = 3), count(*) filter (where overall = 4),
          count(*) filter (where overall = 5)] as distribution
      from zaqoota_feedback.responses
      where restaurant_id = p_restaurant and created_at >= now() - make_interval(days => p_days)
        and (archived_at is not null) = p_archived and (p_rating is null or overall = p_rating)
    ), page as (
      select id, overall, food, service, cleanliness, value, comment, table_label, created_at, reviewed_at, archived_at
      from zaqoota_feedback.responses
      where restaurant_id = p_restaurant and created_at >= now() - make_interval(days => p_days)
        and (archived_at is not null) = p_archived and (p_rating is null or overall = p_rating)
      order by created_at desc, id desc offset p_offset limit 20
    )
    select to_jsonb(stats) || jsonb_build_object('rows', coalesce((
      select jsonb_agg(to_jsonb(page) order by created_at desc, id desc) from page
    ), '[]'::jsonb)) from stats
  );
end;
$$;

create function public.update_owner_feedback(p_restaurant uuid, p_feedback uuid, p_action text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform zaqoota_feedback.require_owner(p_restaurant);
  if p_action is null or p_action not in ('review', 'unread', 'archive', 'restore') then
    raise exception 'Invalid feedback action' using errcode = '22023';
  end if;
  update zaqoota_feedback.responses set
    reviewed_at = case p_action when 'review' then coalesce(reviewed_at, now()) when 'unread' then null else reviewed_at end,
    archived_at = case p_action when 'archive' then coalesce(archived_at, now()) when 'restore' then null else archived_at end
  where restaurant_id = p_restaurant and id = p_feedback;
  return found;
end;
$$;

revoke all on function zaqoota_feedback.require_owner(uuid) from public, anon, authenticated;
revoke all on function public.feedback_available(text),
  public.submit_menu_feedback(text, uuid, uuid, integer, integer, integer, integer, integer, text, text),
  public.owner_feedback_settings(uuid), public.save_owner_feedback_settings(uuid, boolean, text),
  public.owner_feedback_report(uuid, integer, integer, boolean, integer),
  public.update_owner_feedback(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.feedback_available(text),
  public.submit_menu_feedback(text, uuid, uuid, integer, integer, integer, integer, integer, text, text) to anon, authenticated;
grant execute on function public.owner_feedback_settings(uuid), public.save_owner_feedback_settings(uuid, boolean, text),
  public.owner_feedback_report(uuid, integer, integer, boolean, integer),
  public.update_owner_feedback(uuid, uuid, text) to authenticated;
