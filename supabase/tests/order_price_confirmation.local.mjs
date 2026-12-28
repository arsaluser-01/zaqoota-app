// Proves that a guest is never charged a price they did not see, on the complete structure staging runs.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { buildStructure } from '../../scripts/admin/cart-session-qa/structure.mjs';

const { PGlite } = await import(process.argv[2] ? pathToFileURL(process.argv[2]).href : '@electric-sql/pglite');
const db = await buildStructure(PGlite);
process.on('uncaughtException', error => { console.error([error.message, error.detail, error.where].filter(Boolean).join('\n')); process.exit(1); });
const id = n => `a0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const one = async (sql, args) => (await db.query(sql, args)).rows[0].v;
const [restaurant, owner, dish, side, customer] = [1, 2, 3, 4, 5].map(id);

await db.query(`insert into auth.users(id,email,email_confirmed_at) values ($1,'owner@example.test',now()),($2,'guest@example.test',now())`, [owner, customer]);
await db.query(`insert into public.restaurants(id,public_code,slug,name) values ($1,'pricecode','price','Price')`, [restaurant]);
await db.query('insert into zaqoota_billing.legacy_access(restaurant_id) values ($1) on conflict do nothing', [restaurant]);
await db.query(`insert into public.restaurant_members values ($1,$2,'owner')`, [restaurant, owner]);
await db.query(`insert into public.categories(id,restaurant_id,name) values ($1,$2,'Food')`, [id(9), restaurant]);
await db.query(`insert into public.menu_items(id,restaurant_id,category_id,name,price) values ($1,$3,$4,'Burger',250),($2,$3,$4,'Fries',100.5)`, [dish, side, restaurant, id(9)]);
await db.query('insert into zaqoota_service.settings values ($1,true)', [restaurant]);
await db.query(`insert into zaqoota_service.active_tables select $1, 't' || n from generate_series(1,9) n`, [restaurant]);
await db.query('update public.restaurants set is_published=true where id=$1', [restaurant]);

const as = async (role, sql, args) => {
  await db.query(`select set_config('request.jwt.claims',$1,false)`, [JSON.stringify(role === 'anon' ? { role } : { role: 'authenticated', sub: customer })]);
  await db.exec(`set role ${role === 'anon' ? 'anon' : 'authenticated'}`);
  try { return await one(sql, args); } finally { await db.exec('reset role'); }
};
const send = (table, key, lines, fn = 'submit_table_order', role = 'anon') => {
  const loyalty = fn.endsWith('_with_loyalty');
  return as(role, `select public.${fn}('pricecode',$1,$2,$3,$4${loyalty ? ',null' : ''}) v`, [table, id(50), id(key), JSON.stringify(lines)]);
};
const line = (item, expected, quantity = 1) => ({ id: item, quantity, ...(expected === undefined ? {} : { expected_unit_price: expected }) });
const count = async () => [await one('select count(*)::int v from zaqoota_orders.order_batches'), await one('select count(*)::int v from zaqoota_orders.order_lines'),
  await one('select count(*)::int v from zaqoota_orders.dining_sessions'), await one('select count(*)::int v from zaqoota_orders.session_access')];
const price = value => db.query('update public.menu_items set price=$2 where id=$1', [dish, value]);

// The price the guest saw is still right.
let result = await send('t1', 100, [line(dish, 250), line(side, 100.5, 2)]);
assert.equal(result.status, 'submitted'); assert.equal(result.batch.estimated_total, 451);

// Changed: nothing is kept, through every path a guest can use, and the new price is reported.
await price(999);
const before = await count();
for (const [fn, role] of [['submit_table_order', 'anon'], ['foodlantern_submit_table_order_with_loyalty', 'anon'],
  ['customer_submit_table_order', 'customer'], ['foodlantern_customer_submit_table_order_with_loyalty', 'customer']]) {
  assert.deepEqual(await send('t2', 101, [line(side, 100.5), line(dish, 250)], fn, role),
    { status: 'price_changed', changes: [{ position: 2, unit_price: 999 }] }, fn);
  assert.deepEqual(await count(), before, `${fn} must leave no order, line or visit behind`);
}
// A lower price is reported too, and the same key works once the guest agrees.
result = await send('t2', 101, [line(side, 200), line(dish, 999)]);
assert.deepEqual(result, { status: 'price_changed', changes: [{ position: 1, unit_price: 100.5 }] });
result = await send('t2', 101, [line(side, 100.5), line(dish, 999)]);
assert.equal(result.status, 'submitted'); assert.equal(result.replayed, false);

// A lost reply followed by a price change finds the saved order. It is not questioned or sent twice.
await price(1200);
const saved = await count();
for (const expected of [999, 1200]) {
  result = await send('t2', 101, [line(side, 100.5), line(dish, expected)]);
  assert.equal(result.replayed, true); assert.equal(result.batch.estimated_total, 1099.5);
}
assert.deepEqual(await count(), saved);

// Older app versions send no expected price and keep working.
result = await send('t3', 102, [line(dish)]);
assert.equal(result.status, 'submitted'); assert.equal(result.batch.estimated_total, 1200);

// A broken value is refused, and guests cannot call the private function to skip the check.
for (const bad of ['250', null, -1, true, {}, 1e30])
  await assert.rejects(send('t4', 103, [line(dish, bad)]), { code: '22023' }, JSON.stringify(bad));
for (const role of ['anon', 'customer'])
  await assert.rejects(as(role, `select zaqoota_orders.place_table_order('pricecode','t4',$1,$2,'[]') v`, [id(50), id(104)]), { code: '42501' });
assert.deepEqual((await send('missing', 105, [line(dish, 1200)])), { status: 'unavailable' });

console.log('PASS: changed prices are refused without a trace on all four guest paths, replays and older apps still work');
await db.close();
