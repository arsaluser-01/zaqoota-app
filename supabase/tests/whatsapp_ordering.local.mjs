// Usage: node supabase/tests/whatsapp_ordering.local.mjs <PGlite ESM entry point>
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const { PGlite } = await import(pathToFileURL(process.argv[2]).href);
const db = new PGlite();
const [a, b, unpublished, owner, foreignOwner, staff] = Array.from({ length: 6 }, randomUUID);
const call = async (name, ...values) => {
  const params = values.map((_, index) => '$' + (index + 1)).join(',');
  return (await db.query('select public.' + name + '(' + params + ') as data', values)).rows[0].data;
};
const read = code => call('get_public_whatsapp_ordering', code);
const settings = restaurant => call('get_owner_whatsapp_ordering', restaurant);
const save = (restaurant, enabled, phone, modes) => call('set_owner_whatsapp_ordering', restaurant, enabled, phone, modes);
const denied = error => error.code === '42501';
const invalid = error => error.code === '22023';

async function role(name, identity = '') {
  await db.exec('reset role; set role ' + name);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [identity]);
}

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table public.restaurants (id uuid primary key, public_code text unique, is_published boolean);
    create table public.restaurant_members (restaurant_id uuid, user_id uuid, role text);
  `);
  await db.query("insert into public.restaurants values ($1,'a',true),($2,'b',true),($3,'private',false)", [a, b, unpublished]);
  await db.query("insert into public.restaurant_members values ($1,$2,'owner'),($3,$4,'owner'),($5,$2,'owner'),($1,$6,'staff')",
    [a, owner, b, foreignOwner, unpublished, staff]);
  await db.exec(await readFile(new URL('../migrations/20261125212702_whatsapp_ordering.sql', import.meta.url), 'utf8'));

  await role('anon');
  assert.equal(await read('a'), null);
  await assert.rejects(() => settings(a), denied);
  await assert.rejects(() => save(a, true, '923001234567', ['dine_in']), denied);
  await assert.rejects(() => db.query('select * from zaqoota_ordering.whatsapp_settings'), denied);
  await role('authenticated', owner);
  assert.equal(await settings(a), null);
  await assert.rejects(() => settings(b), denied);
  await assert.rejects(() => save(b, true, '923001234567', ['dine_in']), denied);
  await assert.rejects(() => save(a, true, null, ['delivery']), invalid);
  await assert.rejects(() => save(a, true, '03001234567', ['delivery']), invalid);
  await assert.rejects(() => save(a, true, '923001234567', []), invalid);
  await assert.rejects(() => save(a, true, '923001234567', ['invalid']), invalid);
  await save(a, true, '923001234567', ['takeaway', 'dine_in', 'takeaway']);
  await save(unpublished, true, '923001234567', ['delivery']);
  const preferences = { enabled: true, phone: '923001234567', modes: ['dine_in', 'takeaway'] };
  assert.deepEqual(await settings(a), preferences);

  await role('authenticated', staff);
  await assert.rejects(() => settings(a), denied);
  await assert.rejects(() => save(a, false, null, []), denied);
  await role('authenticated', foreignOwner);
  await assert.rejects(() => settings(a), denied);
  await role('anon');
  assert.deepEqual(await read('a'), preferences);
  assert.equal(await read('b'), null);
  assert.equal(await read('private'), null);
  await role('authenticated', owner);
  await save(a, false, preferences.phone, preferences.modes);
  assert.deepEqual(await settings(a), { ...preferences, enabled: false });
  await role('anon');
  assert.equal(await read('a'), null);
  console.log('PASS synthetic PostgreSQL: owner-only access, tenant denial, published visibility, default and disabled states, normalized number and mode constraints.');
} finally {
  await db.close();
}
