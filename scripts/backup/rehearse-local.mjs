// Opt-in real services test. Never connects to hosted projects or removes containers/volumes.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { capture, extract } from './backup.mjs';
import { restoreSupabase } from './platform.mjs';
import { postgresQuery } from './postgres.mjs';
import { backupHealth } from './operations.mjs';
import { verifyLocalRecovery } from './verify-local.mjs';
const [sourceStatus, targetStatus, artifactDir] = process.argv.slice(2);
if (!sourceStatus || !targetStatus || !artifactDir)
  throw Error('Provide source status, target status and NEW protected artifact directory');
const source = JSON.parse(await fs.readFile(sourceStatus, 'utf8')),
  target = JSON.parse(await fs.readFile(targetStatus, 'utf8'));
for (const s of [source, target])
  assert(['127.0.0.1', 'localhost'].includes(new URL(s.API_URL).hostname));
assert.notEqual(source.API_URL, target.API_URL);
await fs.mkdir(artifactDir, { recursive: false, mode: 0o700 });
const docker = process.env.ZAQOOTA_DOCKER ?? 'docker';
const baseEnv = {
  ...process.env,
  ZAQOOTA_DOCKER: docker,
  ZAQOOTA_LOCAL_FIXTURE: 'YES',
  PGHOST: '127.0.0.1',
  PGDATABASE: 'postgres',
  PGUSER: 'postgres',
  PGPASSWORD: new URL(source.DB_URL).password,
  PGOPTIONS: '',
};
const sourceEnv = {
  ...baseEnv,
  ZAQOOTA_DOCKER_DB_CONTAINER: 'supabase_db_zaqoota_recovery_source',
};
const targetEnv = {
  ...baseEnv,
  PGPASSWORD: new URL(target.DB_URL).password,
  ZAQOOTA_DOCKER_DB_CONTAINER: 'supabase_db_zaqoota_recovery_target',
  ZAQOOTA_RESTORE_TARGET_IS_DISPOSABLE: 'YES',
  ZAQOOTA_RESTORE_URL: target.API_URL,
  ZAQOOTA_RESTORE_SERVICE_KEY: target.SERVICE_ROLE_KEY,
};
assert.equal(
  await postgresQuery('select count(*) from auth.users', sourceEnv),
  '0',
  'Use a newly bootstrapped source',
);
const admin = createClient(source.API_URL, source.SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const users = [];
for (const n of ['a', 'b']) {
  const password = randomBytes(24).toString('base64url'),
    email = `recovery-${n}@example.invalid`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  assert.equal(error, null, error?.message);
  users.push({ id: data.user.id, email, password });
}
await fs.writeFile(path.join(artifactDir, 'fixture.private.json'), JSON.stringify(users), {
  mode: 0o600,
});
const clients = users.map(() =>
  createClient(source.API_URL, source.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }),
);
for (let n = 0; n < 2; n++)
  assert.equal((await clients[n].auth.signInWithPassword(users[n])).error, null);
const restaurants = [];
for (let n = 0; n < 2; n++) {
  const r = await clients[n].rpc('create_restaurant', {
    p_name: 'Recovery fixture ' + n,
    p_slug: 'recovery-' + n,
  });
  assert.equal(r.error, null, r.error?.message);
  restaurants.push(r.data);
}
for (const [id, privacy] of [
  ['models', false],
  ['item-photos', false],
  ['posters', true],
  ['branding', true],
  ['menu-assets', true],
])
  assert.equal((await admin.storage.createBucket(id, { public: privacy })).error, null);
const dish = await clients[0]
  .from('menu_items')
  .insert({
    restaurant_id: restaurants[0],
    name: 'Recovery test dish',
    price: 123,
    is_available: true,
  })
  .select('id')
  .single();
assert.equal(dish.error, null);
const item = dish.data.id,
  prefix = restaurants[0] + '/' + item + '/';
// Small valid GLB with a ten-centimetre triangle; no production asset is reused.
const positions = Buffer.from(new Float32Array([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0]).buffer);
let json = Buffer.from(
  JSON.stringify({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    buffers: [{ byteLength: 36 }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [0.1, 0.1, 0],
      },
    ],
  }),
);
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
const head = Buffer.alloc(20),
  binHead = Buffer.alloc(8);
head.writeUInt32LE(0x46546c67, 0);
head.writeUInt32LE(2, 4);
head.writeUInt32LE(28 + json.length + 36, 8);
head.writeUInt32LE(json.length, 12);
head.writeUInt32LE(0x4e4f534a, 16);
binHead.writeUInt32LE(36);
binHead.writeUInt32LE(0x004e4942, 4);
const glb = Buffer.concat([head, json, binHead, positions]);
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQioAAAAASUVORK5CYII=',
  'base64',
);
for (const [bucket, name, bytes, type] of [
  ['models', 'fixture.glb', glb, 'model/gltf-binary'],
  ['item-photos', 'photo.png', png, 'image/png'],
  ['posters', 'poster.png', png, 'image/png'],
])
  assert.equal(
    (await clients[0].storage.from(bucket).upload(prefix + name, bytes, { contentType: type }))
      .error,
    null,
  );
assert.equal(
  (
    await clients[0].rpc('publish_dish_model', {
      p_restaurant_id: restaurants[0],
      p_item_id: item,
      p_glb_path: prefix + 'fixture.glb',
    })
  ).error,
  null,
);
assert.equal(
  (
    await clients[0]
      .from('item_photos')
      .insert({ restaurant_id: restaurants[0], item_id: item, storage_path: prefix + 'photo.png' })
  ).error,
  null,
);
assert.equal(
  (
    await clients[0]
      .from('menu_items')
      .update({ poster_path: prefix + 'poster.png' })
      .eq('id', item)
  ).error,
  null,
);
assert.equal(
  (await clients[0].from('restaurants').update({ is_published: true }).eq('id', restaurants[0]))
    .error,
  null,
);
const publicCode = (
  await clients[0].from('restaurants').select('public_code').eq('id', restaurants[0]).single()
).data.public_code;
assert.equal(
  (
    await clients[0].rpc('log_menu_event', {
      p_code: publicCode,
      p_event: 'item_view',
      p_table_context: '4',
      p_item: item,
    })
  ).error,
  null,
);
const key = randomBytes(32);
await fs.writeFile(path.join(artifactDir, 'independent-recovery.key'), key.toString('base64'), {
  mode: 0o600,
});
const repo = path.join(artifactDir, 'repository'),
  env = {
    ...sourceEnv,
    ZAQOOTA_SOURCE_PROJECT_REF: 'local-recovery-source',
    ZAQOOTA_SOURCE_URL: source.API_URL,
    ZAQOOTA_BACKUP_SERVICE_KEY: source.SERVICE_ROLE_KEY,
    ZAQOOTA_BACKUP_KEY: key.toString('base64'),
    ZAQOOTA_BACKUP_MODE: 'supabase',
  };
const captured = await capture(repo, env);
console.log('Encrypted native database/Auth and Storage snapshot captured.');
const second = await capture(repo, env);
assert.equal(second.files, 3);
await backupHealth(repo, 26, env);
const remoteCopy = path.join(artifactDir, 'simulated-offsite-ciphertext');
await fs.cp(repo, remoteCopy, { recursive: true, errorOnExist: true });
const recoveryEnv = {
  ...targetEnv,
  ZAQOOTA_BACKUP_KEY: (
    await fs.readFile(path.join(artifactDir, 'independent-recovery.key'), 'utf8')
  ).trim(),
};
const extracted = path.join(artifactDir, 'verified-extraction');
await extract(remoteCopy, captured.id, extracted, recoveryEnv);
const restored = await restoreSupabase(extracted, recoveryEnv);
console.log('Fresh target database/Auth and Storage service restored.');
await verifyLocalRecovery(source, target, artifactDir, baseEnv);
key.fill(0);
console.log(
  'PASS: native encrypted capture, incremental reuse, independent key extraction, real Auth/Storage restore, tenant denial, menu and owner edit, analytics preservation, overwrite refusal. No hosted data or R2 used.',
);
