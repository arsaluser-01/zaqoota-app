// Use an installed PGlite entry point. All tenant and menu data are synthetic.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const { PGlite } = await import(pathToFileURL(process.argv[2]).href);
const db = new PGlite();
const [a, b, c, owner, outsider, staff, category] = Array.from({ length: 7 }, randomUUID);
const denied = error => error.code === '42501';
const invalid = error => error.code === '22023';
const call = async (name, ...args) => {
  const params = args.map((_, index) => '$' + (index + 1)).join(',');
  return (await db.query('select public.' + name + '(' + params + ') as result', args)).rows[0].result;
};
const reserve = (id, actor, key) => call('reserve_menu_import', id, actor, key.repeat(64));
const row = { category: '  Drinks ', name: '  Mint Tea ', price: 250, currency: 'PKR', dietary: 'Vegan', description: null };
const commit = (restaurant, key, rows) => call('commit_menu_import', restaurant, key, JSON.stringify(rows));
async function role(name, id = '') {
  await db.exec('reset role; set role ' + name);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
}

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table public.restaurants (id uuid primary key);
    create table public.restaurant_members (restaurant_id uuid, user_id uuid, role text);
    create table public.categories (id uuid primary key default gen_random_uuid(), restaurant_id uuid references public.restaurants, name text, sort_order integer);
    create table public.menu_items (id uuid primary key default gen_random_uuid(), restaurant_id uuid references public.restaurants,
      category_id uuid references public.categories, name text, description text, price numeric, sort_order integer, is_available boolean, is_archived boolean);
  `);
  await db.query("insert into public.restaurants values ($1),($2),($3)", [a, b, c]);
  await db.query("insert into public.restaurant_members values ($1,$2,'owner'),($3,$4,'owner'),($5,$4,'owner'),($1,$6,'staff')", [a, owner, b, outsider, c, staff]);
  await db.query("insert into public.categories values ($1,$2,'Drinks',0)", [category, a]);
  await db.query("insert into public.menu_items (restaurant_id,category_id,name,description,price,sort_order,is_available,is_archived) values ($1,$2,'Tea','Current menu',100,0,true,false)", [a, category]);
  await db.exec(await readFile(new URL('../migrations/20261125215105_ai_menu_import.sql', import.meta.url), 'utf8'));

  await role('authenticated', owner);
  await assert.rejects(() => commit(a, randomUUID(), [row]), denied);
  await assert.rejects(() => reserve(a, owner, 'a'), denied);
  await assert.rejects(() => db.exec('select * from zaqoota_menu_import.extractions'), denied);
  await role('service_role');
  assert.deepEqual(await reserve(a, owner, 'a'), { state: 'disabled' });
  await db.exec('reset role; update zaqoota_menu_import.settings set enabled=true, restaurant_daily=2, global_daily=3');
  await role('service_role');
  await assert.rejects(() => reserve(a, outsider, 'a'), denied);
  await assert.rejects(() => reserve(a, staff, 'a'), denied);
  const reservation = await reserve(a, owner, 'a');
  assert.equal(reservation.state, 'reserved');
  assert.deepEqual(await reserve(a, owner, 'a'), { state: 'duplicate' });
  await call('finish_menu_import', reservation.id, JSON.stringify([row]), 'test-model', 1200, 450);
  assert.deepEqual(await reserve(a, owner, 'a'), { state: 'cached', items: [row] });
  const failed = await reserve(a, owner, 'b');
  await call('finish_menu_import', failed.id, null, 'test-model', 1200, 450);
  assert.deepEqual(await reserve(a, owner, 'b'), { state: 'duplicate' });
  assert.deepEqual(await reserve(a, owner, 'c'), { state: 'limit' });
  assert.equal((await reserve(b, outsider, 'a')).state, 'reserved');
  assert.deepEqual(await reserve(c, outsider, 'b'), { state: 'limit' });
  await db.exec('reset role');
  await db.query('delete from public.restaurants where id=$1', [b]);
  await role('service_role');
  assert.deepEqual(await reserve(c, outsider, 'b'), { state: 'limit' });
  await role('authenticated', staff);
  await assert.rejects(() => commit(a, randomUUID(), [row]), denied);
  await role('authenticated', owner);
  await assert.rejects(() => commit(b, randomUUID(), [row]), denied);
  await assert.rejects(() => commit(a, randomUUID(), [{ ...row, category: 'New category' }, { ...row, price: null }]), invalid);
  const key = randomUUID();
  const selected = [row, { ...row, name: 'Tea', price: 200 }];
  const summary = { imported: 1, skipped: 1, categories: 0 };
  assert.deepEqual(await commit(a, key, selected), summary);
  assert.deepEqual(await commit(a, key, selected), summary);
  await assert.rejects(() => commit(a, key, [row]), invalid);
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int as count from public.categories')).rows[0].count, 1);
  const dishes = (await db.query('select name,description,price,is_available from public.menu_items order by sort_order')).rows;
  assert.deepEqual(dishes, [
    { name: 'Tea', description: 'Current menu', price: '100', is_available: true },
    { name: 'Mint Tea', description: 'Dietary information: Vegan', price: '250', is_available: false },
  ]);
  assert.equal(Number((await db.query("select estimated_usd from zaqoota_menu_import.extractions where state='done'")).rows[0].estimated_usd), 0.000345);
  console.log('PASS synthetic PostgreSQL: kill switch, owner and tenant guard, duplicate reservations, both quotas, token costs, atomic import and idempotency.');
} finally {
  await db.close();
}
