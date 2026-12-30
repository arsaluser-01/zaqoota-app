-- The owner app saves 'zaqoota_first' for Co-Branded 3D, but the original rule never allowed it.
begin;
set local lock_timeout = '3s';
alter table public.restaurants drop constraint restaurants_branding_mode_check;
alter table public.restaurants add constraint restaurants_branding_mode_check
  check (branding_mode in ('restaurant_first', 'zaqoota_first', 'promotion_first', 'combined'));
commit;
