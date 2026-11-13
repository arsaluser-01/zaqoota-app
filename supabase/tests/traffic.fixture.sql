-- Minimal disposable fixture, never run on a hosted project.
create role anon;create role authenticated;create role service_role;
create schema zaqoota_analytics;create schema cron;
create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;
create table public.restaurants(id uuid primary key,public_code text,is_published boolean);
create table public.menu_items(id uuid primary key,restaurant_id uuid,is_available boolean,is_archived boolean);
create table public.dining_tables(id uuid primary key,restaurant_id uuid,label text);
create table public.menu_events(id bigserial,restaurant_id uuid,table_id uuid,item_id uuid,event_type text,table_label text,created_at timestamptz default now());
create table zaqoota_analytics.settings(singleton boolean,events_per_restaurant_per_minute integer);
insert into zaqoota_analytics.settings values(true,240);
create table zaqoota_analytics.event_limits(restaurant_id uuid,minute_bucket timestamptz,attempted_count bigint,primary key(restaurant_id,minute_bucket));
create table zaqoota_analytics.daily_event_summaries(restaurant_id uuid,day date,event_type text,recorded_events bigint,dropped_events bigint,primary key(restaurant_id,day,event_type));
create function public.log_event(text,text,uuid,uuid) returns void language plpgsql as $$begin return;end$$;
create function public.log_menu_event(text,text,text,uuid) returns void language plpgsql as $$begin return;end$$;

CREATE OR REPLACE FUNCTION zaqoota_analytics.limit_and_summarize_events()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$;

create trigger rate before insert on public.menu_events for each row execute function zaqoota_analytics.limit_and_summarize_events();
