import test from 'node:test';
import assert from 'node:assert/strict';
import { inventoryFingerprint } from './storage.mjs';
import { applicationArchiveOptions, applicationSchemas, selectApplicationSchemas, validatePlatformTarget } from './platform.mjs';
import { postgresInvocation } from './postgres.mjs';
import { notifyBackup } from './operations.mjs';
import { mkdtemp, writeFile, rm, mkdir, readdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import { encrypt } from './crypto.mjs';
import { restoreSupabase } from './platform.mjs';
import { backupHealth } from './operations.mjs';
await test('same-size edits, bucket privacy and version changes invalidate consistency', () => {
  const i = {
    buckets: [{ id: 'models', public: false }],
    files: [
      { bucket: 'models', name: 'a.glb', updated_at: 'before', metadata: { size: 4, eTag: 'one' } },
    ],
  };
  for (const changed of [
    { ...i, files: [{ ...i.files[0], updated_at: 'after' }] },
    { ...i, files: [{ ...i.files[0], metadata: { size: 4, eTag: 'two' } }] },
    { ...i, buckets: [{ id: 'models', public: true }] },
  ])
    assert.notEqual(inventoryFingerprint(i), inventoryFingerprint(changed));
  assert.equal(inventoryFingerprint(i), inventoryFingerprint(structuredClone(i)));
});
await test('platform restore refuses remote API/DB and source containers', () => {
  const e = {
    PGHOST: '127.0.0.1',
    PGDATABASE: 'postgres',
    ZAQOOTA_RESTORE_URL: 'http://127.0.0.1:57321',
    ZAQOOTA_RESTORE_SERVICE_KEY: 'fixture',
    ZAQOOTA_RESTORE_TARGET_IS_DISPOSABLE: 'YES',
  };
  assert.equal(validatePlatformTarget(e), 'http://127.0.0.1:57321');
  for (const change of [
    { PGHOST: 'db.production.supabase.co' },
    { ZAQOOTA_RESTORE_URL: 'https://production.supabase.co' },
    { ZAQOOTA_DOCKER_DB_CONTAINER: 'supabase_db_zaqoota_recovery_source' },
    { PGHOSTADDR: '203.0.113.1' },
    { ZAQOOTA_RESTORE_TARGET_IS_DISPOSABLE: 'NO' },
  ])
    assert.throws(() => validatePlatformTarget({ ...e, ...change }));
});
await test('Docker PostgreSQL transport cannot target arbitrary containers', () => {
  assert.throws(() =>
    postgresInvocation('psql', [], {
      ZAQOOTA_LOCAL_FIXTURE: 'YES',
      PGHOST: '127.0.0.1',
      ZAQOOTA_DOCKER_DB_CONTAINER: 'production',
    }),
  );
  const p = postgresInvocation('pg_dump', [], {
    ZAQOOTA_LOCAL_FIXTURE: 'YES',
    PGHOST: '127.0.0.1',
    ZAQOOTA_DOCKER_DB_CONTAINER: 'supabase_db_zaqoota_recovery_source',
  });
  assert(p.args.includes('PGOPTIONS'));
});
await test('alerts require approval/exact origin and contain only a fixed safe envelope', async () => {
  let body;
  const env = {
    ZAQOOTA_ALERT_WEBHOOK: 'https://alerts.example.invalid/secret-hook',
    ZAQOOTA_ALERT_ORIGIN: 'https://alerts.example.invalid',
    ZAQOOTA_ALERTS_APPROVED: 'YES',
  };
  await notifyBackup('backup_failed', env, async (_u, o) => {
    body = JSON.parse(o.body);
    assert.equal(o.redirect, 'error');
    return new Response('', { status: 200 });
  });
  assert.deepEqual(Object.keys(body).sort(), ['application', 'at', 'event']);
  await assert.rejects(() =>
    notifyBackup('backup_failed', { ...env, ZAQOOTA_ALERTS_APPROVED: 'NO' }),
  );
  await assert.rejects(() =>
    notifyBackup('backup_failed', { ...env, ZAQOOTA_ALERT_ORIGIN: 'https://other.invalid' }),
  );
  await assert.rejects(() => notifyBackup('contains-password', env));
  assert.deepEqual(await notifyBackup('backup_failed', {}), { configured: false });
});
await test('edited restore metadata fails authentication before accessing target services', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zaqoota-platform-test-'));
  try {
    await writeFile(path.join(dir, 'restore-map.json'), '{"format":2,"tampered":true}');
    await writeFile(path.join(dir, 'restore-map.mac'), '0'.repeat(64));
    await assert.rejects(
      () =>
        restoreSupabase(dir, {
          PGHOST: '127.0.0.1',
          PGDATABASE: 'postgres',
          ZAQOOTA_RESTORE_URL: 'http://127.0.0.1:57321',
          ZAQOOTA_RESTORE_SERVICE_KEY: 'fixture',
          ZAQOOTA_RESTORE_TARGET_IS_DISPOSABLE: 'YES',
          ZAQOOTA_BACKUP_KEY: randomBytes(32).toString('base64'),
        }),
      /authentication failed/,
    );
  } finally {
    assert(
      path.resolve(dir).startsWith(path.resolve(os.tmpdir()) + path.sep + 'zaqoota-platform-test-'),
    );
    await rm(dir, { recursive: true, force: true });
  }
});
await test('freshness authenticates encrypted latest metadata and rejects stale or missing backups', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zaqoota-platform-test-'));
  try {
    const key = randomBytes(32),
      id = '2026-11-12T00-00-00-000Z-abcdef0123456789',
      env = { ZAQOOTA_BACKUP_KEY: key.toString('base64') };
    await assert.rejects(() => backupHealth(dir, 26, env), /No authenticated/);
    await mkdir(path.join(dir, 'snapshots'));
    await writeFile(path.join(dir, 'LATEST'), id);
    await encrypt(
      Readable.from([JSON.stringify({ id, captured_at: '2000-01-01T00:00:00Z' })]),
      path.join(dir, 'snapshots', id + '.manifest.enc'),
      key,
      'manifest:' + id,
    );
    await assert.rejects(() => backupHealth(dir, 26, env), /freshness/);
  } finally {
    assert(
      path.resolve(dir).startsWith(path.resolve(os.tmpdir()) + path.sep + 'zaqoota-platform-test-'),
    );
    await rm(dir, { recursive: true, force: true });
  }
});

await test('the format-2 application dump covers the staged product schemas, not managed Auth or Storage', () => {
  const privateSchemas = [
    'foodlantern_category_placements',
    'zaqoota_analytics','zaqoota_billing','zaqoota_feedback','zaqoota_loyalty','zaqoota_menu_import',
    'zaqoota_offers','zaqoota_ordering','zaqoota_orders','zaqoota_recommendations','zaqoota_service','zaqoota_shared_floor',
    'zaqoota_support','zaqoota_traffic','zaqoota_visit_billing',
  ];
  const expected = ['public', ...privateSchemas];
  const current = selectApplicationSchemas(['auth', 'storage', ...privateSchemas.slice().reverse(), 'public', 'extensions']);
  assert.deepEqual(current, expected);
  assert.deepEqual(applicationArchiveOptions(current), expected.flatMap(schema => ['--schema', schema]));
  assert.deepEqual(selectApplicationSchemas(['public','zaqoota_billing']), ['public','zaqoota_billing']);
});
await test('refuses incomplete catalog results or a future private app schema rather than omitting it', () => {
  assert.throws(() => selectApplicationSchemas({ public: true }), /schema coverage/);
  assert.throws(() => selectApplicationSchemas(['zaqoota_orders']), /schema coverage/);
  assert.throws(() => applicationArchiveOptions(['public', 'zaqoota_future']), /reviewed recovery manifest/);
  assert.throws(() => applicationArchiveOptions(['public', 'foodlantern_future']), /reviewed recovery manifest/);
});
await test('every schema created by a migration is covered by the backup', async () => {
  const folder = new URL('../../supabase/migrations/', import.meta.url);
  const created = new Set();
  for (const name of (await readdir(folder)).filter(file => file.endsWith('.sql'))) {
    const sql = await readFile(new URL(name, folder), 'utf8');
    for (const [, schema] of sql.matchAll(/^\s*create\s+schema\s+(?:if\s+not\s+exists\s+)?"?([a-z_]\w*)/gim))
      created.add(schema.toLowerCase());
  }
  assert.ok(created.size >= 14, 'migration schemas were not found');
  assert.deepEqual([...created].filter(schema => !applicationSchemas.includes(schema)), []);
});
