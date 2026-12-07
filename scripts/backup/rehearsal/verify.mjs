import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { PGlite } from '@electric-sql/pglite';
import { extract } from '../backup.mjs';
import { encrypt } from '../crypto.mjs';

const fixtureSql = `
create schema rehearsal;
create table rehearsal.restaurants(id text primary key);
create table rehearsal.dishes(
  id text primary key,
  restaurant_id text not null references rehearsal.restaurants(id),
  price_minor integer not null check (price_minor >= 0),
  media_sha256 text not null
);
alter table rehearsal.dishes enable row level security;
create role rehearsal_reader nologin;
grant usage on schema rehearsal to rehearsal_reader;
grant select on rehearsal.dishes to rehearsal_reader;
create policy scoped_dishes on rehearsal.dishes for select to rehearsal_reader
  using (restaurant_id = current_setting('rehearsal.restaurant_id', true));
insert into rehearsal.restaurants values ('alpha'), ('beta');
`;
const media = Buffer.from('Synthetic FoodLantern rehearsal asset. Not customer media.\n');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const count = async (db, sql) => (await db.query(sql)).rows[0].count;
const seal = (bytes, destination, key, context) => encrypt(Readable.from([bytes]), destination, key, context);

const dir = await mkdtemp(path.join(os.tmpdir(), 'foodlantern-restore-drill-'));
let source;
let restored;
const key = randomBytes(32);
const wrongKey = Buffer.from(key);
wrongKey[0] ^= 1;
try {
  source = await PGlite.create();
  await source.exec(fixtureSql);
  await source.query('insert into rehearsal.dishes values ($1,$2,$3,$4),($5,$6,$7,$8)', [
    'menu-item-a', 'alpha', 12500, hash(media),
    'menu-item-b', 'beta', 18500, hash(media),
  ]);
  const expected = (await source.query('select * from rehearsal.dishes order by id')).rows;
  const pgVersion = (await source.query('select current_setting(\'server_version\') as version')).rows[0].version;
  const file = await source.dumpDataDir('gzip');
  const capturedAt = new Date();
  // This stands in for a write after the snapshot, not a measure of operational RPO.
  await source.query('insert into rehearsal.dishes values ($1,$2,$3,$4)', ['after-snapshot', 'alpha', 999, hash(media)]);
  assert.equal(await count(source, 'select count(*)::int from rehearsal.dishes'), 3);

  const repo = path.join(dir, 'synthetic-repo');
  await mkdir(path.join(repo, 'snapshots'), { recursive: true, mode: 0o700 });
  await mkdir(path.join(repo, 'objects'), { mode: 0o700 });
  const id = capturedAt.toISOString().replace(/[:.]/g, '-') + '-' + randomBytes(8).toString('hex');
  const dbArchivePath = path.join(repo, 'snapshots', id + '.db.enc');
  const manifestPath = path.join(repo, 'snapshots', id + '.manifest.enc');
  const objectPath = path.join(repo, 'objects', hash(media) + '.enc');
  const db = await seal(Buffer.from(await file.arrayBuffer()), dbArchivePath, key, 'database:' + id);
  const object = await seal(media, objectPath, key, 'storage-object-v1');
  await seal(JSON.stringify({
    format: 1, id, project_ref: 'synthetic-local-no-project', captured_at: capturedAt.toISOString(), database: db,
    objects: [{ bucket: 'synthetic-media', name: 'example.txt', ...object }],
  }), manifestPath, key, 'manifest:' + id);
  const encryptedBytes = (await Promise.all([dbArchivePath, manifestPath, objectPath].map(async p => (await stat(p)).size)))
    .reduce((sum, size) => sum + size, 0);

  const destination = path.join(dir, 'restored-output');
  const start = performance.now();
  const manifest = await extract(repo, id, destination, { ZAQOOTA_BACKUP_KEY: key.toString('base64') });
  assert.equal(manifest.objects.length, 1);
  const bytes = await readFile(path.join(destination, 'database.dump'));
  restored = await PGlite.create({ loadDataDir: new Blob([bytes]) });
  const actual = (await restored.query('select * from rehearsal.dishes order by id')).rows;
  assert.deepEqual(actual, expected);
  assert.equal(await count(restored, "select count(*)::int from rehearsal.dishes where id='after-snapshot'"), 0);
  // Prove constraints refuse invalid writes rather than merely checking row counts.
  await assert.rejects(() => restored.query('insert into rehearsal.dishes values ($1,$2,$3,$4)', ['negative', 'alpha', -1, hash(media)]),
    { code: '23514' });
  await assert.rejects(() => restored.query('insert into rehearsal.dishes values ($1,$2,$3,$4)', ['orphan', 'not-a-restaurant', 1, hash(media)]),
    { code: '23503' });
  await restored.exec("set role rehearsal_reader; set rehearsal.restaurant_id='alpha';");
  assert.deepEqual((await restored.query('select id from rehearsal.dishes order by id')).rows, [{ id: 'menu-item-a' }]);
  await restored.exec('reset role;');
  const outputAsset = await readFile(path.join(destination, 'storage', manifest.objects[0].sha256 + '.bin'));
  assert.deepEqual(outputAsset, media);
  assert.equal(hash(outputAsset), actual[0].media_sha256);
  const observedRestoreMs = Math.round(performance.now() - start);

  const wrongDestination = path.join(dir, 'wrong-key-output');
  await assert.rejects(() => extract(repo, id, wrongDestination, { ZAQOOTA_BACKUP_KEY: wrongKey.toString('base64') }));
  await assert.rejects(() => stat(wrongDestination), { code: 'ENOENT' });

  const ciphertext = await readFile(objectPath);
  ciphertext[ciphertext.length - 1] ^= 1;
  await writeFile(objectPath, ciphertext);
  const tamperedDestination = path.join(dir, 'tampered-output');
  await assert.rejects(() => extract(repo, id, tamperedDestination, { ZAQOOTA_BACKUP_KEY: key.toString('base64') }));
  await assert.rejects(() => stat(path.join(tamperedDestination, 'storage', object.sha256 + '.bin')), { code: 'ENOENT' });
  await assert.rejects(() => stat(path.join(tamperedDestination, 'restore-map.json')), { code: 'ENOENT' });

  console.log(JSON.stringify({
    result: 'pass',
    syntheticLocalOnly: true,
    pgVersion,
    encryptedBytes,
    restoredDishRows: actual.length,
    verifiedMediaObjects: 1,
    postSnapshotWritesExcluded: 1,
    failedWithoutPublishingTamperedObjectOrReceipt: true,
    wrongKeyRejected: true,
    crossTenantRlsVerified: true,
    priceAndForeignKeyConstraintsVerified: true,
    observedRestoreMs,
    timerScope: 'authenticated extraction through embedded PostgreSQL verification and media hash; not operational RTO',
    operationalRpo: 'not measured',
    operationalRto: 'not measured',
    independentRealKeyRecovery: 'not exercised',
  }, null, 2));
} finally {
  key.fill(0);
  wrongKey.fill(0);
  const cleanup = await Promise.allSettled([source?.close(), restored?.close()]);
  await rm(dir, { recursive: true, force: true });
  for (const result of cleanup) if (result.status === 'rejected') throw result.reason;
}
