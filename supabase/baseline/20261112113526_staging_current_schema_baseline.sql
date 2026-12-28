-- STAGING ONLY: current schema, no production records or historical rehearsals.
BEGIN;
CREATE SCHEMA zaqoota_analytics;
REVOKE ALL ON SCHEMA zaqoota_analytics FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA zaqoota_analytics TO service_role;
REVOKE CREATE ON SCHEMA public FROM PUBLIC,anon,authenticated;
CREATE TABLE "public"."restaurant_members" (
"restaurant_id" uuid NOT NULL,
"user_id" uuid NOT NULL,
"role" text DEFAULT 'owner'::text NOT NULL
);
ALTER TABLE "public"."restaurant_members" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."restaurant_members" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "public"."platform_admins" (
"user_id" uuid NOT NULL
);
ALTER TABLE "public"."platform_admins" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."platform_admins" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "public"."dining_tables" (
"id" uuid DEFAULT gen_random_uuid() NOT NULL,
"restaurant_id" uuid NOT NULL,
"label" text NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."dining_tables" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."dining_tables" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "public"."categories" (
"id" uuid DEFAULT gen_random_uuid() NOT NULL,
"restaurant_id" uuid NOT NULL,
"name" text NOT NULL,
"sort_order" integer DEFAULT 0 NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."categories" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."categories" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "public"."restaurants" (
"id" uuid DEFAULT gen_random_uuid() NOT NULL,
"public_code" text DEFAULT substr(md5(((random())::text || (clock_timestamp())::text)), 1, 8) NOT NULL,
"slug" text NOT NULL,
"name" text NOT NULL,
"logo_path" text,
"currency" text DEFAULT 'PKR'::text NOT NULL,
"is_published" boolean DEFAULT false NOT NULL,
"model_quota_monthly" integer DEFAULT 20 NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"slogan" text,
"cover_path" text,
"branding_mode" text DEFAULT 'restaurant_first'::text NOT NULL
);
ALTER TABLE "public"."restaurants" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."restaurants" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "zaqoota_analytics"."retention_boundary" (
"singleton" boolean DEFAULT true NOT NULL,
"last_existing_event_id" bigint NOT NULL,
"last_existing_minute" timestamp with time zone NOT NULL
);
ALTER TABLE "zaqoota_analytics"."retention_boundary" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "zaqoota_analytics"."retention_boundary" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "zaqoota_analytics"."settings" (
"singleton" boolean DEFAULT true NOT NULL,
"events_per_restaurant_per_minute" integer DEFAULT 240 NOT NULL
);
ALTER TABLE "zaqoota_analytics"."settings" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "zaqoota_analytics"."settings" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "zaqoota_analytics"."daily_event_summaries" (
"restaurant_id" uuid NOT NULL,
"day" date NOT NULL,
"event_type" text NOT NULL,
"recorded_events" bigint DEFAULT 0 NOT NULL,
"dropped_events" bigint DEFAULT 0 NOT NULL
);
ALTER TABLE "zaqoota_analytics"."daily_event_summaries" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "zaqoota_analytics"."daily_event_summaries" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "zaqoota_analytics"."event_limits" (
"restaurant_id" uuid NOT NULL,
"minute_bucket" timestamp with time zone NOT NULL,
"attempted_count" bigint NOT NULL
);
ALTER TABLE "zaqoota_analytics"."event_limits" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "zaqoota_analytics"."event_limits" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "public"."menu_items" (
"id" uuid DEFAULT gen_random_uuid() NOT NULL,
"restaurant_id" uuid NOT NULL,
"category_id" uuid,
"name" text NOT NULL,
"description" text,
"price" numeric(10,2) NOT NULL,
"is_available" boolean DEFAULT true NOT NULL,
"sort_order" integer DEFAULT 0 NOT NULL,
"poster_path" text,
"model_status" text DEFAULT 'none'::text NOT NULL,
"active_model_id" uuid,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"ingredients" text[],
"preparation_time_minutes" integer,
"portion_size" text,
"is_archived" boolean DEFAULT false NOT NULL
);
ALTER TABLE "public"."menu_items" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."menu_items" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "public"."item_photos" (
"id" uuid DEFAULT gen_random_uuid() NOT NULL,
"restaurant_id" uuid NOT NULL,
"item_id" uuid NOT NULL,
"storage_path" text NOT NULL,
"sort_order" integer DEFAULT 0 NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."item_photos" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."item_photos" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "public"."model_jobs" (
"id" uuid DEFAULT gen_random_uuid() NOT NULL,
"restaurant_id" uuid NOT NULL,
"item_id" uuid NOT NULL,
"provider" text DEFAULT 'hyper3d'::text NOT NULL,
"provider_task_id" text,
"provider_job_key" text,
"status" text DEFAULT 'queued'::text NOT NULL,
"attempt" integer DEFAULT 1 NOT NULL,
"error" text,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
"finished_at" timestamp with time zone
);
ALTER TABLE "public"."model_jobs" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."model_jobs" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "public"."models" (
"id" uuid DEFAULT gen_random_uuid() NOT NULL,
"restaurant_id" uuid NOT NULL,
"item_id" uuid NOT NULL,
"job_id" uuid,
"glb_path" text NOT NULL,
"usdz_path" text,
"size_bytes" bigint,
"version" integer DEFAULT 1 NOT NULL,
"review_status" text DEFAULT 'pending'::text NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."models" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."models" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "public"."gallery_request_limits" (
"client_hash" text NOT NULL,
"minute_bucket" timestamp with time zone NOT NULL,
"request_count" integer DEFAULT 0 NOT NULL
);
ALTER TABLE "public"."gallery_request_limits" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."gallery_request_limits" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "public"."menu_events" (
"id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
"restaurant_id" uuid NOT NULL,
"table_id" uuid,
"item_id" uuid,
"event_type" text NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"table_label" text
);
ALTER TABLE "public"."menu_events" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."menu_events" FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE "public"."promotions" (
"id" uuid DEFAULT gen_random_uuid() NOT NULL,
"restaurant_id" uuid NOT NULL,
"title" text NOT NULL,
"subtitle" text,
"image_path" text,
"menu_item_id" uuid,
"sort_order" integer DEFAULT 0 NOT NULL,
"is_active" boolean DEFAULT false NOT NULL,
"created_at" timestamp with time zone DEFAULT now() NOT NULL,
"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."promotions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."promotions" FROM PUBLIC,anon,authenticated,service_role;
ALTER TABLE "public"."restaurants" ADD CONSTRAINT "restaurants_model_quota_monthly_check" CHECK ((model_quota_monthly >= 0));
ALTER TABLE "public"."restaurants" ADD CONSTRAINT "restaurants_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."restaurants" ADD CONSTRAINT "restaurants_public_code_key" UNIQUE (public_code);
ALTER TABLE "public"."restaurants" ADD CONSTRAINT "restaurants_slug_key" UNIQUE (slug);
ALTER TABLE "public"."restaurant_members" ADD CONSTRAINT "restaurant_members_role_check" CHECK ((role = ANY (ARRAY['owner'::text, 'staff'::text])));
ALTER TABLE "public"."restaurant_members" ADD CONSTRAINT "restaurant_members_pkey" PRIMARY KEY (restaurant_id, user_id);
ALTER TABLE "public"."platform_admins" ADD CONSTRAINT "platform_admins_pkey" PRIMARY KEY (user_id);
ALTER TABLE "public"."dining_tables" ADD CONSTRAINT "dining_tables_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."dining_tables" ADD CONSTRAINT "dining_tables_restaurant_id_label_key" UNIQUE (restaurant_id, label);
ALTER TABLE "public"."categories" ADD CONSTRAINT "categories_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."menu_items" ADD CONSTRAINT "menu_items_price_check" CHECK ((price >= (0)::numeric));
ALTER TABLE "public"."menu_items" ADD CONSTRAINT "menu_items_model_status_check" CHECK ((model_status = ANY (ARRAY['none'::text, 'processing'::text, 'pending_review'::text, 'approved'::text, 'failed'::text])));
ALTER TABLE "public"."menu_items" ADD CONSTRAINT "menu_items_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."item_photos" ADD CONSTRAINT "item_photos_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."model_jobs" ADD CONSTRAINT "model_jobs_status_check" CHECK ((status = ANY (ARRAY['queued'::text, 'submitted'::text, 'processing'::text, 'succeeded'::text, 'failed'::text])));
ALTER TABLE "public"."model_jobs" ADD CONSTRAINT "model_jobs_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."models" ADD CONSTRAINT "models_review_status_check" CHECK ((review_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])));
ALTER TABLE "public"."models" ADD CONSTRAINT "models_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."menu_events" ADD CONSTRAINT "menu_events_event_type_check" CHECK ((event_type = ANY (ARRAY['menu_open'::text, 'item_view'::text, 'ar_start'::text, 'ar_failed'::text])));
ALTER TABLE "public"."menu_events" ADD CONSTRAINT "menu_events_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."gallery_request_limits" ADD CONSTRAINT "gallery_request_limits_pkey" PRIMARY KEY (client_hash, minute_bucket);
ALTER TABLE "public"."categories" ADD CONSTRAINT "zaqoota_categories_tenant_key" UNIQUE (restaurant_id, id);
ALTER TABLE "public"."menu_items" ADD CONSTRAINT "zaqoota_items_tenant_key" UNIQUE (restaurant_id, id);
ALTER TABLE "public"."model_jobs" ADD CONSTRAINT "zaqoota_jobs_tenant_item_key" UNIQUE (restaurant_id, item_id, id);
ALTER TABLE "public"."models" ADD CONSTRAINT "zaqoota_models_tenant_item_key" UNIQUE (restaurant_id, item_id, id);
ALTER TABLE "public"."menu_items" ADD CONSTRAINT "zaqoota_poster_scoped" CHECK (((poster_path IS NULL) OR (("left"(poster_path, length(((((restaurant_id)::text || '/'::text) || (id)::text) || '/'::text))) = ((((restaurant_id)::text || '/'::text) || (id)::text) || '/'::text)) AND (POSITION(('..'::text) IN (poster_path)) = 0))));
ALTER TABLE "public"."item_photos" ADD CONSTRAINT "zaqoota_photo_scoped" CHECK ((("left"(storage_path, length(((((restaurant_id)::text || '/'::text) || (item_id)::text) || '/'::text))) = ((((restaurant_id)::text || '/'::text) || (item_id)::text) || '/'::text)) AND (POSITION(('..'::text) IN (storage_path)) = 0)));
ALTER TABLE "public"."models" ADD CONSTRAINT "zaqoota_model_paths_scoped" CHECK ((("left"(glb_path, length(((((restaurant_id)::text || '/'::text) || (item_id)::text) || '/'::text))) = ((((restaurant_id)::text || '/'::text) || (item_id)::text) || '/'::text)) AND (POSITION(('..'::text) IN (glb_path)) = 0) AND ((usdz_path IS NULL) OR (("left"(usdz_path, length(((((restaurant_id)::text || '/'::text) || (item_id)::text) || '/'::text))) = ((((restaurant_id)::text || '/'::text) || (item_id)::text) || '/'::text)) AND (POSITION(('..'::text) IN (usdz_path)) = 0)))));
ALTER TABLE "public"."restaurants" ADD CONSTRAINT "restaurants_branding_mode_check" CHECK ((branding_mode = ANY (ARRAY['restaurant_first'::text, 'promotion_first'::text, 'combined'::text])));
ALTER TABLE "public"."menu_items" ADD CONSTRAINT "menu_items_preparation_time_nonnegative" CHECK (((preparation_time_minutes IS NULL) OR (preparation_time_minutes > 0)));
ALTER TABLE "public"."promotions" ADD CONSTRAINT "promotions_content_check" CHECK (((image_path IS NOT NULL) OR (menu_item_id IS NOT NULL)));
ALTER TABLE "zaqoota_analytics"."retention_boundary" ADD CONSTRAINT "retention_boundary_singleton_check" CHECK (singleton);
ALTER TABLE "zaqoota_analytics"."retention_boundary" ADD CONSTRAINT "retention_boundary_pkey" PRIMARY KEY (singleton);
ALTER TABLE "public"."promotions" ADD CONSTRAINT "promotions_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."promotions" ADD CONSTRAINT "promotions_image_path_check" CHECK (((image_path IS NULL) OR ("left"(image_path, (length((restaurant_id)::text) + 1)) = ((restaurant_id)::text || '/'::text))));
ALTER TABLE "public"."menu_events" ADD CONSTRAINT "menu_events_table_label_length" CHECK (((table_label IS NULL) OR (char_length(table_label) <= 64)));
ALTER TABLE "zaqoota_analytics"."settings" ADD CONSTRAINT "settings_singleton_check" CHECK (singleton);
ALTER TABLE "zaqoota_analytics"."settings" ADD CONSTRAINT "settings_events_per_restaurant_per_minute_check" CHECK (((events_per_restaurant_per_minute >= 1) AND (events_per_restaurant_per_minute <= 100000)));
ALTER TABLE "zaqoota_analytics"."settings" ADD CONSTRAINT "settings_pkey" PRIMARY KEY (singleton);
ALTER TABLE "zaqoota_analytics"."event_limits" ADD CONSTRAINT "event_limits_pkey" PRIMARY KEY (restaurant_id, minute_bucket);
ALTER TABLE "zaqoota_analytics"."daily_event_summaries" ADD CONSTRAINT "daily_event_summaries_event_type_check" CHECK ((event_type = ANY (ARRAY['menu_open'::text, 'item_view'::text, 'ar_start'::text, 'ar_failed'::text])));
ALTER TABLE "zaqoota_analytics"."daily_event_summaries" ADD CONSTRAINT "daily_event_summaries_recorded_events_check" CHECK ((recorded_events >= 0));
ALTER TABLE "zaqoota_analytics"."daily_event_summaries" ADD CONSTRAINT "daily_event_summaries_dropped_events_check" CHECK ((dropped_events >= 0));
ALTER TABLE "zaqoota_analytics"."daily_event_summaries" ADD CONSTRAINT "daily_event_summaries_pkey" PRIMARY KEY (restaurant_id, day, event_type);
ALTER TABLE "public"."model_jobs" ADD CONSTRAINT "model_jobs_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE "public"."restaurant_members" ADD CONSTRAINT "restaurant_members_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE "public"."restaurant_members" ADD CONSTRAINT "restaurant_members_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE "public"."platform_admins" ADD CONSTRAINT "platform_admins_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE "public"."dining_tables" ADD CONSTRAINT "dining_tables_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE "public"."categories" ADD CONSTRAINT "categories_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE "public"."menu_items" ADD CONSTRAINT "menu_items_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE "public"."item_photos" ADD CONSTRAINT "item_photos_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE "public"."models" ADD CONSTRAINT "models_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE "public"."menu_events" ADD CONSTRAINT "menu_events_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE "public"."menu_events" ADD CONSTRAINT "menu_events_table_id_fkey" FOREIGN KEY (table_id) REFERENCES dining_tables(id) ON DELETE SET NULL;
ALTER TABLE "public"."menu_events" ADD CONSTRAINT "menu_events_item_id_fkey" FOREIGN KEY (item_id) REFERENCES menu_items(id) ON DELETE SET NULL;
ALTER TABLE "public"."menu_items" ADD CONSTRAINT "menu_items_category_id_fkey" FOREIGN KEY (restaurant_id, category_id) REFERENCES categories(restaurant_id, id) ON DELETE SET NULL (category_id);
ALTER TABLE "public"."menu_items" ADD CONSTRAINT "menu_items_active_model_fk" FOREIGN KEY (restaurant_id, id, active_model_id) REFERENCES models(restaurant_id, item_id, id) ON DELETE SET NULL (active_model_id);
ALTER TABLE "public"."item_photos" ADD CONSTRAINT "item_photos_item_id_fkey" FOREIGN KEY (restaurant_id, item_id) REFERENCES menu_items(restaurant_id, id) ON DELETE CASCADE;
ALTER TABLE "public"."model_jobs" ADD CONSTRAINT "model_jobs_item_id_fkey" FOREIGN KEY (restaurant_id, item_id) REFERENCES menu_items(restaurant_id, id) ON DELETE CASCADE;
ALTER TABLE "public"."models" ADD CONSTRAINT "models_item_id_fkey" FOREIGN KEY (restaurant_id, item_id) REFERENCES menu_items(restaurant_id, id) ON DELETE CASCADE;
ALTER TABLE "public"."models" ADD CONSTRAINT "models_job_id_fkey" FOREIGN KEY (restaurant_id, item_id, job_id) REFERENCES model_jobs(restaurant_id, item_id, id) ON DELETE SET NULL (job_id);
ALTER TABLE "public"."promotions" ADD CONSTRAINT "promotions_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE "public"."promotions" ADD CONSTRAINT "promotions_restaurant_item_fk" FOREIGN KEY (restaurant_id, menu_item_id) REFERENCES menu_items(restaurant_id, id) ON DELETE CASCADE;
ALTER TABLE "zaqoota_analytics"."event_limits" ADD CONSTRAINT "event_limits_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE "zaqoota_analytics"."daily_event_summaries" ADD CONSTRAINT "daily_event_summaries_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE;
CREATE INDEX promotions_public_order_idx ON public.promotions USING btree (restaurant_id, is_active, sort_order, created_at);
CREATE INDEX model_jobs_restaurant_id_created_at_idx ON public.model_jobs USING btree (restaurant_id, created_at DESC);
CREATE INDEX item_photos_item_id_idx ON public.item_photos USING btree (item_id);
CREATE INDEX dining_tables_restaurant_id_idx ON public.dining_tables USING btree (restaurant_id);
CREATE INDEX menu_events_restaurant_id_created_at_idx ON public.menu_events USING btree (restaurant_id, created_at DESC);
CREATE INDEX models_item_id_idx ON public.models USING btree (item_id);
CREATE UNIQUE INDEX menu_items_restaurant_id_id_uq ON public.menu_items USING btree (restaurant_id, id);
CREATE INDEX categories_restaurant_id_sort_order_idx ON public.categories USING btree (restaurant_id, sort_order);
CREATE INDEX menu_items_restaurant_id_sort_order_idx ON public.menu_items USING btree (restaurant_id, sort_order);
CREATE INDEX event_limits_expiry ON zaqoota_analytics.event_limits USING btree (minute_bucket);
CREATE INDEX restaurant_members_user_id_idx ON public.restaurant_members USING btree (user_id);
CREATE UNIQUE INDEX one_live_job_per_item ON public.model_jobs USING btree (item_id) WHERE (status = ANY (ARRAY['queued'::text, 'submitted'::text, 'processing'::text]));
SET LOCAL check_function_bodies=off;
CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;
REVOKE ALL ON FUNCTION rls_auto_enable() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.is_member(rid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = rid and m.user_id = (select auth.uid())
  );
$function$
;
REVOKE ALL ON FUNCTION is_member(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.platform_admins a where a.user_id = (select auth.uid())
  );
$function$
;
REVOKE ALL ON FUNCTION is_admin() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin new.updated_at = now(); return new; end $function$
;
REVOKE ALL ON FUNCTION touch_updated_at() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.create_restaurant(p_name text, p_slug text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare rid uuid;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  insert into public.restaurants (name, slug) values (p_name, p_slug) returning id into rid;
  insert into public.restaurant_members (restaurant_id, user_id, role)
    values (rid, (select auth.uid()), 'owner');
  return rid;
end $function$
;
REVOKE ALL ON FUNCTION create_restaurant(text,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.review_model(p_model_id uuid, p_approve boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$
;
REVOKE ALL ON FUNCTION review_model(uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.log_event(p_code text, p_event text, p_table uuid DEFAULT NULL::uuid, p_item uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$
;
REVOKE ALL ON FUNCTION log_event(text,text,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.storage_restaurant_id(p_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
begin
  return ((string_to_array(p_name, '/'))[1])::uuid;
exception when others then
  return null;
end $function$
;
REVOKE ALL ON FUNCTION storage_restaurant_id(text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.check_gallery_rate_limit(p_client_hash text, p_max_requests integer DEFAULT 20)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_count integer;
begin
  if p_client_hash is null or length(p_client_hash) <> 64 or p_client_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;
  insert into public.gallery_request_limits (client_hash, minute_bucket, request_count)
  values (p_client_hash, date_trunc('minute', now()), 1)
  on conflict (client_hash, minute_bucket) do update
  set request_count = public.gallery_request_limits.request_count + 1
  returning request_count into v_count;
  return v_count <= least(greatest(p_max_requests, 1), 60);
end;
$function$
;
REVOKE ALL ON FUNCTION check_gallery_rate_limit(text,integer) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.reconcile_dish_photos(p_restaurant_id uuid, p_item_id uuid, p_new_poster_path text, p_promoted_gallery_id uuid DEFAULT NULL::uuid, p_demoted_storage_path text DEFAULT NULL::text, p_gallery_orders jsonb DEFAULT '[]'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_user uuid := (select auth.uid());
 v_old_poster text;
 v_new_gallery_id uuid;
 v_current_gallery_id uuid;
 v_expected int;
 v_provided int;
 v_row record;
 v_count int;
begin
 if v_user is null or not exists (
   select 1 from public.restaurant_members rm
   where rm.restaurant_id=p_restaurant_id and rm.user_id=v_user and rm.role in ('owner','staff')
 ) then raise exception 'Not authorized to manage dish photos' using errcode='42501'; end if;
 if p_gallery_orders is null or jsonb_typeof(p_gallery_orders)<>'array' or jsonb_array_length(p_gallery_orders)>100 then
   raise exception 'Invalid gallery ordering';
 end if;
 if p_new_poster_path is null or left(p_new_poster_path,length(p_restaurant_id::text||'/'||p_item_id::text||'/')) <> p_restaurant_id::text||'/'||p_item_id::text||'/' or p_new_poster_path ~ '(\.\.|//)' then
   raise exception 'Invalid cover path';
 end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='posters' and o.name=p_new_poster_path) then
   raise exception 'Cover file missing from posters';
 end if;
 if p_demoted_storage_path is not null then
   if left(p_demoted_storage_path,length(p_restaurant_id::text||'/'||p_item_id::text||'/')) <> p_restaurant_id::text||'/'||p_item_id::text||'/' or p_demoted_storage_path ~ '(\.\.|//)' then
     raise exception 'Invalid demoted gallery path';
   end if;
   if not exists(select 1 from storage.objects o where o.bucket_id='item-photos' and o.name=p_demoted_storage_path) then
     raise exception 'Demoted cover file missing';
   end if;
 end if;
 select poster_path into v_old_poster from public.menu_items
 where id=p_item_id and restaurant_id=p_restaurant_id for update;
 if not found then raise exception 'Dish not found'; end if;
 -- A retry after a successful commit must not duplicate the demoted cover.
 if v_old_poster=p_new_poster_path then
   select id into v_new_gallery_id from public.item_photos
   where item_id=p_item_id and restaurant_id=p_restaurant_id and storage_path=p_demoted_storage_path
   order by created_at limit 1;
   return jsonb_build_object('success',true,'already_applied',true,'new_poster_path',p_new_poster_path,'new_gallery_id',v_new_gallery_id);
 end if;
 if p_promoted_gallery_id is not null then
   if not exists(select 1 from public.item_photos p where p.id=p_promoted_gallery_id and p.item_id=p_item_id and p.restaurant_id=p_restaurant_id) then
     raise exception 'Promoted gallery record not found';
   end if;
   if p_demoted_storage_path is null and v_old_poster is not null then
     raise exception 'Previous cover must be preserved';
   end if;
   delete from public.item_photos where id=p_promoted_gallery_id and item_id=p_item_id and restaurant_id=p_restaurant_id;
 end if;
 if p_demoted_storage_path is not null then
   select id into v_new_gallery_id from public.item_photos
   where item_id=p_item_id and restaurant_id=p_restaurant_id and storage_path=p_demoted_storage_path limit 1;
   if v_new_gallery_id is null then
     insert into public.item_photos(restaurant_id,item_id,storage_path,sort_order)
     values(p_restaurant_id,p_item_id,p_demoted_storage_path,1) returning id into v_new_gallery_id;
   end if;
 end if;
 select count(*) into v_expected from public.item_photos
 where item_id=p_item_id and restaurant_id=p_restaurant_id and (v_new_gallery_id is null or id<>v_new_gallery_id);
 select count(*) into v_provided from jsonb_array_elements(p_gallery_orders);
 if v_expected<>v_provided then raise exception 'Gallery order must list every remaining gallery record'; end if;
 if exists(
   select 1 from jsonb_to_recordset(p_gallery_orders) as x(id uuid,sort_order int)
   where x.id is null or x.sort_order is null or x.sort_order<1 or
     (v_new_gallery_id is not null and x.id=v_new_gallery_id) or
     not exists(select 1 from public.item_photos p where p.id=x.id and p.item_id=p_item_id and p.restaurant_id=p_restaurant_id)
 ) then raise exception 'Invalid gallery order entry'; end if;
 if (select count(distinct x.id) from jsonb_to_recordset(p_gallery_orders) x(id uuid,sort_order int))<>v_provided then
   raise exception 'Duplicate gallery order entries';
 end if;
 -- Normalize ordering in a single transaction, rather than trusting client indices.
 for v_row in select x.id, row_number() over(order by x.sort_order,x.id)::integer as new_order
   from jsonb_to_recordset(p_gallery_orders) x(id uuid,sort_order int)
 loop
   update public.item_photos set sort_order=v_row.new_order + case when v_new_gallery_id is null then 0 else 1 end
   where id=v_row.id and item_id=p_item_id and restaurant_id=p_restaurant_id;
 end loop;
 if v_new_gallery_id is not null then
   update public.item_photos set sort_order=1 where id=v_new_gallery_id;
 end if;
 update public.menu_items set poster_path=p_new_poster_path where id=p_item_id and restaurant_id=p_restaurant_id;
 return jsonb_build_object('success',true,'new_poster_path',p_new_poster_path,'new_gallery_id',v_new_gallery_id);
end;
$function$
;
REVOKE ALL ON FUNCTION reconcile_dish_photos(uuid,uuid,text,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.get_public_menu(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
REVOKE ALL ON FUNCTION get_public_menu(text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.publish_dish_model(p_restaurant_id uuid, p_item_id uuid, p_glb_path text, p_usdz_path text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_version integer; v_size bigint; v_prefix text;
begin
 if (select auth.uid()) is null or not exists(
 select 1 from public.restaurant_members rm where rm.restaurant_id=p_restaurant_id and rm.user_id=(select auth.uid()) and rm.role in ('owner','staff')
 ) then raise exception 'Not authorized' using errcode='42501'; end if;
 perform 1 from public.menu_items where id=p_item_id and restaurant_id=p_restaurant_id for update;
 if not found then raise exception 'Dish not found'; end if;
 v_prefix:=p_restaurant_id::text||'/'||p_item_id::text||'/';
 if p_glb_path is null or left(p_glb_path,length(v_prefix))<>v_prefix or lower(right(p_glb_path,4))<>'.glb' or p_glb_path like '%..%' then raise exception 'Invalid GLB path'; end if;
 if p_usdz_path is not null and (left(p_usdz_path,length(v_prefix))<>v_prefix or lower(right(p_usdz_path,5))<>'.usdz' or p_usdz_path like '%..%') then raise exception 'Invalid USDZ path'; end if;
 select (metadata->>'size')::bigint into v_size from storage.objects where bucket_id='models' and name=p_glb_path;
 if v_size is null or v_size<1 or v_size>52428800 then raise exception 'GLB file missing or invalid size'; end if;
 if p_usdz_path is not null and not exists(select 1 from storage.objects where bucket_id='models' and name=p_usdz_path and (metadata->>'size')::bigint between 1 and 52428800) then raise exception 'USDZ file missing or invalid size'; end if;
 select id into v_id from public.models where restaurant_id=p_restaurant_id and item_id=p_item_id and glb_path=p_glb_path and usdz_path is not distinct from p_usdz_path order by created_at desc limit 1;
 if v_id is null then
 select coalesce(max(version),0)+1 into v_version from public.models where item_id=p_item_id;
 insert into public.models(restaurant_id,item_id,glb_path,usdz_path,size_bytes,version,review_status)
 values(p_restaurant_id,p_item_id,p_glb_path,p_usdz_path,v_size,v_version,'approved') returning id into v_id;
 end if;
 update public.models set review_status='rejected' where item_id=p_item_id and id<>v_id and review_status='approved';
 update public.models set review_status='approved' where id=v_id;
 update public.menu_items set active_model_id=v_id,model_status='approved' where id=p_item_id and restaurant_id=p_restaurant_id;
 return jsonb_build_object('success',true,'model_id',v_id,'glb_path',p_glb_path,'usdz_path',p_usdz_path);
end;
$function$
;
REVOKE ALL ON FUNCTION publish_dish_model(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.log_menu_event(p_code text, p_event text, p_table_context text DEFAULT NULL::text, p_item uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_restaurant uuid;
  v_table uuid;
  v_context text := nullif(btrim(p_table_context), '');
  v_label text;
begin
  if p_event is null or p_event not in ('menu_open','item_view','ar_start','ar_failed') then return; end if;
  if v_context is not null and (char_length(v_context) > 64 or v_context ~ '[[:cntrl:]]') then return; end if;
  select id into v_restaurant from public.restaurants where public_code = p_code and is_published;
  if v_restaurant is null then return; end if;
  if p_item is not null and not exists (
    select 1 from public.menu_items where id = p_item and restaurant_id = v_restaurant and is_available and not is_archived
  ) then return; end if;
  select t.id, t.label into v_table, v_label from public.dining_tables t
  where t.restaurant_id = v_restaurant and (t.id::text = v_context or t.label = v_context)
  order by (t.id::text = v_context) desc limit 1;
  insert into public.menu_events (restaurant_id, table_id, table_label, item_id, event_type)
  values (v_restaurant, v_table, coalesce(v_label, v_context), p_item, p_event);
end;
$function$
;
REVOKE ALL ON FUNCTION log_menu_event(text,text,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.prevent_restaurant_public_code_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.public_code is distinct from old.public_code then
    raise exception 'Restaurant public codes are immutable because printed QR links depend on them' using errcode = '23514';
  end if;
  return new;
end;
$function$
;
REVOKE ALL ON FUNCTION prevent_restaurant_public_code_change() FROM PUBLIC,anon,authenticated,service_role;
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
$function$
;
REVOKE ALL ON FUNCTION zaqoota_analytics.limit_and_summarize_events() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION zaqoota_analytics.prune_analytics()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$
;
REVOKE ALL ON FUNCTION zaqoota_analytics.prune_analytics() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.get_owner_analytics(p_restaurant uuid, p_days integer DEFAULT 7)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  today date := (now() at time zone 'UTC')::date;
  first_day date;
  report jsonb;
begin
  if p_days is null or p_days not in (7, 30) then
    raise exception 'Reporting period must be 7 or 30 days' using errcode = '22023';
  end if;
  if (select auth.uid()) is null or p_restaurant is null or
     not (public.is_member(p_restaurant) or public.is_admin()) then
    raise exception 'Restaurant analytics access denied' using errcode = '42501';
  end if;
  first_day := today - (p_days - 1);
  with recent as materialized (
    select e.event_type, e.item_id, (e.created_at at time zone 'UTC')::date as day
    from public.menu_events e
    where e.restaurant_id = p_restaurant
      and e.created_at >= (first_day::timestamp at time zone 'UTC')
      and e.created_at <= now()
  ), per_day as (
    select day,
      count(*) filter (where event_type = 'menu_open') as menu_open,
      count(*) filter (where event_type = 'item_view') as item_view,
      count(*) filter (where event_type = 'ar_start') as ar_start,
      count(*) filter (where event_type = 'ar_failed') as ar_failed
    from recent group by day
  ), days as (
    select first_day + n as date,
      coalesce(d.menu_open, 0) as menu_open, coalesce(d.item_view, 0) as item_view,
      coalesce(d.ar_start, 0) as ar_start, coalesce(d.ar_failed, 0) as ar_failed
    from pg_catalog.generate_series(0, p_days - 1) n
    left join per_day d on d.day = first_day + n
  ), dishes as (
    select m.id as item_id, coalesce(nullif(btrim(m.name), ''), 'Unavailable or deleted dish') as name,
      count(*) as views
    from recent r left join public.menu_items m
      on m.id = r.item_id and m.restaurant_id = p_restaurant
    where r.event_type = 'item_view'
    group by m.id, m.name
  ), top_dishes as (
    select * from dishes order by views desc, name, item_id nulls last limit 10
  )
  select jsonb_build_object(
    'restaurant_id', p_restaurant, 'days', p_days,
    'start_date', first_day, 'end_date', today, 'generated_at', now(), 'time_zone', 'UTC',
    'totals', (select jsonb_build_object('menu_open', sum(menu_open), 'item_view', sum(item_view),
      'ar_start', sum(ar_start), 'ar_failed', sum(ar_failed)) from days),
    'daily', (select jsonb_agg(to_jsonb(d) order by d.date) from days d),
    'popular_dishes', coalesce((select jsonb_agg(to_jsonb(t) order by views desc, name, item_id nulls last) from top_dishes t), '[]'::jsonb),
    'unattributed_dish_views', coalesce((select sum(views) from dishes where item_id is null), 0)
  ) into report;
  return report;
end;
$function$
;
REVOKE ALL ON FUNCTION get_owner_analytics(uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
SET LOCAL check_function_bodies=on;
CREATE VIEW "zaqoota_analytics"."monthly_event_summaries" WITH (security_invoker=true) AS  SELECT restaurant_id,
    date_trunc('month'::text, day::timestamp without time zone)::date AS month,
    event_type,
    sum(recorded_events) AS recorded_events,
    sum(dropped_events) AS dropped_events
   FROM zaqoota_analytics.daily_event_summaries
  GROUP BY restaurant_id, (date_trunc('month'::text, day::timestamp without time zone)::date), event_type;
REVOKE ALL ON TABLE "zaqoota_analytics"."monthly_event_summaries" FROM PUBLIC,anon,authenticated,service_role;
CREATE POLICY "posters_members_write" ON "storage"."objects" AS PERMISSIVE FOR ALL TO "authenticated" USING (((bucket_id = 'posters'::text) AND is_member(storage_restaurant_id(name)))) WITH CHECK (((bucket_id = 'posters'::text) AND is_member(storage_restaurant_id(name)) AND (array_length(storage.foldername(name), 1) = 2) AND (POSITION(('..'::text) IN (name)) = 0) AND (EXISTS ( SELECT 1
   FROM menu_items i
  WHERE (((i.restaurant_id)::text = (storage.foldername(objects.name))[1]) AND ((i.id)::text = (storage.foldername(objects.name))[2]))))));
CREATE POLICY "models_owner_admin_upload" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((bucket_id = 'models'::text) AND (lower(storage.extension(name)) = ANY (ARRAY['glb'::text, 'usdz'::text])) AND (array_length(storage.foldername(name), 1) = 2) AND (EXISTS ( SELECT 1
   FROM (restaurant_members rm
     JOIN menu_items mi ON ((mi.restaurant_id = rm.restaurant_id)))
  WHERE ((rm.user_id = ( SELECT auth.uid() AS uid)) AND (rm.role = ANY (ARRAY['owner'::text, 'staff'::text])) AND ((rm.restaurant_id)::text = (storage.foldername(objects.name))[1]) AND ((mi.id)::text = (storage.foldername(objects.name))[2]))))));
CREATE POLICY "models_members_read_signed" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((bucket_id = 'models'::text) AND (array_length(storage.foldername(name), 1) = 2) AND (EXISTS ( SELECT 1
   FROM (restaurant_members rm
     JOIN menu_items mi ON ((mi.restaurant_id = rm.restaurant_id)))
  WHERE ((rm.user_id = ( SELECT auth.uid() AS uid)) AND ((rm.restaurant_id)::text = (storage.foldername(objects.name))[1]) AND ((mi.id)::text = (storage.foldername(objects.name))[2]))))));
CREATE POLICY "item_photos_members" ON "storage"."objects" AS PERMISSIVE FOR ALL TO "authenticated" USING (((bucket_id = 'item-photos'::text) AND is_member(storage_restaurant_id(name)))) WITH CHECK (((bucket_id = 'item-photos'::text) AND is_member(storage_restaurant_id(name)) AND (array_length(storage.foldername(name), 1) = 2) AND (POSITION(('..'::text) IN (name)) = 0) AND (EXISTS ( SELECT 1
   FROM menu_items i
  WHERE (((i.restaurant_id)::text = (storage.foldername(objects.name))[1]) AND ((i.id)::text = (storage.foldername(objects.name))[2]))))));
CREATE POLICY "branding_members_write" ON "storage"."objects" AS PERMISSIVE FOR ALL TO "authenticated" USING (((bucket_id = 'branding'::text) AND is_member(storage_restaurant_id(name)))) WITH CHECK (((bucket_id = 'branding'::text) AND is_member(storage_restaurant_id(name))));
CREATE POLICY "members_read" ON "public"."restaurant_members" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()));
CREATE POLICY "tables_all" ON "public"."dining_tables" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_member(restaurant_id)) WITH CHECK (is_member(restaurant_id));
CREATE POLICY "categories_all" ON "public"."categories" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_member(restaurant_id)) WITH CHECK (is_member(restaurant_id));
CREATE POLICY "restaurants_update" ON "public"."restaurants" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (is_member(id)) WITH CHECK (is_member(id));
CREATE POLICY "restaurants_read" ON "public"."restaurants" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((is_member(id) OR is_admin()));
CREATE POLICY "items_all" ON "public"."menu_items" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_member(restaurant_id)) WITH CHECK (is_member(restaurant_id));
CREATE POLICY "photos_all" ON "public"."item_photos" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_member(restaurant_id)) WITH CHECK (is_member(restaurant_id));
CREATE POLICY "jobs_read" ON "public"."model_jobs" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((is_member(restaurant_id) OR is_admin()));
CREATE POLICY "models_read" ON "public"."models" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((is_member(restaurant_id) OR is_admin()));
CREATE POLICY "events_read" ON "public"."menu_events" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((is_member(restaurant_id) OR is_admin()));
CREATE POLICY "promotions_member_manage" ON "public"."promotions" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_member(restaurant_id)) WITH CHECK (is_member(restaurant_id));
CREATE TRIGGER menu_items_touch BEFORE UPDATE ON public.menu_items FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER model_jobs_touch BEFORE UPDATE ON public.model_jobs FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER promotions_touch_updated_at BEFORE UPDATE ON public.promotions FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER menu_events_basic_rate_limit BEFORE INSERT ON public.menu_events FOR EACH ROW EXECUTE FUNCTION zaqoota_analytics.limit_and_summarize_events();
CREATE TRIGGER restaurants_public_code_immutable BEFORE UPDATE OF public_code ON public.restaurants FOR EACH ROW EXECUTE FUNCTION prevent_restaurant_public_code_change();
GRANT INSERT ON TABLE public.restaurant_members TO anon;
GRANT SELECT ON TABLE public.restaurant_members TO anon;
GRANT UPDATE ON TABLE public.restaurant_members TO anon;
GRANT DELETE ON TABLE public.restaurant_members TO anon;
GRANT REFERENCES ON TABLE public.restaurant_members TO anon;
GRANT TRIGGER ON TABLE public.restaurant_members TO anon;
GRANT MAINTAIN ON TABLE public.restaurant_members TO anon;
GRANT INSERT ON TABLE public.restaurant_members TO authenticated;
GRANT SELECT ON TABLE public.restaurant_members TO authenticated;
GRANT UPDATE ON TABLE public.restaurant_members TO authenticated;
GRANT DELETE ON TABLE public.restaurant_members TO authenticated;
GRANT REFERENCES ON TABLE public.restaurant_members TO authenticated;
GRANT TRIGGER ON TABLE public.restaurant_members TO authenticated;
GRANT MAINTAIN ON TABLE public.restaurant_members TO authenticated;
GRANT INSERT ON TABLE public.restaurant_members TO service_role;
GRANT SELECT ON TABLE public.restaurant_members TO service_role;
GRANT UPDATE ON TABLE public.restaurant_members TO service_role;
GRANT DELETE ON TABLE public.restaurant_members TO service_role;
GRANT TRUNCATE ON TABLE public.restaurant_members TO service_role;
GRANT REFERENCES ON TABLE public.restaurant_members TO service_role;
GRANT TRIGGER ON TABLE public.restaurant_members TO service_role;
GRANT MAINTAIN ON TABLE public.restaurant_members TO service_role;
GRANT INSERT ON TABLE public.platform_admins TO anon;
GRANT SELECT ON TABLE public.platform_admins TO anon;
GRANT UPDATE ON TABLE public.platform_admins TO anon;
GRANT DELETE ON TABLE public.platform_admins TO anon;
GRANT REFERENCES ON TABLE public.platform_admins TO anon;
GRANT TRIGGER ON TABLE public.platform_admins TO anon;
GRANT MAINTAIN ON TABLE public.platform_admins TO anon;
GRANT INSERT ON TABLE public.platform_admins TO authenticated;
GRANT SELECT ON TABLE public.platform_admins TO authenticated;
GRANT UPDATE ON TABLE public.platform_admins TO authenticated;
GRANT DELETE ON TABLE public.platform_admins TO authenticated;
GRANT REFERENCES ON TABLE public.platform_admins TO authenticated;
GRANT TRIGGER ON TABLE public.platform_admins TO authenticated;
GRANT MAINTAIN ON TABLE public.platform_admins TO authenticated;
GRANT INSERT ON TABLE public.platform_admins TO service_role;
GRANT SELECT ON TABLE public.platform_admins TO service_role;
GRANT UPDATE ON TABLE public.platform_admins TO service_role;
GRANT DELETE ON TABLE public.platform_admins TO service_role;
GRANT TRUNCATE ON TABLE public.platform_admins TO service_role;
GRANT REFERENCES ON TABLE public.platform_admins TO service_role;
GRANT TRIGGER ON TABLE public.platform_admins TO service_role;
GRANT MAINTAIN ON TABLE public.platform_admins TO service_role;
GRANT INSERT ON TABLE public.dining_tables TO anon;
GRANT SELECT ON TABLE public.dining_tables TO anon;
GRANT UPDATE ON TABLE public.dining_tables TO anon;
GRANT DELETE ON TABLE public.dining_tables TO anon;
GRANT REFERENCES ON TABLE public.dining_tables TO anon;
GRANT TRIGGER ON TABLE public.dining_tables TO anon;
GRANT MAINTAIN ON TABLE public.dining_tables TO anon;
GRANT INSERT ON TABLE public.dining_tables TO authenticated;
GRANT SELECT ON TABLE public.dining_tables TO authenticated;
GRANT UPDATE ON TABLE public.dining_tables TO authenticated;
GRANT DELETE ON TABLE public.dining_tables TO authenticated;
GRANT REFERENCES ON TABLE public.dining_tables TO authenticated;
GRANT TRIGGER ON TABLE public.dining_tables TO authenticated;
GRANT MAINTAIN ON TABLE public.dining_tables TO authenticated;
GRANT INSERT ON TABLE public.dining_tables TO service_role;
GRANT SELECT ON TABLE public.dining_tables TO service_role;
GRANT UPDATE ON TABLE public.dining_tables TO service_role;
GRANT DELETE ON TABLE public.dining_tables TO service_role;
GRANT TRUNCATE ON TABLE public.dining_tables TO service_role;
GRANT REFERENCES ON TABLE public.dining_tables TO service_role;
GRANT TRIGGER ON TABLE public.dining_tables TO service_role;
GRANT MAINTAIN ON TABLE public.dining_tables TO service_role;
GRANT INSERT ON TABLE public.categories TO anon;
GRANT SELECT ON TABLE public.categories TO anon;
GRANT UPDATE ON TABLE public.categories TO anon;
GRANT DELETE ON TABLE public.categories TO anon;
GRANT REFERENCES ON TABLE public.categories TO anon;
GRANT TRIGGER ON TABLE public.categories TO anon;
GRANT MAINTAIN ON TABLE public.categories TO anon;
GRANT INSERT ON TABLE public.categories TO authenticated;
GRANT SELECT ON TABLE public.categories TO authenticated;
GRANT UPDATE ON TABLE public.categories TO authenticated;
GRANT DELETE ON TABLE public.categories TO authenticated;
GRANT REFERENCES ON TABLE public.categories TO authenticated;
GRANT TRIGGER ON TABLE public.categories TO authenticated;
GRANT MAINTAIN ON TABLE public.categories TO authenticated;
GRANT INSERT ON TABLE public.categories TO service_role;
GRANT SELECT ON TABLE public.categories TO service_role;
GRANT UPDATE ON TABLE public.categories TO service_role;
GRANT DELETE ON TABLE public.categories TO service_role;
GRANT TRUNCATE ON TABLE public.categories TO service_role;
GRANT REFERENCES ON TABLE public.categories TO service_role;
GRANT TRIGGER ON TABLE public.categories TO service_role;
GRANT MAINTAIN ON TABLE public.categories TO service_role;
GRANT INSERT ON TABLE public.restaurants TO anon;
GRANT SELECT ON TABLE public.restaurants TO anon;
GRANT UPDATE ON TABLE public.restaurants TO anon;
GRANT DELETE ON TABLE public.restaurants TO anon;
GRANT REFERENCES ON TABLE public.restaurants TO anon;
GRANT TRIGGER ON TABLE public.restaurants TO anon;
GRANT MAINTAIN ON TABLE public.restaurants TO anon;
GRANT INSERT ON TABLE public.restaurants TO authenticated;
GRANT SELECT ON TABLE public.restaurants TO authenticated;
GRANT UPDATE ON TABLE public.restaurants TO authenticated;
GRANT DELETE ON TABLE public.restaurants TO authenticated;
GRANT REFERENCES ON TABLE public.restaurants TO authenticated;
GRANT TRIGGER ON TABLE public.restaurants TO authenticated;
GRANT MAINTAIN ON TABLE public.restaurants TO authenticated;
GRANT INSERT ON TABLE public.restaurants TO service_role;
GRANT SELECT ON TABLE public.restaurants TO service_role;
GRANT UPDATE ON TABLE public.restaurants TO service_role;
GRANT DELETE ON TABLE public.restaurants TO service_role;
GRANT TRUNCATE ON TABLE public.restaurants TO service_role;
GRANT REFERENCES ON TABLE public.restaurants TO service_role;
GRANT TRIGGER ON TABLE public.restaurants TO service_role;
GRANT MAINTAIN ON TABLE public.restaurants TO service_role;
GRANT SELECT ON TABLE zaqoota_analytics.retention_boundary TO service_role;
GRANT SELECT ON TABLE zaqoota_analytics.settings TO service_role;
GRANT SELECT ON TABLE zaqoota_analytics.daily_event_summaries TO service_role;
GRANT SELECT ON TABLE zaqoota_analytics.monthly_event_summaries TO service_role;
GRANT SELECT ON TABLE zaqoota_analytics.event_limits TO service_role;
GRANT DELETE ON TABLE zaqoota_analytics.event_limits TO service_role;
GRANT SELECT ON TABLE public.menu_items TO anon;
GRANT DELETE ON TABLE public.menu_items TO anon;
GRANT REFERENCES ON TABLE public.menu_items TO anon;
GRANT TRIGGER ON TABLE public.menu_items TO anon;
GRANT MAINTAIN ON TABLE public.menu_items TO anon;
GRANT SELECT ON TABLE public.menu_items TO authenticated;
GRANT DELETE ON TABLE public.menu_items TO authenticated;
GRANT REFERENCES ON TABLE public.menu_items TO authenticated;
GRANT TRIGGER ON TABLE public.menu_items TO authenticated;
GRANT MAINTAIN ON TABLE public.menu_items TO authenticated;
GRANT INSERT ON TABLE public.menu_items TO service_role;
GRANT SELECT ON TABLE public.menu_items TO service_role;
GRANT UPDATE ON TABLE public.menu_items TO service_role;
GRANT DELETE ON TABLE public.menu_items TO service_role;
GRANT TRUNCATE ON TABLE public.menu_items TO service_role;
GRANT REFERENCES ON TABLE public.menu_items TO service_role;
GRANT TRIGGER ON TABLE public.menu_items TO service_role;
GRANT MAINTAIN ON TABLE public.menu_items TO service_role;
GRANT INSERT ON TABLE public.item_photos TO anon;
GRANT SELECT ON TABLE public.item_photos TO anon;
GRANT UPDATE ON TABLE public.item_photos TO anon;
GRANT DELETE ON TABLE public.item_photos TO anon;
GRANT REFERENCES ON TABLE public.item_photos TO anon;
GRANT TRIGGER ON TABLE public.item_photos TO anon;
GRANT MAINTAIN ON TABLE public.item_photos TO anon;
GRANT INSERT ON TABLE public.item_photos TO authenticated;
GRANT SELECT ON TABLE public.item_photos TO authenticated;
GRANT UPDATE ON TABLE public.item_photos TO authenticated;
GRANT DELETE ON TABLE public.item_photos TO authenticated;
GRANT REFERENCES ON TABLE public.item_photos TO authenticated;
GRANT TRIGGER ON TABLE public.item_photos TO authenticated;
GRANT MAINTAIN ON TABLE public.item_photos TO authenticated;
GRANT INSERT ON TABLE public.item_photos TO service_role;
GRANT SELECT ON TABLE public.item_photos TO service_role;
GRANT UPDATE ON TABLE public.item_photos TO service_role;
GRANT DELETE ON TABLE public.item_photos TO service_role;
GRANT TRUNCATE ON TABLE public.item_photos TO service_role;
GRANT REFERENCES ON TABLE public.item_photos TO service_role;
GRANT TRIGGER ON TABLE public.item_photos TO service_role;
GRANT MAINTAIN ON TABLE public.item_photos TO service_role;
GRANT INSERT ON TABLE public.model_jobs TO anon;
GRANT SELECT ON TABLE public.model_jobs TO anon;
GRANT UPDATE ON TABLE public.model_jobs TO anon;
GRANT DELETE ON TABLE public.model_jobs TO anon;
GRANT REFERENCES ON TABLE public.model_jobs TO anon;
GRANT TRIGGER ON TABLE public.model_jobs TO anon;
GRANT MAINTAIN ON TABLE public.model_jobs TO anon;
GRANT INSERT ON TABLE public.model_jobs TO authenticated;
GRANT SELECT ON TABLE public.model_jobs TO authenticated;
GRANT UPDATE ON TABLE public.model_jobs TO authenticated;
GRANT DELETE ON TABLE public.model_jobs TO authenticated;
GRANT REFERENCES ON TABLE public.model_jobs TO authenticated;
GRANT TRIGGER ON TABLE public.model_jobs TO authenticated;
GRANT MAINTAIN ON TABLE public.model_jobs TO authenticated;
GRANT INSERT ON TABLE public.model_jobs TO service_role;
GRANT SELECT ON TABLE public.model_jobs TO service_role;
GRANT UPDATE ON TABLE public.model_jobs TO service_role;
GRANT DELETE ON TABLE public.model_jobs TO service_role;
GRANT TRUNCATE ON TABLE public.model_jobs TO service_role;
GRANT REFERENCES ON TABLE public.model_jobs TO service_role;
GRANT TRIGGER ON TABLE public.model_jobs TO service_role;
GRANT MAINTAIN ON TABLE public.model_jobs TO service_role;
GRANT INSERT ON TABLE public.models TO anon;
GRANT SELECT ON TABLE public.models TO anon;
GRANT UPDATE ON TABLE public.models TO anon;
GRANT DELETE ON TABLE public.models TO anon;
GRANT REFERENCES ON TABLE public.models TO anon;
GRANT TRIGGER ON TABLE public.models TO anon;
GRANT MAINTAIN ON TABLE public.models TO anon;
GRANT INSERT ON TABLE public.models TO authenticated;
GRANT SELECT ON TABLE public.models TO authenticated;
GRANT UPDATE ON TABLE public.models TO authenticated;
GRANT DELETE ON TABLE public.models TO authenticated;
GRANT REFERENCES ON TABLE public.models TO authenticated;
GRANT TRIGGER ON TABLE public.models TO authenticated;
GRANT MAINTAIN ON TABLE public.models TO authenticated;
GRANT INSERT ON TABLE public.models TO service_role;
GRANT SELECT ON TABLE public.models TO service_role;
GRANT UPDATE ON TABLE public.models TO service_role;
GRANT DELETE ON TABLE public.models TO service_role;
GRANT TRUNCATE ON TABLE public.models TO service_role;
GRANT REFERENCES ON TABLE public.models TO service_role;
GRANT TRIGGER ON TABLE public.models TO service_role;
GRANT MAINTAIN ON TABLE public.models TO service_role;
GRANT INSERT ON TABLE public.gallery_request_limits TO service_role;
GRANT SELECT ON TABLE public.gallery_request_limits TO service_role;
GRANT UPDATE ON TABLE public.gallery_request_limits TO service_role;
GRANT DELETE ON TABLE public.gallery_request_limits TO service_role;
GRANT TRUNCATE ON TABLE public.gallery_request_limits TO service_role;
GRANT REFERENCES ON TABLE public.gallery_request_limits TO service_role;
GRANT TRIGGER ON TABLE public.gallery_request_limits TO service_role;
GRANT MAINTAIN ON TABLE public.gallery_request_limits TO service_role;
GRANT INSERT ON TABLE public.menu_events TO anon;
GRANT SELECT ON TABLE public.menu_events TO anon;
GRANT UPDATE ON TABLE public.menu_events TO anon;
GRANT DELETE ON TABLE public.menu_events TO anon;
GRANT REFERENCES ON TABLE public.menu_events TO anon;
GRANT TRIGGER ON TABLE public.menu_events TO anon;
GRANT MAINTAIN ON TABLE public.menu_events TO anon;
GRANT INSERT ON TABLE public.menu_events TO authenticated;
GRANT SELECT ON TABLE public.menu_events TO authenticated;
GRANT UPDATE ON TABLE public.menu_events TO authenticated;
GRANT DELETE ON TABLE public.menu_events TO authenticated;
GRANT REFERENCES ON TABLE public.menu_events TO authenticated;
GRANT TRIGGER ON TABLE public.menu_events TO authenticated;
GRANT MAINTAIN ON TABLE public.menu_events TO authenticated;
GRANT INSERT ON TABLE public.menu_events TO service_role;
GRANT SELECT ON TABLE public.menu_events TO service_role;
GRANT UPDATE ON TABLE public.menu_events TO service_role;
GRANT DELETE ON TABLE public.menu_events TO service_role;
GRANT TRUNCATE ON TABLE public.menu_events TO service_role;
GRANT REFERENCES ON TABLE public.menu_events TO service_role;
GRANT TRIGGER ON TABLE public.menu_events TO service_role;
GRANT MAINTAIN ON TABLE public.menu_events TO service_role;
GRANT INSERT ON TABLE public.promotions TO service_role;
GRANT SELECT ON TABLE public.promotions TO service_role;
GRANT UPDATE ON TABLE public.promotions TO service_role;
GRANT DELETE ON TABLE public.promotions TO service_role;
GRANT TRUNCATE ON TABLE public.promotions TO service_role;
GRANT REFERENCES ON TABLE public.promotions TO service_role;
GRANT TRIGGER ON TABLE public.promotions TO service_role;
GRANT MAINTAIN ON TABLE public.promotions TO service_role;
GRANT INSERT ON TABLE public.promotions TO authenticated;
GRANT SELECT ON TABLE public.promotions TO authenticated;
GRANT UPDATE ON TABLE public.promotions TO authenticated;
GRANT DELETE ON TABLE public.promotions TO authenticated;
GRANT UPDATE (events_per_restaurant_per_minute) ON TABLE zaqoota_analytics.settings TO service_role;
GRANT INSERT (restaurant_id) ON TABLE public.menu_items TO authenticated;
GRANT INSERT (category_id) ON TABLE public.menu_items TO authenticated;
GRANT UPDATE (category_id) ON TABLE public.menu_items TO authenticated;
GRANT INSERT (name) ON TABLE public.menu_items TO authenticated;
GRANT UPDATE (name) ON TABLE public.menu_items TO authenticated;
GRANT INSERT (description) ON TABLE public.menu_items TO authenticated;
GRANT UPDATE (description) ON TABLE public.menu_items TO authenticated;
GRANT INSERT (price) ON TABLE public.menu_items TO authenticated;
GRANT UPDATE (price) ON TABLE public.menu_items TO authenticated;
GRANT INSERT (is_available) ON TABLE public.menu_items TO authenticated;
GRANT UPDATE (is_available) ON TABLE public.menu_items TO authenticated;
GRANT INSERT (sort_order) ON TABLE public.menu_items TO authenticated;
GRANT UPDATE (sort_order) ON TABLE public.menu_items TO authenticated;
GRANT INSERT (poster_path) ON TABLE public.menu_items TO authenticated;
GRANT UPDATE (poster_path) ON TABLE public.menu_items TO authenticated;
GRANT INSERT (ingredients) ON TABLE public.menu_items TO authenticated;
GRANT UPDATE (ingredients) ON TABLE public.menu_items TO authenticated;
GRANT INSERT (preparation_time_minutes) ON TABLE public.menu_items TO authenticated;
GRANT UPDATE (preparation_time_minutes) ON TABLE public.menu_items TO authenticated;
GRANT INSERT (portion_size) ON TABLE public.menu_items TO authenticated;
GRANT UPDATE (portion_size) ON TABLE public.menu_items TO authenticated;
GRANT INSERT (is_archived) ON TABLE public.menu_items TO authenticated;
GRANT UPDATE (is_archived) ON TABLE public.menu_items TO authenticated;
GRANT EXECUTE ON FUNCTION public.rls_auto_enable() TO service_role;
GRANT EXECUTE ON FUNCTION public.is_member(rid uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_member(rid uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO service_role;
GRANT EXECUTE ON FUNCTION public.touch_updated_at() TO service_role;
GRANT EXECUTE ON FUNCTION public.create_restaurant(p_name text, p_slug text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_restaurant(p_name text, p_slug text) TO service_role;
GRANT EXECUTE ON FUNCTION public.review_model(p_model_id uuid, p_approve boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_model(p_model_id uuid, p_approve boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.log_event(p_code text, p_event text, p_table uuid, p_item uuid) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_event(p_code text, p_event text, p_table uuid, p_item uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.log_event(p_code text, p_event text, p_table uuid, p_item uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_event(p_code text, p_event text, p_table uuid, p_item uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.storage_restaurant_id(p_name text) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.storage_restaurant_id(p_name text) TO anon;
GRANT EXECUTE ON FUNCTION public.storage_restaurant_id(p_name text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.storage_restaurant_id(p_name text) TO service_role;
GRANT EXECUTE ON FUNCTION public.check_gallery_rate_limit(p_client_hash text, p_max_requests integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.reconcile_dish_photos(p_restaurant_id uuid, p_item_id uuid, p_new_poster_path text, p_promoted_gallery_id uuid, p_demoted_storage_path text, p_gallery_orders jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_dish_photos(p_restaurant_id uuid, p_item_id uuid, p_new_poster_path text, p_promoted_gallery_id uuid, p_demoted_storage_path text, p_gallery_orders jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_public_menu(p_code text) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_menu(p_code text) TO anon;
GRANT EXECUTE ON FUNCTION public.get_public_menu(p_code text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_menu(p_code text) TO service_role;
GRANT EXECUTE ON FUNCTION public.publish_dish_model(p_restaurant_id uuid, p_item_id uuid, p_glb_path text, p_usdz_path text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_dish_model(p_restaurant_id uuid, p_item_id uuid, p_glb_path text, p_usdz_path text) TO service_role;
GRANT EXECUTE ON FUNCTION public.log_menu_event(p_code text, p_event text, p_table_context text, p_item uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.log_menu_event(p_code text, p_event text, p_table_context text, p_item uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_menu_event(p_code text, p_event text, p_table_context text, p_item uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.prevent_restaurant_public_code_change() TO service_role;
GRANT EXECUTE ON FUNCTION zaqoota_analytics.prune_analytics() TO service_role;
GRANT EXECUTE ON FUNCTION public.get_owner_analytics(p_restaurant uuid, p_days integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_owner_analytics(p_restaurant uuid, p_days integer) TO service_role;
INSERT INTO zaqoota_analytics.settings(singleton,events_per_restaurant_per_minute) VALUES(true,240);
INSERT INTO zaqoota_analytics.retention_boundary(singleton,last_existing_event_id,last_existing_minute) VALUES(true,0,now());
COMMIT;
