import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { postgresQuery } from './postgres.mjs';
import { applicationSchemaVerificationQuery, readApplicationSchemas, restoreSupabase } from './platform.mjs';
export async function verifyLocalRecovery(source, target, dir, env = process.env) {
  for (const s of [source, target])
    assert(['127.0.0.1', 'localhost'].includes(new URL(s.API_URL).hostname));
  assert.notEqual(source.API_URL, target.API_URL);
  const users = JSON.parse(await fs.readFile(path.join(dir, 'fixture.private.json'), 'utf8'));
  const clients = users.map(() =>
    createClient(target.API_URL, target.ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  );
  for (let n = 0; n < 2; n++)
    assert.equal((await clients[n].auth.signInWithPassword(users[n])).error, null);
  const restaurants = [];
  for (let n = 0; n < 2; n++) {
    const r = await clients[n]
      .from('restaurants')
      .select('id,public_code')
      .eq('slug', 'recovery-' + n)
      .single();
    assert.equal(r.error, null);
    restaurants.push(r.data);
  }
  const d = await clients[0]
    .from('menu_items')
    .select('id,price,poster_path')
    .eq('restaurant_id', restaurants[0].id)
    .single();
  assert.equal(d.error, null);
  assert.equal(Number(d.data.price), 123);
  const item = d.data.id,
    prefix = restaurants[0].id + '/' + item + '/';
  const sourceClient = createClient(source.API_URL, source.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  assert.equal((await sourceClient.auth.signInWithPassword(users[0])).error, null);
  const hashes = [];
  for (const [bucket, name] of [
    ['models', 'fixture.glb'],
    ['item-photos', 'photo.png'],
    ['posters', 'poster.png'],
  ]) {
    const signed = await clients[0].storage.from(bucket).createSignedUrl(prefix + name, 60);
    assert.equal(signed.error, null);
    const original = await sourceClient.storage.from(bucket).createSignedUrl(prefix + name, 60);
    assert.equal(original.error, null);
    const a = Buffer.from(await (await fetch(signed.data.signedUrl)).arrayBuffer()),
      b = Buffer.from(await (await fetch(original.data.signedUrl)).arrayBuffer());
    assert.deepEqual(a, b);
    hashes.push({ bucket, sha256: createHash('sha256').update(a).digest('hex') });
  }
  assert.equal(
    (await clients[1].from('menu_items').select('id').eq('restaurant_id', restaurants[0].id)).data
      .length,
    0,
  );
  assert(
    (await clients[1].storage.from('models').createSignedUrl(prefix + 'fixture.glb', 60)).error,
  );
  assert.notEqual(
    (await fetch(target.API_URL + '/storage/v1/object/public/models/' + prefix + 'fixture.glb'))
      .status,
    200,
  );
  const base = {
    ...env,
    ZAQOOTA_DOCKER: env.ZAQOOTA_DOCKER ?? 'docker',
    ZAQOOTA_LOCAL_FIXTURE: 'YES',
    PGHOST: '127.0.0.1',
    PGDATABASE: 'postgres',
    PGUSER: 'postgres',
    PGOPTIONS: '',
  };
  const sourceEnv = {
      ...base,
      PGPASSWORD: new URL(source.DB_URL).password,
      ZAQOOTA_DOCKER_DB_CONTAINER: 'supabase_db_zaqoota_recovery_source',
    },
    targetEnv = {
      ...base,
      PGPASSWORD: new URL(target.DB_URL).password,
      ZAQOOTA_DOCKER_DB_CONTAINER: 'supabase_db_zaqoota_recovery_target',
    };
  const sql =
      "select json_build_object('events',(select count(*) from public.menu_events),'rls',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','zaqoota_analytics') and c.relkind='r' and c.relrowsecurity),'constraints',(select count(*) from pg_constraint k join pg_namespace n on n.oid=k.connamespace where n.nspname in ('public','zaqoota_analytics')),'functions',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','zaqoota_analytics')))",
    before = JSON.parse(await postgresQuery(sql, sourceEnv)),
    after = JSON.parse(await postgresQuery(sql, targetEnv));
  assert.deepEqual(after, before);
  const expectedSchemas = await readApplicationSchemas(sourceEnv);
  assert.deepEqual(await readApplicationSchemas(targetEnv), expectedSchemas);
  const sourceBySchema = JSON.parse(await postgresQuery(applicationSchemaVerificationQuery, sourceEnv));
  const targetBySchema = JSON.parse(await postgresQuery(applicationSchemaVerificationQuery, targetEnv));
  assert.deepEqual(Object.keys(sourceBySchema).sort(), [...expectedSchemas].sort());
  assert.deepEqual(targetBySchema, sourceBySchema);
  assert(before.events > 0, 'Fixture must include recorded analytics activity');
  const report = await clients[0].rpc('get_owner_analytics', {
    p_restaurant: restaurants[0].id,
    p_days: 7,
  });
  assert.equal(report.error, null);
  assert.equal(Number(report.data.totals.item_view), before.events);
  assert.equal(
    (await clients[0].from('menu_items').update({ price: 124 }).eq('id', item)).error,
    null,
  );
  const menu = await clients[1].rpc('get_public_menu', { p_code: restaurants[0].public_code });
  assert.equal(menu.error, null);
  assert(menu.data.items.some((i) => Number(i.price) === 124));
  const recoveryEnv = {
    ...targetEnv,
    ZAQOOTA_RESTORE_URL: target.API_URL,
    ZAQOOTA_RESTORE_SERVICE_KEY: target.SERVICE_ROLE_KEY,
    ZAQOOTA_RESTORE_TARGET_IS_DISPOSABLE: 'YES',
    ZAQOOTA_BACKUP_KEY: (
      await fs.readFile(path.join(dir, 'independent-recovery.key'), 'utf8')
    ).trim(),
  };
  await assert.rejects(
    () => restoreSupabase(path.join(dir, 'verified-extraction'), recoveryEnv),
    /freshly bootstrapped/,
  );
  const evidence = {
    native_database_and_auth: true,
    storage_api_restore: true,
    files: hashes,
    independent_key_copy: true,
    simulated_offsite_not_r2: true,
    real_auth_login: true,
    tenant_read_and_storage_denials: true,
    menu_and_owner_edit: true,
    source_target_schema_and_analytics: { ...after, by_schema: targetBySchema },
    repeat_restore_refused: true,
  };
  await fs.writeFile(path.join(dir, 'evidence.json'), JSON.stringify(evidence, null, 2));
  await fs.writeFile(
    path.join(dir, 'application-fixtures.json'),
    JSON.stringify(
      {
        restaurants: restaurants.map((r) => r.id),
        users: users.map((u) => u.id),
        item,
        publicCode: restaurants[0].public_code,
      },
      null,
      2,
    ),
  );
  return evidence;
}
