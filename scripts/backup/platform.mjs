import { inspectIsolatedRehearsal, usesIsolatedRehearsal } from './isolated-rehearsal.mjs';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { encrypt, keyFromEnvironment } from './crypto.mjs';
import { inside, validateRestoreTarget, safeStoragePath } from './safety.mjs';
import { postgresProcess, postgresQuery, processFinished } from './postgres.mjs';
export const applicationSchemas = Object.freeze([
  'public',
  'zaqoota_analytics',
  'zaqoota_billing',
  'zaqoota_feedback',
  'zaqoota_loyalty',
  'zaqoota_menu_import',
  'zaqoota_offers',
  'zaqoota_ordering',
  'zaqoota_orders',
  'zaqoota_recommendations',
  'zaqoota_service',
  'zaqoota_traffic',
]);

export function selectApplicationSchemas(inventory) {
  if (!Array.isArray(inventory) || inventory.some(name => typeof name !== 'string') || !inventory.includes('public'))
    throw Error('Could not determine application schema coverage');
  const unknown = inventory.filter(name => name.startsWith('zaqoota_') && !applicationSchemas.includes(name));
  if (unknown.length) throw Error('New application schemas require a reviewed recovery manifest: ' + unknown.join(', '));
  const present = new Set(inventory);
  return applicationSchemas.filter(name => present.has(name));
}

export function applicationArchiveOptions(schemas) {
  return selectApplicationSchemas(schemas).flatMap(schema => ['--schema', schema]);
}

export async function readApplicationSchemas(env) {
  const list = await postgresQuery(
    "select coalesce(json_agg(nspname::text order by nspname),'[]'::json) from pg_catalog.pg_namespace where nspname='public' or nspname ~ '^zaqoota_'",
    { ...env, PGOPTIONS: '-c default_transaction_read_only=on' },
  );
  return selectApplicationSchemas(JSON.parse(list));
}
export async function exportArchive(repo, id, name, args, key, env) {
  const child = postgresProcess('pg_dump', args, {
    ...env,
    PGOPTIONS: '-c default_transaction_read_only=on',
  });
  child.stdin.end();
  child.stderr.resume();
  const done = processFinished(child, 'Export ' + name);
  done.catch(() => {});
  try {
    const result = await encrypt(
      child.stdout,
      inside(repo, 'snapshots', id + '.' + name + '.enc'),
      key,
      name + ':' + id,
    );
    await done;
    return result;
  } catch (e) {
    child.kill();
    throw e;
  }
}
export async function capturePlatform(repo, id, key, env, selectedSchemas) {
  const schemas = selectApplicationSchemas(selectedSchemas);
  const auth = await exportArchive(
    repo,
    id,
    'auth',
    [
      '--format=custom',
      '--no-owner',
      '--data-only',
      '--schema=auth',
      '--exclude-table=auth.schema_migrations',
    ],
    key,
    env,
  );
  const metadata = JSON.parse(
    await postgresQuery(
      `select json_build_object(
 'policies',(select coalesce(json_agg(row_to_json(p)),'[]') from pg_policies p where schemaname='storage' and tablename in ('objects','buckets')),
 'auth_triggers',(select coalesce(json_agg(pg_get_triggerdef(t.oid)),'[]') from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace join pg_proc f on f.oid=t.tgfoid join pg_namespace fn on fn.oid=f.pronamespace where n.nspname='auth' and fn.nspname in (${schemas.map(schema => "'" + schema + "'").join(',')}) and not t.tgisinternal),
 'objects',(select coalesce(json_agg(json_build_object('bucket',bucket_id,'name',name,'owner_id',owner_id)),'[]') from storage.objects),
 'custom_roles',(select coalesce(json_agg(rolname),'[]') from pg_roles where rolname !~ '^(pg_|supabase_|postgres$|authenticator$|anon$|authenticated$|service_role$|dashboard_user$|pgbouncer$|cli_login_postgres$|cli_login_supabase_read_only_user$)'),
 'auth_schema_versions',(select coalesce(json_agg(version),'[]') from auth.schema_migrations))`,
      env,
    ),
  );
  // Unreviewed custom role ownership/privileges cannot be silently omitted or elevated on restore.
  if (metadata.custom_roles.length)
    throw Error('Custom database roles require a reviewed recovery adapter');
  const hasHistory = await postgresQuery(
    "select to_regclass('supabase_migrations.schema_migrations') is not null",
    env,
  );
  metadata.migration_history =
    hasHistory === 't'
      ? JSON.parse(
          await postgresQuery(
            "select coalesce(json_agg(t),'[]') from (select * from supabase_migrations.schema_migrations order by version)t",
            env,
          ),
        )
      : [];
  metadata.extensions = JSON.parse(
    await postgresQuery(
      "select coalesce(json_agg(json_build_object('name',e.extname,'version',e.extversion,'schema',n.nspname)),'[]') from pg_extension e join pg_namespace n on n.oid=e.extnamespace",
      env,
    ),
  );
  const hasCron = await postgresQuery("select to_regclass('cron.job') is not null", env);
  metadata.cron_jobs =
    hasCron === 't'
      ? JSON.parse(await postgresQuery("select coalesce(json_agg(j),'[]') from cron.job j", env))
      : [];
  return {
    schemas,
    archives: { auth },
    metadata,
    managed_services:
      'Bootstrap Auth/Storage first. Runtime secrets/provider configuration are separately recovered.',
  };
}
const qi = (s) => '"' + String(s).replaceAll('"', '""') + '"';
export function recoveryArchiveSelection(toc) {
  return toc.split(/\r?\n/).filter((line) =>
    !/^\d+; \d+ \d+ SCHEMA - public /.test(line) &&
    !/\bDEFAULT ACL\b.*\bsupabase_admin$/.test(line)
  ).join('\n');
}
async function restoreArchive(file, args, env) {
  // The managed target already owns public. Select archive entries, never rewrite SQL/function text.
  let selected = [];
  {
    const listing = postgresProcess('pg_restore', ['--list'], env);
    let toc = '';
    listing.stderr.resume();
    listing.stdout.on('data', (b) => {
      toc += b;
      if (toc.length > 2_000_000) listing.kill();
    });
    const listed = processFinished(listing, 'Archive table of contents');
    listed.catch(() => {});
    await pipeline(createReadStream(file), listing.stdin);
    await listed;
    if (toc.length > 2_000_000) throw Error('Archive contents exceed safety bound');
    const filtered = recoveryArchiveSelection(toc);
    const hostFile = path.join(path.dirname(file), 'pre-data-' + randomUUID() + '.list');
    await writeFile(hostFile, filtered, { mode: 0o600 });
    let tocFile = hostFile;
    if (env.ZAQOOTA_DOCKER_DB_CONTAINER) {
      tocFile = '/tmp/zaqoota-' + randomUUID() + '.list';
      const isolated = usesIsolatedRehearsal(env) ? inspectIsolatedRehearsal(env, 'target') : null;
      const copy = spawn(
        isolated?.binary ?? env.ZAQOOTA_DOCKER ?? 'docker',
        [...(isolated?.prefix ?? []), 'cp', hostFile, (isolated?.id ?? env.ZAQOOTA_DOCKER_DB_CONTAINER) + ':' + tocFile],
        { stdio: ['ignore', 'ignore', 'pipe'], shell: false },
      );
      copy.stderr.resume();
      await processFinished(copy, 'Local archive selection');
    }
    selected = ['--use-list', tocFile];
  }
  const child = postgresProcess(
    'pg_restore',
    ['--no-owner', '--exit-on-error', '--dbname', env.PGDATABASE, ...args, ...selected],
    env,
  );
  child.stderr.resume();
  child.stdout.resume();
  const done = processFinished(child, 'Archive restore');
  done.catch(() => {});
  await pipeline(createReadStream(file), child.stdin);
  await done;
}
async function restoreAuth(file, env) {
  const unpack = postgresProcess('pg_restore', ['--no-owner', '--no-privileges', '--file=-'], env),
    psql = postgresProcess('psql', ['-X', '--set', 'ON_ERROR_STOP=1', '--single-transaction'], env);
  unpack.stderr.resume();
  psql.stderr.resume();
  psql.stdout.resume();
  const done = Promise.all([
    processFinished(unpack, 'Auth archive read'),
    processFinished(psql, 'Auth data restore'),
  ]);
  done.catch(() => {});
  psql.stdin.on('error', () => unpack.kill());
  psql.stdin.write('SET LOCAL session_replication_role=replica;\n');
  unpack.stdout.pipe(psql.stdin, { end: false });
  unpack.stdout.once('end', () => psql.stdin.end('\nSET LOCAL session_replication_role=origin;\n'));
  try {
    await pipeline(createReadStream(file), unpack.stdin);
    await done;
  } catch (e) {
    unpack.kill();
    psql.kill();
    throw e;
  }
}
export function validatePlatformTarget(env) {
  validateRestoreTarget({ ...env, PGDATABASE: 'zaqoota_restore_guard' });
  const u = new URL(env.ZAQOOTA_RESTORE_URL ?? '');
  if (
    env.ZAQOOTA_RESTORE_TARGET_IS_DISPOSABLE !== 'YES' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) ||
    u.protocol !== 'http:' ||
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    u.pathname !== '/' ||
    env.PGDATABASE !== 'postgres' ||
    !env.ZAQOOTA_RESTORE_SERVICE_KEY
  )
    throw Error('Use a disposable local Supabase target with independent credentials');
  if (usesIsolatedRehearsal(env)) inspectIsolatedRehearsal(env, 'target');
  else if (
    env.ZAQOOTA_DOCKER_DB_CONTAINER &&
    env.ZAQOOTA_DOCKER_DB_CONTAINER !== 'supabase_db_zaqoota_recovery_target'
  )
    throw Error('Only the disposable target container can be restored');
  return u.origin;
}
export async function requireRestoreStorageReady(env, fetchImpl = fetch) {
  const base = validatePlatformTarget(env);
  const ready = await fetchImpl(base + '/storage/v1/bucket', {
    headers: { apikey: env.ZAQOOTA_RESTORE_SERVICE_KEY,
      Authorization: 'Bearer ' + env.ZAQOOTA_RESTORE_SERVICE_KEY },
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (!ready.ok) throw Error('Disposable Storage gateway must be healthy before database restore');
}
export async function restoreSupabase(directory, env = process.env) {
  const base = validatePlatformTarget(env),
    json = await readFile(inside(directory, 'restore-map.json'), 'utf8');
  const { createHmac, timingSafeEqual } = await import('node:crypto'),
    recoveryKey = await keyFromEnvironment(env);
  const mac = (await readFile(inside(directory, 'restore-map.mac'), 'utf8')).trim();
  const expectedMac = createHmac('sha256', recoveryKey)
    .update('zaqoota-restore-map-v2\0' + json)
    .digest();
  recoveryKey.fill(0);
  if (!/^[a-f0-9]{64}$/.test(mac) || !timingSafeEqual(Buffer.from(mac, 'hex'), expectedMac))
    throw Error('Restore manifest authentication failed');
  const m = JSON.parse(json);
  if (m.format !== 2 || m.backup_kind !== 'supabase' || m.platform.metadata.custom_roles.length)
    throw Error('Not a supported platform backup');
  // Fail before any database write if the managed Storage gateway is not ready.
  await requireRestoreStorageReady(env);
  // Extraction verifies ciphertext; verify the plaintext again immediately before any target writes.
  const { createHash } = await import('node:crypto');
  for (const [name, expected] of [
    ['database.dump', m.database.sha256],
    ['auth.dump', m.platform.archives.auth.sha256],
    ...m.objects.map((o) => ['storage/' + o.sha256 + '.bin', o.sha256]),
  ]) {
    const h = createHash('sha256');
    for await (const chunk of createReadStream(inside(directory, name))) h.update(chunk);
    if (h.digest('hex') !== expected) throw Error('Verified extraction was modified');
  }
  const empty = await postgresQuery(
    "select (select count(*) from auth.users)+(select count(*) from storage.buckets)+(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r')",
    env,
  );
  if (empty !== '0')
    throw Error(
      'Target must be freshly bootstrapped; existing users, files or app tables are never overwritten',
    );
  const versions = JSON.parse(
    await postgresQuery("select coalesce(json_agg(version),'[]') from auth.schema_migrations", env),
  );
  if (
    JSON.stringify([...versions].sort()) !==
    JSON.stringify([...m.platform.metadata.auth_schema_versions].sort())
  )
    throw Error('Auth schema versions differ; review compatibility before restoring');
  await restoreArchive(inside(directory, 'database.dump'), ['--section=pre-data'], env);
  await restoreAuth(inside(directory, 'auth.dump'), env);
  await restoreArchive(inside(directory, 'database.dump'), ['--section=data'], env);
  await restoreArchive(inside(directory, 'database.dump'), ['--section=post-data'], env);
  const key = env.ZAQOOTA_RESTORE_SERVICE_KEY;
  const request = async (route, options = {}) => {
    const r = await fetch(base + '/storage/v1/' + route, {
      ...options,
      headers: { apikey: key, Authorization: 'Bearer ' + key, ...options.headers },
      redirect: 'error',
      signal: AbortSignal.timeout(120000),
    });
    if (!r.ok) throw Error('Target Storage restore failed (' + r.status + '); no source changes');
    return r;
  };
  for (const b of m.buckets) {
    safeStoragePath(b.id);
    await request('bucket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: b.id,
        name: b.name ?? b.id,
        public: b.public,
        file_size_limit: b.file_size_limit,
        allowed_mime_types: b.allowed_mime_types,
      }),
    });
  }
  for (const o of m.objects) {
    safeStoragePath(o.bucket);
    safeStoragePath(o.name);
    const bytes = await readFile(inside(directory, 'storage', o.sha256 + '.bin'));
    await request(
      'object/' +
        encodeURIComponent(o.bucket) +
        '/' +
        o.name.split('/').map(encodeURIComponent).join('/'),
      {
        method: 'POST',
        headers: {
          'Content-Type': o.metadata?.mimetype ?? 'application/octet-stream',
          'x-upsert': 'false',
        },
        body: bytes,
      },
    );
    const restored = Buffer.from(
      await (
        await request(
          'object/authenticated/' +
            encodeURIComponent(o.bucket) +
            '/' +
            o.name.split('/').map(encodeURIComponent).join('/'),
        )
      ).arrayBuffer(),
    );
    if (createHash('sha256').update(restored).digest('hex') !== o.sha256)
      throw Error('Target Storage checksum mismatch');
  }
  for (const o of m.platform.metadata.objects) {
    safeStoragePath(o.bucket);
    safeStoragePath(o.name);
    const lit = (x) => "'" + String(x).replaceAll("'", "''") + "'";
    await postgresQuery(
      `update storage.objects set owner_id=${o.owner_id == null ? 'null' : lit(o.owner_id)} where bucket_id=${lit(o.bucket)} and name=${lit(o.name)}`,
      env,
    );
  }
  for (const p of m.platform.metadata.policies) {
    if (p.schemaname !== 'storage' || !['objects', 'buckets'].includes(p.tablename))
      throw Error('Unexpected policy scope');
    const roles = p.roles.map((r) => (r === 'public' ? 'PUBLIC' : qi(r))).join(',');
    await postgresQuery(
      `create policy ${qi(p.policyname)} on storage.${qi(p.tablename)} as ${p.permissive} for ${p.cmd} to ${roles}${p.qual ? ' using (' + p.qual + ')' : ''}${p.with_check ? ' with check (' + p.with_check + ')' : ''}`,
      env,
    );
  }
  for (const trigger of m.platform.metadata.auth_triggers) await postgresQuery(trigger, env);
  // Preserve migration provenance in the authenticated archive. Do not claim migrations ran on a bootstrap.
  return {
    database_restored: true,
    auth_data_restored: true,
    storage_files_verified: m.objects.length,
    migration_history_archived: m.platform.metadata.migration_history.length,
    cron_and_outbound_providers_enabled: false,
  };
}

export const applicationSchemaVerificationQuery = `
select coalesce(json_object_agg(n.nspname, json_build_object(
  'tables', (select count(*) from pg_class c where c.relnamespace=n.oid and c.relkind in ('r','p')),
  'rls', (select count(*) from pg_class c where c.relnamespace=n.oid and c.relkind in ('r','p') and c.relrowsecurity),
  'constraints', (select count(*) from pg_constraint c where c.connamespace=n.oid),
  'functions', (select count(*) from pg_proc p where p.pronamespace=n.oid)
)), '{}'::json) from pg_namespace n where n.nspname='public' or n.nspname ~ '^zaqoota_'`;
