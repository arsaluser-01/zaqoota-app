-- Revised policy: requires separate approval before deployment.
-- Preserve all pre-existing rows; retain newly collected detail for 12 months.
create schema zaqoota_analytics;
create table zaqoota_analytics.retention_boundary (
 singleton boolean primary key default true check(singleton),
 last_existing_event_id bigint not null,
 last_existing_minute timestamptz not null
);
insert into zaqoota_analytics.retention_boundary
select true,coalesce(max(id),0),date_trunc('minute',now()) from public.menu_events;
create table zaqoota_analytics.settings (
 singleton boolean primary key default true check(singleton),
 events_per_restaurant_per_minute integer not null default 240
 check(events_per_restaurant_per_minute between 1 and 100000)
);
insert into zaqoota_analytics.settings(singleton) values(true);
create table zaqoota_analytics.event_limits (
 restaurant_id uuid not null references public.restaurants(id) on delete cascade,
 minute_bucket timestamptz not null, attempted_count bigint not null,
 primary key(restaurant_id,minute_bucket)
);
create index event_limits_expiry on zaqoota_analytics.event_limits(minute_bucket);
create table zaqoota_analytics.daily_event_summaries (
 restaurant_id uuid not null references public.restaurants(id) on delete cascade,
 day date not null,
 event_type text not null check(event_type in ('menu_open','item_view','ar_start','ar_failed')),
 recorded_events bigint not null default 0 check(recorded_events>=0),
 dropped_events bigint not null default 0 check(dropped_events>=0),
 primary key(restaurant_id,day,event_type)
);
-- Backfill without rewriting or deleting any pre-existing detail.
insert into zaqoota_analytics.daily_event_summaries(restaurant_id,day,event_type,recorded_events)
select restaurant_id,(created_at at time zone 'UTC')::date,event_type,count(*)
from public.menu_events group by restaurant_id,(created_at at time zone 'UTC')::date,event_type;
create view zaqoota_analytics.monthly_event_summaries with(security_invoker=true) as
select restaurant_id,date_trunc('month',day::timestamp)::date as month,event_type,
 sum(recorded_events) as recorded_events,sum(dropped_events) as dropped_events
from zaqoota_analytics.daily_event_summaries
group by restaurant_id,date_trunc('month',day::timestamp)::date,event_type;
alter table zaqoota_analytics.retention_boundary enable row level security;
alter table zaqoota_analytics.settings enable row level security;
alter table zaqoota_analytics.event_limits enable row level security;
alter table zaqoota_analytics.daily_event_summaries enable row level security;

-- Legitimate definer RPCs insert as their owner; direct client inserts stay
-- denied by existing event RLS. This invoker trigger adds no definer privilege.
create function zaqoota_analytics.limit_and_summarize_events()
returns trigger language plpgsql security invoker set search_path='' as $$
declare v_count bigint; v_limit integer; v_recorded bigint; v_dropped bigint;
begin
 if new.event_type not in ('menu_open','item_view','ar_start','ar_failed') then return null; end if;
 select events_per_restaurant_per_minute into strict v_limit from zaqoota_analytics.settings where singleton;
 insert into zaqoota_analytics.event_limits(restaurant_id,minute_bucket,attempted_count)
 values(new.restaurant_id,date_trunc('minute',now()),1)
 on conflict(restaurant_id,minute_bucket) do update
 set attempted_count=zaqoota_analytics.event_limits.attempted_count+1
 returning attempted_count into v_count;
 v_recorded:=case when v_count<=v_limit then 1 else 0 end;
 v_dropped:=case when v_count>v_limit then 1 else 0 end;
 insert into zaqoota_analytics.daily_event_summaries(restaurant_id,day,event_type,recorded_events,dropped_events)
 values(new.restaurant_id,(new.created_at at time zone 'UTC')::date,new.event_type,v_recorded,v_dropped)
 on conflict(restaurant_id,day,event_type) do update
 set recorded_events=zaqoota_analytics.daily_event_summaries.recorded_events+excluded.recorded_events,
 dropped_events=zaqoota_analytics.daily_event_summaries.dropped_events+excluded.dropped_events;
 if v_count>v_limit then return null; end if;
 return new;
end;
$$;
revoke execute on function zaqoota_analytics.limit_and_summarize_events() from public,anon,authenticated;
create trigger menu_events_basic_rate_limit before insert on public.menu_events
for each row execute function zaqoota_analytics.limit_and_summarize_events();

create function zaqoota_analytics.prune_analytics()
returns void language plpgsql security invoker set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('zaqoota-analytics-maintenance'));
 delete from public.menu_events
 where id>(select last_existing_event_id from zaqoota_analytics.retention_boundary where singleton)
 and created_at<now()-interval '12 months';
 delete from public.gallery_request_limits
 where minute_bucket>(select last_existing_minute from zaqoota_analytics.retention_boundary where singleton)
 and minute_bucket<now()-interval '24 hours';
 delete from zaqoota_analytics.event_limits where minute_bucket<now()-interval '24 hours';
 -- Persistent daily summaries and monthly rollups are deliberately not pruned.
end;
$$;
revoke execute on function zaqoota_analytics.prune_analytics() from public,anon,authenticated;
grant usage on schema zaqoota_analytics to service_role;
grant select on zaqoota_analytics.retention_boundary,zaqoota_analytics.settings,
 zaqoota_analytics.daily_event_summaries,zaqoota_analytics.monthly_event_summaries to service_role;
grant update(events_per_restaurant_per_minute) on zaqoota_analytics.settings to service_role;
grant select,delete on zaqoota_analytics.event_limits to service_role;
grant execute on function zaqoota_analytics.prune_analytics() to service_role;
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('zaqoota-analytics-maintenance','0 2 * * *',
 $job$select zaqoota_analytics.prune_analytics();
 delete from cron.job_run_details where jobid=(select jobid from cron.job where jobname='zaqoota-analytics-maintenance')
 and end_time<now()-interval '7 days';$job$);
