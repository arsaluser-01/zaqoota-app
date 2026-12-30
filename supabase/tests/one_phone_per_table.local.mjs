// Proves that one guest phone orders for each open table visit, and that only a manager can hand the table to another.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { buildStructure } from '../../scripts/admin/cart-session-qa/structure.mjs';

const { PGlite } = await import(process.argv[2] ? pathToFileURL(process.argv[2]).href : '@electric-sql/pglite');
const db = await buildStructure(PGlite);
process.on('uncaughtException', error => { console.error([error.message, error.detail, error.where].filter(Boolean).join('\n')); process.exit(1); });
const id = n => `a0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const one = async (sql, args) => (await db.query(sql, args)).rows[0].v;
const [restaurant, owner, manager, waiter, dish, customer] = [1, 2, 3, 4, 5, 6].map(id);

await db.query(`insert into auth.users(id,email,email_confirmed_at) select u, u || '@example.test', now() from unnest($1::uuid[]) u`, [[owner, manager, waiter, customer]]);
await db.query(`insert into public.restaurants(id,public_code,slug,name) values ($1,'phonecode','phone','Phone')`, [restaurant]);
await db.query('insert into zaqoota_billing.legacy_access(restaurant_id) values ($1) on conflict do nothing', [restaurant]);
await db.query(`insert into public.restaurant_members values ($1,$2,'owner')`, [restaurant, owner]);
await db.query(`insert into zaqoota_service.staff(restaurant_id,user_id,role) values ($1,$2,'manager'),($1,$3,'waiter')`, [restaurant, manager, waiter]);
await db.query(`insert into public.categories(id,restaurant_id,name) values ($1,$2,'Food')`, [id(9), restaurant]);
await db.query(`insert into public.menu_items(id,restaurant_id,category_id,name,price) values ($1,$2,$3,'Burger',250)`, [dish, restaurant, id(9)]);
await db.query('insert into zaqoota_service.settings values ($1,true)', [restaurant]);
await db.query(`insert into zaqoota_service.active_tables select $1, 't' || n from generate_series(1,9) n`, [restaurant]);
await db.query(`insert into zaqoota_service.staff_table_assignments(restaurant_id,table_key,user_id) values ($1,'t1',$2)`, [restaurant, waiter]);
await db.query('update public.restaurants set is_published=true where id=$1', [restaurant]);

// Nobody signed in is a guest phone.
const as = async (user, sql, args) => {
  await db.query(`select set_config('request.jwt.claims',$1,false)`, [JSON.stringify(user ? { role: 'authenticated', sub: user } : { role: 'anon' })]);
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`);
  try { return await one(sql, args); } finally { await db.exec('reset role'); }
};
const lines = JSON.stringify([{ id: dish, quantity: 1 }]);
let key = 1000;
const connect = (table, phone, user) => as(user, `select public.connect_table_order_session('phonecode',$1,$2) v`, [table, id(phone)]);
const read = (table, phone) => as(null, `select public.get_customer_table_order('phonecode',$1,$2) v`, [table, id(phone)]);
const bill = (table, phone) => as(null, `select public.foodlantern_guest_bill('phonecode',$1,$2) v`, [table, id(phone)]);
const send = async (table, phone, { fn = 'submit_table_order', user = null } = {}) => {
  // Past the two-second pause between orders.
  await db.query(`update zaqoota_orders.order_batches set created_at=created_at-interval '1 minute'`);
  return as(user, `select public.${fn}('phonecode',$1,$2,$3,$4${fn.endsWith('_with_loyalty') ? ',null' : ''}) v`, [table, id(phone), id(key++), lines]);
};
const staffSend = async (table, device, user = manager) => {
  await db.query(`update zaqoota_orders.order_batches set created_at=created_at-interval '1 minute'`);
  return as(user, 'select public.submit_staff_table_order($1,$2,$3,$4,$5) v', [restaurant, table, id(device), id(key++), lines]);
};
const release = (session, user = manager) => as(user, 'select public.allow_new_table_phone($1,$2) v', [restaurant, session]);
const orders = table => one(`select count(*)::int v from zaqoota_orders.order_batches b join zaqoota_orders.dining_sessions s on s.id=b.session_id where s.table_key=$1`, [table]);
const finish = async (session, action) => {
  for (const { id: batch } of (await db.query(`select id from zaqoota_orders.order_batches where session_id=$1 and status='submitted'`, [session])).rows)
    for (const step of action === 'serve' ? ['accept', 'serve'] : ['cancel'])
      assert.equal(await as(manager, 'select public.transition_table_order($1,$2,$3,$4) v', [restaurant, batch, step, step === 'cancel' ? 'Not at the table' : null]), true);
};

// The first phone to order has the table and can keep ordering.
assert.deepEqual(await connect('t1', 50), { status: 'ready', table_key: 't1' });
const first = await send('t1', 50);
const visit = first.batch.session_id;
assert.equal((await connect('t1', 50)).session_id, visit);
assert.equal((await send('t1', 50)).batch.batch_no, 2);

// Every other phone sees nothing and changes nothing, on every path a guest can use.
assert.deepEqual(await connect('t1', 51), { status: 'in_use', table_key: 't1' });
assert.equal(await read('t1', 51), null);
assert.equal((await bill('t1', 51)).status, 'unavailable');
for (const [fn, user] of [['submit_table_order', null], ['foodlantern_submit_table_order_with_loyalty', null],
  ['customer_submit_table_order', customer], ['foodlantern_customer_submit_table_order_with_loyalty', customer]])
  assert.deepEqual(await send('t1', 51, { fn, user }), { status: 'unavailable' }, fn);
assert.equal(await read('t1', 51), null);
assert.equal(await orders('t1'), 2);

// The older join function cannot be used to get around this.
await assert.rejects(as(null, `select public.open_table_order_session('phonecode','t1',$1) v`, [id(51)]), { code: '42883' });

// Forty other phones neither get in nor lock the real guest out.
for (let n = 100; n < 140; n++) assert.equal((await connect('t1', n)).status, 'in_use');
assert.equal((await send('t1', 50)).status, 'submitted');

// Opening a cart at a free table does not take it from the guests who order there.
for (let n = 100; n < 140; n++) assert.equal((await connect('t2', n)).status, 'ready');
assert.equal((await send('t2', 60)).status, 'submitted');

// Staff can add orders without taking the guest's place, and without being blocked by it.
assert.equal((await staffSend('t1', 70)).status, 'submitted');
assert.equal((await staffSend('t1', 71, waiter)).status, 'submitted');
const byStaff = await staffSend('t3', 70);
assert.deepEqual(await connect('t3', 80), { status: 'ready', table_key: 't3' });
assert.equal(await read('t3', 80), null, 'opening the link must not show an order staff entered');
assert.equal((await send('t3', 80)).batch.session_id, byStaff.batch.session_id);
assert.equal((await connect('t3', 81)).status, 'in_use');
assert.equal((await staffSend('t3', 70)).status, 'submitted');

// Only an owner or manager of this restaurant can hand the table to a new phone.
for (const user of [null, customer, waiter]) await assert.rejects(release(visit, user), { code: '42501' });
await assert.rejects(as(owner, 'select public.allow_new_table_phone($1,$2) v', [id(999), visit]), { code: '42501' });
assert.equal(await release(visit), true);
assert.equal(await release(visit), false, 'nothing left to release');
assert.equal(await read('t1', 50), null);
assert.equal((await connect('t1', 50)).status, 'in_use', 'the old phone must not take the table back');
assert.deepEqual(await send('t1', 50), { status: 'unavailable' });
assert.deepEqual(await connect('t1', 51), { status: 'ready', table_key: 't1' });
assert.equal((await send('t1', 51)).batch.session_id, visit, 'the visit and its bill continue');
assert.equal((await read('t1', 51)).batches.length, 6);
assert.equal((await connect('t1', 52)).status, 'in_use');
assert.equal((await staffSend('t1', 70)).status, 'submitted', 'staff devices are not released');
assert.equal(await release(visit, owner), true);

// After the visit closes, the table is free and the old phone gets nothing of the next visit.
await finish(first.batch.session_id, 'serve');
await db.query(`update zaqoota_orders.dining_sessions set status='closed', closed_at=now() where id=$1`, [visit]);
assert.equal(await release(visit), false, 'a closed visit has no phone to release');
const next = await send('t1', 90);
assert.equal(next.status, 'submitted'); assert.notEqual(next.batch.session_id, visit);
assert.deepEqual(await send('t1', 51), { status: 'unavailable' });
assert.equal((await connect('t1', 51)).status, 'in_use');
await finish(next.batch.session_id, 'serve');
await db.query(`update zaqoota_orders.dining_sessions set status='closed', closed_at=now() where id=$1`, [next.batch.session_id]);
assert.equal((await send('t1', 91)).status, 'submitted');
assert.equal((await connect('t1', 90)).status, 'in_use');
assert.equal((await read('t1', 90)).session_id, next.batch.session_id, 'a paid guest still sees only their own visit');

// A stranger who ordered first is removed by cancelling and releasing. The real guest continues.
const stranger = await send('t4', 95);
await finish(stranger.batch.session_id, 'cancel');
assert.equal(await release(stranger.batch.session_id), true);
assert.deepEqual(await send('t4', 95), { status: 'unavailable' });
assert.equal((await send('t4', 96)).status, 'submitted');

assert.deepEqual(await connect('missing', 50), { status: 'unavailable' });
console.log('PASS: one guest phone per open table, strangers and extra phones see nothing, and only a manager can release a table');
await db.close();
