-- Dormant development candidate. Existing restaurant feedback opt-in is unchanged.
begin;
set local lock_timeout='5s';
alter table zaqoota_feedback.responses
 add column dining_session_id uuid,
 add column waiter_user_id uuid,
 add column waiter_rating smallint check (waiter_rating is null or waiter_rating between 1 and 5),
 add constraint feedback_visit_matches_venue foreign key(dining_session_id,restaurant_id)
   references zaqoota_orders.dining_sessions(id,restaurant_id) on delete restrict,
 add constraint feedback_waiter_only_for_verified_visit
   check((waiter_rating is null and waiter_user_id is null) or
     (waiter_rating is not null and waiter_user_id is not null and dining_session_id is not null));
create unique index feedback_one_verified_response_per_visit
 on zaqoota_feedback.responses(restaurant_id,dining_session_id) where dining_session_id is not null;

do $existing$
declare sub regprocedure:='public.submit_menu_feedback(text,uuid,uuid,integer,integer,integer,integer,integer,text,text)'::regprocedure;
 report regprocedure:='public.owner_feedback_report(uuid,integer,integer,boolean,integer)'::regprocedure;
 original text; updated text;
 table_anchor constant text:='  insert into zaqoota_feedback.responses (';
 report_anchor constant text:='comment, table_label, created_at, reviewed_at, archived_at';
begin
 original:=pg_catalog.pg_get_functiondef(sub);
 if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(original,'UTF8')),'hex') is distinct from
 '2cfff2711826b28f3c57449953cc52c0ef47662c3e47debeab118ecef842db8b' then raise exception 'Feedback submission baseline changed'; end if;
 updated:=replace(original,table_anchor,$tablefix$  if valid_table is null and char_length(p_table) between 1 and 64 then
    select t.table_key into valid_table from zaqoota_service.active_tables t
    where t.restaurant_id=restaurant and t.table_key=btrim(p_table);
  end if;

  insert into zaqoota_feedback.responses ($tablefix$);
 if updated=original then raise exception 'Feedback QR-table insertion point changed'; end if;
 execute updated;
 if pg_catalog.pg_get_functiondef(sub) is distinct from updated then raise exception 'Feedback table fallback could not be verified'; end if;

 original:=pg_catalog.pg_get_functiondef(report);
 if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(original,'UTF8')),'hex') is distinct from
 'ccf845016ed42e5e3f66c07e073ad2f5f9c63ae1f61a63819cb0bae95bdd232b' then raise exception 'Owner feedback report baseline changed'; end if;
 updated:=replace(original,report_anchor,$reportfix$comment, table_label, created_at, reviewed_at, archived_at, waiter_rating,
        case when waiter_rating is not null then (select s.display_name from zaqoota_service.staff s
          where s.restaurant_id=p_restaurant and s.user_id=responses.waiter_user_id) end as waiter_display_name$reportfix$);
 if updated=original then raise exception 'Feedback report insertion point changed'; end if;
 updated:=replace(updated,'), page as (',$summaries$), waiter_stats as (
      select encode(sha256(convert_to(f.restaurant_id::text||':'||f.waiter_user_id::text,'UTF8')),'hex') as waiter_key,
        coalesce(s.display_name,'Waiter not on roster') as display_name,
        count(*) as rating_count,round(avg(f.waiter_rating),2) as average
      from zaqoota_feedback.responses f
      left join zaqoota_service.staff s on s.restaurant_id=f.restaurant_id and s.user_id=f.waiter_user_id
      where f.restaurant_id=p_restaurant and f.created_at>=now()-make_interval(days=>p_days)
        and (f.archived_at is not null)=p_archived and (p_rating is null or f.overall=p_rating)
        and f.waiter_rating is not null
      group by f.restaurant_id,f.waiter_user_id,s.display_name
    ), page as ($summaries$);
 updated:=replace(updated,') from stats',$result$) || jsonb_build_object('waiter_ratings',coalesce((
      select jsonb_agg(to_jsonb(waiter_stats) order by display_name,waiter_key) from waiter_stats
    ),'[]'::jsonb)) from stats$result$);
 if position('waiter_ratings' in updated)=0 then raise exception 'Feedback waiter summary insertion point changed'; end if;
 execute updated;
 if pg_catalog.pg_get_functiondef(report) is distinct from updated then raise exception 'Feedback waiter rating report could not be verified'; end if;
end;
$existing$;

-- Reuse the order's already-scoped visit proof. Do not take a waiter ID from the guest.
create function zaqoota_feedback.scoped_feedback_visit(p_code text,p_table text,p_order_access uuid)
returns table(venue uuid,visit uuid,waiter uuid) language plpgsql stable set search_path='' as $context$
declare access jsonb; sid uuid;
begin
 if not public.feedback_available(p_code) or p_order_access is null then return; end if;
 access:=public.get_customer_table_order(p_code,p_table,p_order_access);
 if access->>'session_status' is distinct from 'closed' then return; end if;
 sid:=(access->>'session_id')::uuid;
 return query
 select s.restaurant_id,s.id,case when facts.known=facts.served and facts.actors=1 and exists (
   select 1 from zaqoota_service.staff st where st.restaurant_id=s.restaurant_id and st.role='waiter'
   and st.user_id=facts.candidate
 ) then facts.candidate end
 from zaqoota_orders.dining_sessions s
 cross join lateral (
   select count(*) served,count(b.served_by) known,count(distinct b.served_by) actors,
     (array_agg(distinct b.served_by))[1] candidate
   from zaqoota_orders.order_batches b where b.session_id=s.id and b.restaurant_id=s.restaurant_id and b.status='served'
 ) facts
 where s.id=sid and s.closed_at>statement_timestamp()-interval '24 hours' and facts.served>0;
end;
$context$;
revoke all on function zaqoota_feedback.scoped_feedback_visit(text,text,uuid) from public,anon,authenticated,service_role;

create function public.foodlantern_feedback_visit(p_code text,p_table text,p_order_access uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $info$
declare ctx record;
begin
 select * into ctx from zaqoota_feedback.scoped_feedback_visit(p_code,p_table,p_order_access);
 if not found then return jsonb_build_object('status','unavailable'); end if;
 return jsonb_build_object('status','ready','visit_key',ctx.visit,'waiter_rating_available',ctx.waiter is not null,
   'already_sent',exists(select 1 from zaqoota_feedback.responses f where f.restaurant_id=ctx.venue and f.dining_session_id=ctx.visit));
end;
$info$;

create function public.foodlantern_submit_visit_feedback(
 p_code text,p_table text,p_order_access uuid,p_request uuid,p_overall integer,
 p_food integer,p_service integer,p_cleanliness integer,p_value integer,p_comment text,p_waiter_rating integer
)
returns jsonb language plpgsql security definer set search_path='' as $submit$
declare ctx record; prior uuid; response jsonb;
begin
 if not public.feedback_available(p_code) then return jsonb_build_object('status','disabled'); end if;
 select * into ctx from zaqoota_feedback.scoped_feedback_visit(p_code,p_table,p_order_access);
 if not found then return jsonb_build_object('status','visit_unavailable'); end if;
 if p_waiter_rating is not null and (p_waiter_rating not between 1 and 5 or ctx.waiter is null)
 then return jsonb_build_object('status','waiter_unavailable'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('zaqoota_feedback:'||ctx.venue::text,0));
 select f.id into prior from zaqoota_feedback.responses f where f.restaurant_id=ctx.venue and f.dining_session_id=ctx.visit;
 if found and prior<>p_request then return jsonb_build_object('status','already_sent'); end if;
 response:=public.submit_menu_feedback(p_code,p_request,ctx.visit,p_overall,p_food,p_service,p_cleanliness,p_value,p_comment,p_table);
 if response->>'status'='submitted' and prior is null then
   update zaqoota_feedback.responses f
    set dining_session_id=ctx.visit,waiter_rating=p_waiter_rating,
        waiter_user_id=case when p_waiter_rating is not null then ctx.waiter end
   where f.restaurant_id=ctx.venue and f.id=p_request and f.dining_session_id is null;
   if not found then raise exception 'Feedback result could not be linked to the verified visit' using errcode='23514'; end if;
 end if;
 return response;
end;
$submit$;
revoke all on function public.foodlantern_feedback_visit(text,text,uuid),
 public.foodlantern_submit_visit_feedback(text,text,uuid,uuid,integer,integer,integer,integer,integer,text,integer)
 from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_feedback_visit(text,text,uuid),
 public.foodlantern_submit_visit_feedback(text,text,uuid,uuid,integer,integer,integer,integer,integer,text,integer)
 to anon,authenticated;
-- Individual waiters see their own non-archived aggregate, never source feedback or staff identifiers.
create index feedback_waiter_recent on zaqoota_feedback.responses(restaurant_id,waiter_user_id,created_at desc)
 where waiter_rating is not null and archived_at is null;
create function public.foodlantern_my_waiter_ratings(p_restaurant uuid,p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path='' as $self$
declare caller uuid:=auth.uid();
begin
 if caller is null or not exists(
   select 1 from zaqoota_service.staff s where s.restaurant_id=p_restaurant and s.user_id=caller and s.role='waiter'
 ) then raise exception 'Waiter access required' using errcode='42501'; end if;
 if p_days is null or p_days not in (30,90) then
   raise exception 'Choose the last 30 or 90 days' using errcode='22023';
 end if;
 return (
   select jsonb_build_object('rating_count',count(*),'average',round(avg(f.waiter_rating),2))
   from zaqoota_feedback.responses f
   where f.restaurant_id=p_restaurant and f.waiter_user_id=caller
     and f.waiter_rating is not null and f.archived_at is null
     and f.created_at >= statement_timestamp()-make_interval(days=>p_days)
 );
end;
$self$;
revoke all on function public.foodlantern_my_waiter_ratings(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.foodlantern_my_waiter_ratings(uuid,integer) to authenticated;
commit;
