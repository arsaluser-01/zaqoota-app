// Rebuilds the complete app structure in an in-memory PostgreSQL: the recorded staging baseline,
// then every later migration in this repository. Only Supabase's own services are simplified stand-ins.
import { readdir, readFile } from 'node:fs/promises';

const supabase = new URL('../../../supabase/', import.meta.url);
const baseline = '20261112113526_staging_current_schema_baseline.sql';
// These three files describe objects the baseline already contains.
const inBaseline = [
  '20261107211332_private_model_delivery.sql',
  '20261107213843_immutable_restaurant_public_codes.sql',
  '20261111012254_owner_analytics.sql',
];

// This file was edited after staging ran it. A later migration checks the exact function it creates,
// so the version staging recorded is used here.
const asApplied = ['20261129232646_staff_dispatch_profiles.sql'];

// Staging ran these with Windows line endings, which PostgreSQL keeps inside function bodies and later
// migrations fingerprint. A fresh database needs the same bytes.
const windowsLineEndings = [
  '20261112161559_admin_portal_foundation.sql', '20261125204902_staff_service_requests.sql',
  '20261125212702_whatsapp_ordering.sql', '20261125215105_ai_menu_import.sql', '20261125220441_menu_offers.sql', '20261125222022_smart_upselling.sql', '20261126225001_multilingual_menus.sql', '20261126225625_customer_feedback.sql', '20261126230631_loyalty_rewards.sql',
];

const platform = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
create schema auth; grant usage on schema auth to anon, authenticated, service_role;
create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, created_at timestamptz default now(),
  raw_app_meta_data jsonb default '{}', raw_user_meta_data jsonb default '{}', is_anonymous boolean default false);
create function auth.jwt() returns jsonb language sql stable as
  $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt()->>'role' $$;
create schema storage; grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets(id text primary key, name text, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]);
insert into storage.buckets(id, name, public) values ('branding','branding',true), ('item-photos','item-photos',false),
  ('models','models',false), ('posters','posters',true);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id),
  name text, owner uuid, owner_id text, metadata jsonb, created_at timestamptz default now(), unique (bucket_id, name));
alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
create function storage.foldername(name text) returns text[] language sql immutable as
  $$ select (string_to_array(name, '/'))[1:cardinality(string_to_array(name, '/')) - 1] $$;
create function storage.extension(name text) returns text language sql immutable as
  $$ select reverse(split_part(reverse(name), '.', 1)) $$;
create schema realtime; grant usage on schema realtime to anon, authenticated, service_role;
create table realtime.messages(id uuid default gen_random_uuid(), topic text, extension text, payload jsonb, event text, private boolean);
alter table realtime.messages enable row level security;
grant select, insert on realtime.messages to authenticated;
create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as $$ select $$;
create schema cron;
create table cron.job(jobid bigint generated always as identity, jobname text, schedule text, command text);
create function cron.schedule(name text, schedule text, command text) returns bigint language sql as
  $$ insert into cron.job(jobname, schedule, command) values ($1, $2, $3) returning jobid $$;
create function cron.unschedule(name text) returns boolean language sql as $$ delete from cron.job where jobname = $1; select true $$;
create function cron.unschedule(id bigint) returns boolean language sql as $$ delete from cron.job where jobid = $1; select true $$;
`;

// Some migrations check exact function fingerprints, so Windows checkouts must not add carriage returns.
const read = async path => (await readFile(new URL(path, supabase), 'utf8')).replaceAll('\r\n', '\n');

/** Every migration after the baseline, in order, with the exact bytes a hosted database must receive. */
export async function migrationFiles() {
  const names = (await readdir(new URL('migrations/', supabase))).filter(name => name.endsWith('.sql')).sort();
  for (const name of inBaseline) if (!names.includes(name)) throw new Error(`Expected migration is missing: ${name}`);
  return Promise.all(names.filter(name => !inBaseline.includes(name)).map(async name => {
    const sql = await read(asApplied.includes(name) ? `baseline/as-applied/${name}` : `migrations/${name}`);
    return { name, sql: windowsLineEndings.includes(name) ? sql.replaceAll('\n', '\r\n') : sql };
  }));
}

/** Pass `through` (a migration file name) to stop after that migration. */
export async function buildStructure(PGlite, { through } = {}) {
  const db = new PGlite();
  const run = async (name, sql) => {
    try { await db.exec(sql); }
    catch (error) { throw new Error(`${name}: ${[error.message, error.where].filter(Boolean).join('\n')}`); }
  };
  await run('platform stand-ins', platform);
  await run(baseline, await read(`baseline/${baseline}`));
  for (const { name, sql } of await migrationFiles()) if (!through || name <= through) await run(name, sql);
  await db.exec('reset role');
  return db;
}
