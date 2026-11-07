-- Preserve all pre-existing data. Retention applies only to events/counters
-- created after this boundary; legacy data needs a separate archive decision.
create schema zaqoota_analytics;
create table zaqoota_analytics.retention_boundary (
  singleton boolean primary key default true check (singleton),
  last_existing_event_id bigint not null,
  last_existing_minute timestamptz not null
);
insert into zaqoota_analytics.retention_boundary
select true, coalesce(max(id),0), date_trunc('minute', now()) from public.menu_events;
create table zaqoota_analytics.event_limits (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  minute_bucket timestamptz not null,
  request_count integer not null,
  primary key (restaurant_id, minute_bucket)
);
alter table zaqoota_analytics.retention_boundary enable row level security;
alter table zaqoota_analytics.event_limits enable row level security;
create index event_limits_expiry on zaqoota_analytics.event_limits(minute_bucket);

-- Invoker privileges suffice: legitimate event RPCs insert as their definer;
-- direct client inserts remain denied by existing event-table RLS.
create function zaqoota_analytics.limit_event_inserts()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare v_count integer;
begin
  insert into zaqoota_analytics.event_limits(restaurant_id,minute_bucket,request_count)
  values(new.restaurant_id,date_trunc('minute',now()),1)
  on conflict (restaurant_id,minute_bucket) do update
  set request_count = zaqoota_analytics.event_limits.request_count + 1
  returning request_count into v_count;
  if v_count > 240 then return null; end if;
  return new;
end;
$$;
revoke execute on function zaqoota_analytics.limit_event_inserts() from public,anon,authenticated;
create trigger menu_events_basic_rate_limit before insert on public.menu_events
for each row execute function zaqoota_analytics.limit_event_inserts();

create function zaqoota_analytics.prune_analytics()
returns void language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.menu_events
  where id > (select last_existing_event_id from zaqoota_analytics.retention_boundary where singleton)
    and created_at < now() - interval '90 days';
  delete from public.gallery_request_limits
  where minute_bucket > (select last_existing_minute from zaqoota_analytics.retention_boundary where singleton)
    and minute_bucket < now() - interval '1 day';
  delete from zaqoota_analytics.event_limits where minute_bucket < now() - interval '2 minutes';
end;
$$;
revoke execute on function zaqoota_analytics.prune_analytics() from public,anon,authenticated;
grant usage on schema zaqoota_analytics to service_role;
grant select on zaqoota_analytics.retention_boundary to service_role;
grant select,delete on zaqoota_analytics.event_limits to service_role;
grant execute on function zaqoota_analytics.prune_analytics() to service_role;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('zaqoota-analytics-maintenance','0 2 * * *',
  $job$select zaqoota_analytics.prune_analytics();
  delete from cron.job_run_details where jobid = (select jobid from cron.job where jobname='zaqoota-analytics-maintenance')
  and end_time < now() - interval '7 days';$job$);
