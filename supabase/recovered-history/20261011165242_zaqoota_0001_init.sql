-- Zaqoota 0001_init

create table public.restaurants (
  id                  uuid primary key default gen_random_uuid(),
  public_code         text not null unique
                        default substr(md5(random()::text || clock_timestamp()::text), 1, 8),
  slug                text not null unique,
  name                text not null,
  logo_path           text,
  currency            text not null default 'PKR',
  is_published        boolean not null default false,
  model_quota_monthly int not null default 20 check (model_quota_monthly >= 0),
  created_at          timestamptz not null default now()
);

create table public.restaurant_members (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  role          text not null default 'owner' check (role in ('owner','staff')),
  primary key (restaurant_id, user_id)
);

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.dining_tables (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  label         text not null,
  created_at    timestamptz not null default now(),
  unique (restaurant_id, label)
);

create table public.categories (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name          text not null,
  sort_order    int  not null default 0,
  created_at    timestamptz not null default now()
);

create table public.menu_items (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id   uuid references public.categories(id) on delete set null,
  name          text not null,
  description   text,
  price         numeric(10,2) not null check (price >= 0),
  is_available  boolean not null default true,
  sort_order    int  not null default 0,
  poster_path   text,
  model_status  text not null default 'none'
                  check (model_status in ('none','processing','pending_review','approved','failed')),
  active_model_id uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.item_photos (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  item_id       uuid not null references public.menu_items(id) on delete cascade,
  storage_path  text not null,
  sort_order    int  not null default 0,
  created_at    timestamptz not null default now()
);

create table public.model_jobs (
  id               uuid primary key default gen_random_uuid(),
  restaurant_id    uuid not null references public.restaurants(id) on delete cascade,
  item_id          uuid not null references public.menu_items(id) on delete cascade,
  provider         text not null default 'hyper3d',
  provider_task_id text,
  provider_job_key text,
  status           text not null default 'queued'
                     check (status in ('queued','submitted','processing','succeeded','failed')),
  attempt          int  not null default 1,
  error            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  finished_at      timestamptz
);
create unique index one_live_job_per_item
  on public.model_jobs (item_id)
  where status in ('queued','submitted','processing');

create table public.models (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  item_id       uuid not null references public.menu_items(id) on delete cascade,
  job_id        uuid references public.model_jobs(id) on delete set null,
  glb_path      text not null,
  usdz_path     text,
  size_bytes    bigint,
  version       int  not null default 1,
  review_status text not null default 'pending'
                  check (review_status in ('pending','approved','rejected')),
  created_at    timestamptz not null default now()
);

alter table public.menu_items
  add constraint menu_items_active_model_fk
  foreign key (active_model_id) references public.models(id) on delete set null;

create table public.menu_events (
  id            bigint generated always as identity primary key,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id      uuid references public.dining_tables(id) on delete set null,
  item_id       uuid references public.menu_items(id) on delete set null,
  event_type    text not null
                  check (event_type in ('menu_open','item_view','ar_start','ar_failed')),
  created_at    timestamptz not null default now()
);

create index on public.restaurant_members (user_id);
create index on public.dining_tables (restaurant_id);
create index on public.categories (restaurant_id, sort_order);
create index on public.menu_items (restaurant_id, sort_order);
create index on public.item_photos (item_id);
create index on public.model_jobs (restaurant_id, created_at desc);
create index on public.models (item_id);
create index on public.menu_events (restaurant_id, created_at desc);

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create trigger menu_items_touch before update on public.menu_items
  for each row execute function public.touch_updated_at();
create trigger model_jobs_touch before update on public.model_jobs
  for each row execute function public.touch_updated_at();

create or replace function public.is_member(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = rid and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.platform_admins a where a.user_id = (select auth.uid())
  );
$$;

alter table public.restaurants        enable row level security;
alter table public.restaurant_members enable row level security;
alter table public.platform_admins    enable row level security;
alter table public.dining_tables      enable row level security;
alter table public.categories         enable row level security;
alter table public.menu_items         enable row level security;
alter table public.item_photos        enable row level security;
alter table public.model_jobs         enable row level security;
alter table public.models             enable row level security;
alter table public.menu_events        enable row level security;

create policy restaurants_read on public.restaurants for select to authenticated
  using (public.is_member(id) or public.is_admin());
create policy restaurants_update on public.restaurants for update to authenticated
  using (public.is_member(id)) with check (public.is_member(id));

create policy members_read on public.restaurant_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy tables_all on public.dining_tables for all to authenticated
  using (public.is_member(restaurant_id)) with check (public.is_member(restaurant_id));
create policy categories_all on public.categories for all to authenticated
  using (public.is_member(restaurant_id)) with check (public.is_member(restaurant_id));
create policy items_all on public.menu_items for all to authenticated
  using (public.is_member(restaurant_id)) with check (public.is_member(restaurant_id));
create policy photos_all on public.item_photos for all to authenticated
  using (public.is_member(restaurant_id)) with check (public.is_member(restaurant_id));

create policy jobs_read on public.model_jobs for select to authenticated
  using (public.is_member(restaurant_id) or public.is_admin());
create policy models_read on public.models for select to authenticated
  using (public.is_member(restaurant_id) or public.is_admin());
create policy events_read on public.menu_events for select to authenticated
  using (public.is_member(restaurant_id) or public.is_admin());

create or replace function public.create_restaurant(p_name text, p_slug text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare rid uuid;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  insert into public.restaurants (name, slug) values (p_name, p_slug) returning id into rid;
  insert into public.restaurant_members (restaurant_id, user_id, role)
    values (rid, (select auth.uid()), 'owner');
  return rid;
end $$;

create or replace function public.review_model(p_model_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.models;
begin
  select * into m from public.models where id = p_model_id;
  if m.id is null or not public.is_member(m.restaurant_id) then
    raise exception 'not allowed';
  end if;
  if p_approve then
    update public.models set review_status = 'approved' where id = m.id;
    update public.models set review_status = 'rejected'
      where item_id = m.item_id and id <> m.id and review_status = 'approved';
    update public.menu_items set active_model_id = m.id, model_status = 'approved'
      where id = m.item_id;
  else
    update public.models set review_status = 'rejected' where id = m.id;
    update public.menu_items set model_status = 'failed'
      where id = m.item_id and active_model_id is distinct from m.id;
  end if;
end $$;

create or replace function public.get_public_menu(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'restaurant', jsonb_build_object(
        'name', r.name, 'logo_path', r.logo_path, 'currency', r.currency),
    'categories', coalesce((
        select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.sort_order)
        from public.categories c where c.restaurant_id = r.id), '[]'::jsonb),
    'items', coalesce((
        select jsonb_agg(jsonb_build_object(
            'id', i.id, 'category_id', i.category_id, 'name', i.name,
            'description', i.description, 'price', i.price,
            'poster_path', i.poster_path,
            'glb_path', m.glb_path, 'usdz_path', m.usdz_path) order by i.sort_order)
        from public.menu_items i
        left join public.models m
               on m.id = i.active_model_id and m.review_status = 'approved'
        where i.restaurant_id = r.id and i.is_available), '[]'::jsonb)
  )
  from public.restaurants r
  where r.public_code = p_code and r.is_published;
$$;

create or replace function public.log_event(
  p_code text, p_event text, p_table uuid default null, p_item uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare rid uuid;
begin
  select id into rid from public.restaurants where public_code = p_code and is_published;
  if rid is null then return; end if;
  insert into public.menu_events (restaurant_id, table_id, item_id, event_type)
  values (
    rid,
    (select id from public.dining_tables where id = p_table and restaurant_id = rid),
    (select id from public.menu_items   where id = p_item  and restaurant_id = rid),
    p_event);
end $$;

revoke execute on function public.create_restaurant(text, text) from public, anon;
revoke execute on function public.review_model(uuid, boolean)   from public, anon;
grant  execute on function public.create_restaurant(text, text) to authenticated;
grant  execute on function public.review_model(uuid, boolean)   to authenticated;
grant  execute on function public.get_public_menu(text)         to anon, authenticated;
grant  execute on function public.log_event(text, text, uuid, uuid) to anon, authenticated;

insert into storage.buckets (id, name, public) values
  ('item-photos', 'item-photos', false),
  ('models',      'models',      true),
  ('branding',    'branding',    true)
on conflict (id) do nothing;

create policy item_photos_members on storage.objects for all to authenticated
  using (bucket_id = 'item-photos'
         and public.is_member(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'item-photos'
         and public.is_member(((storage.foldername(name))[1])::uuid));

create policy branding_members_write on storage.objects for all to authenticated
  using (bucket_id = 'branding'
         and public.is_member(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'branding'
         and public.is_member(((storage.foldername(name))[1])::uuid));
