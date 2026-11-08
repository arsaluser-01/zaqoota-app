
begin;

alter table public.restaurants
  add column if not exists slogan text,
  add column if not exists cover_path text,
  add column if not exists branding_mode text not null default 'restaurant_first';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.restaurants'::regclass
      and conname = 'restaurants_branding_mode_check'
  ) then
    alter table public.restaurants
      add constraint restaurants_branding_mode_check
      check (branding_mode in ('restaurant_first', 'promotion_first', 'combined'));
  end if;
end $$;

alter table public.menu_items
  add column if not exists ingredients text[],
  add column if not exists preparation_time_minutes integer,
  add column if not exists portion_size text,
  add column if not exists is_archived boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.menu_items'::regclass
      and conname = 'menu_items_preparation_time_nonnegative'
  ) then
    alter table public.menu_items
      add constraint menu_items_preparation_time_nonnegative
      check (preparation_time_minutes is null or preparation_time_minutes > 0);
  end if;
end $$;

create unique index if not exists menu_items_restaurant_id_id_uq
  on public.menu_items (restaurant_id, id);

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  title text not null,
  subtitle text,
  image_path text,
  menu_item_id uuid,
  sort_order integer not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promotions_restaurant_item_fk
    foreign key (restaurant_id, menu_item_id)
    references public.menu_items (restaurant_id, id)
    on delete cascade,
  constraint promotions_content_check
    check (image_path is not null or menu_item_id is not null),
  constraint promotions_image_path_check
    check (image_path is null or (image_path !~ '(^/|(^|/)\.\.(?:/|$))'))
);

create index if not exists promotions_public_order_idx
  on public.promotions (restaurant_id, is_active, sort_order, created_at);

alter table public.promotions enable row level security;

revoke all on table public.promotions from public, anon, authenticated;
grant select, insert, update, delete on table public.promotions to authenticated;

drop policy if exists promotions_member_manage on public.promotions;
create policy promotions_member_manage
  on public.promotions
  for all
  to authenticated
  using (public.is_member(restaurant_id))
  with check (public.is_member(restaurant_id));

drop trigger if exists promotions_touch_updated_at on public.promotions;
create trigger promotions_touch_updated_at
  before update on public.promotions
  for each row execute function public.touch_updated_at();

create or replace function public.get_public_menu(p_code text)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object(
    'restaurant', jsonb_build_object(
      'name', r.name,
      'logo_path', r.logo_path,
      'currency', r.currency,
      'slogan', r.slogan,
      'cover_path', r.cover_path,
      'branding_mode', r.branding_mode
    ),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.sort_order)
      from public.categories c
      where c.restaurant_id = r.id
    ), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id,
        'category_id', i.category_id,
        'name', i.name,
        'description', i.description,
        'price', i.price,
        'poster_path', i.poster_path,
        'ingredients', i.ingredients,
        'preparation_time_minutes', i.preparation_time_minutes,
        'portion_size', i.portion_size,
        'glb_path', m.glb_path,
        'usdz_path', m.usdz_path,
        'photos', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', ip.id,
            'storage_path', ip.storage_path,
            'sort_order', ip.sort_order
          ) order by ip.sort_order, ip.created_at, ip.id)
          from public.item_photos ip
          where ip.item_id = i.id
            and ip.restaurant_id = r.id
        ), '[]'::jsonb)
      ) order by i.sort_order, i.created_at, i.id)
      from public.menu_items i
      left join public.models m
        on m.id = i.active_model_id
        and m.review_status = 'approved'
        and m.restaurant_id = i.restaurant_id
        and m.item_id = i.id
      where i.restaurant_id = r.id
        and i.is_available
        and not i.is_archived
    ), '[]'::jsonb),
    'promotions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'title', p.title,
        'subtitle', p.subtitle,
        'image_path', p.image_path,
        'menu_item_id', p.menu_item_id,
        'sort_order', p.sort_order
      ) order by p.sort_order, p.created_at, p.id)
      from public.promotions p
      left join public.menu_items pi
        on pi.id = p.menu_item_id
        and pi.restaurant_id = p.restaurant_id
      where p.restaurant_id = r.id
        and p.is_active
        and (p.menu_item_id is null or (pi.is_available and not pi.is_archived))
    ), '[]'::jsonb)
  )
  from public.restaurants r
  where r.public_code = p_code
    and r.is_published;
$function$;

commit;
