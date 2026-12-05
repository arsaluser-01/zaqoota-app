import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const migrations = new URL('../../../supabase/migrations/', import.meta.url);
const read = (file) => readFile(new URL(file, migrations), 'utf8');
const [baseline, queue, shift, options, candidate] = await Promise.all([
  '20261129112240_central_table_orders.sql',
  '20261204141314_keep_open_table_orders_in_staff_queue.sql',
  '20261130130000_staff_shift_assignments.sql',
  '20261129124244_dish_options_and_structured_menu_import.sql',
  '20261205181000_no_empty_cart_sessions.sql',
].map(read));
function fn(sql, declaration) {
  const start = sql.indexOf(declaration);
  const end = sql.indexOf('$$;', sql.indexOf('$$', start) + 2);
  assert(start >= 0 && end > start, declaration);
  return sql.slice(start, end + 3);
}
const db = new PGlite();
const passed = [];
const uid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const quote = n => "'" + uid(n) + "'";
const value = async (sql, ...params) => (await db.query(sql, params)).rows[0].value;
const check = async (name, test) => { await test(); passed.push(name); };
const connect = (table, token) => value('select public.connect_table_order_session($1,$2,$3) as value', 'fixture', table, uid(token));
const guestRead = (table, token) => value('select public.get_customer_table_order($1,$2,$3) as value', 'fixture', table, uid(token));
const submit = (table, token, key) => value(
  'select public.submit_table_order($1,$2,$3,$4,$5) as value',
  'fixture', table, uid(token), uid(key), JSON.stringify([{id:uid(2), quantity:2}]),
);
const queueRead = () => value('select public.get_staff_order_queue($1) as value', uid(1));
const roster = () => value("select (public.service_manager_settings($1)->'staff'->0->>'active_sessions')::int as value", uid(1));
const sessionCount = table => value(
  'select count(*)::int as value from zaqoota_orders.dining_sessions where table_key=$1', table,
);
try {
  // Representative prerequisites only. No network or hosted Supabase instance.
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema zaqoota_billing; create schema zaqoota_service;
    create schema zaqoota_offers; create schema zaqoota_menu_import;
    create table public.restaurants(id uuid primary key, public_code text, is_published bool, currency text);
    create table public.menu_items(id uuid primary key, restaurant_id uuid, name text, price numeric,
      is_available bool, is_archived bool, order_options jsonb);
    create table public.table_service_requests(restaurant_id uuid, status text, created_at timestamptz,
      assigned_to uuid, accepted_by uuid, completed_by uuid, completed_at timestamptz);
    create table auth.users(id uuid primary key, email text);
    create table zaqoota_service.active_tables(restaurant_id uuid, table_key text);
    create table zaqoota_service.staff_table_assignments(restaurant_id uuid, table_key text, user_id uuid);
    create table zaqoota_service.staff(restaurant_id uuid, user_id uuid, role text, display_name text, availability text);
    create table zaqoota_service.escalation_rules(restaurant_id uuid, reminder_minutes int, manager_minutes int, critical_minutes int);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('qa.actor',true),'')::uuid $$;
    create function zaqoota_service.can_manage(uuid) returns bool language sql stable as
      $$ select coalesce(auth.uid() = ${quote(3)}, false) $$;
    create function zaqoota_service.can_work(uuid) returns bool language sql stable as
      $$ select coalesce(auth.uid() in (${quote(3)},${quote(4)}), false) $$;
    create function zaqoota_billing.entitlement(uuid) returns jsonb language sql as $$ select '{"menu":true}'::jsonb $$;
    create function zaqoota_offers.snapshot(uuid,timestamptz) returns jsonb language sql as $$ select '{}'::jsonb $$;
    insert into public.restaurants values (${quote(1)},'fixture',true,'PKR');
    insert into public.menu_items values (${quote(2)},${quote(1)},'Fixture dish',65,true,false,'[]');
    insert into auth.users values (${quote(4)},'fixture@example.invalid');
    insert into zaqoota_service.staff values (${quote(1)},${quote(4)},'waiter','Fixture waiter','available');
    insert into zaqoota_service.active_tables values (${quote(1)},'1'),(${quote(1)},'2'),(${quote(1)},'3');
    insert into zaqoota_service.staff_table_assignments values
      (${quote(1)},'1',${quote(4)}),(${quote(1)},'2',${quote(4)});
    select set_config('qa.actor',${quote(3)},false);
  `);
  await db.exec(baseline);
  await db.exec(fn(options, 'create or replace function zaqoota_menu_import.valid_order_options('));
  await db.exec(fn(options, 'create or replace function public.submit_table_order('));
  // Staff summary fixture represents the unchanged enrichment layer.
  await db.exec(`create function zaqoota_orders.staff_batch_summary(id uuid) returns jsonb language sql as
    $$ select zaqoota_orders.batch_summary(id) $$;`);
  await db.exec(queue);
  await db.exec(fn(shift, 'create or replace function public.service_manager_settings('));

  await check('baseline: cart-only connection marks a table active in both staff views', async () => {
    assert.equal((await value('select public.open_table_order_session($1,$2,$3) as value','fixture','2',uid(10))).status,'ready');
    assert.equal(await sessionCount('2'),1);
    assert.equal((await queueRead()).sessions.length,1);
    assert.equal(await roster(),1);
  });
  await db.exec(candidate);
  await check('existing empty sessions are hidden without deleting history', async () => {
    assert.equal((await queueRead()).sessions.length,0);
    assert.equal(await roster(),0);
    assert.equal(await sessionCount('2'),1);
    assert.deepEqual(await connect('2',11),{status:'ready',table_key:'2'});
  });
  await check('valid idle QR and repeated cart checks create no session or token rows', async () => {
    assert.equal(await guestRead('1',12),null);
    assert.deepEqual(await connect('1',12),{status:'ready',table_key:'1'});
    assert.deepEqual(await connect('1',13),{status:'ready',table_key:'1'});
    assert.equal(await sessionCount('1'),0);
    assert.equal(await value('select count(*)::int as value from zaqoota_orders.session_access'),1);
    assert.equal(await guestRead('1',12),null);
  });
  await check('inactive QR remains unavailable', async () => {
    assert.deepEqual(await connect('99',12),{status:'unavailable'});
    assert.equal(await sessionCount('99'),0);
  });
  let placed;
  await check('sending first order opens exactly one session and marks one table active', async () => {
    placed = await submit('1',12,20);
    assert.equal(placed.status,'submitted');
    assert.equal(placed.batch.estimated_total,130);
    assert.equal(await sessionCount('1'),1);
    assert.equal((await queueRead()).sessions.length,1);
    assert.equal(await roster(),1);
  });
  await check('second diner on the same active table joins and sees the existing order', async () => {
    assert.equal(await guestRead('1',13),null);
    assert.equal((await connect('1',13)).session_id,placed.batch.session_id);
    assert.equal((await guestRead('1',13)).batches[0].id,placed.batch.id);
    assert.equal((await connect('1',13)).session_id,placed.batch.session_id);
    assert.equal(await sessionCount('1'),1);
  });
  await check('orders at another table do not increase the assigned waiter count', async () => {
    await submit('3',14,21);
    await db.query("select set_config('qa.actor',$1,false)",[uid(4)]);
    assert.deepEqual((await queueRead()).sessions.map(s => s.table_key),['1']);
    await db.query("select set_config('qa.actor',$1,false)",[uid(3)]);
    assert.equal((await queueRead()).sessions.length,2);
    assert.equal(await roster(),1);
  });
  await check('served order stays visible to staff until normal close', async () => {
    for (const action of ['accept','serve']) assert.equal(
      await value('select public.transition_table_order($1,$2,$3,null) as value', uid(1), placed.batch.id, action), true);
    assert.equal(await roster(),1);
    assert.equal(await value('select public.close_table_order_session($1,$2) as value',uid(1),placed.batch.session_id),true);
    assert.equal((await queueRead()).sessions.find(s => s.table_key==='1').status,'closed');
    assert.equal(await roster(),0);
  });
  await check('new diner after table turnover never joins the closed session', async () => {
    assert.deepEqual(await connect('1',15),{status:'ready',table_key:'1'});
    assert.equal(await guestRead('1',15),null);
    assert.equal(await sessionCount('1'),1);
    const next = await submit('1',15,22);
    assert.equal(next.status,'submitted');
    assert.notEqual(next.batch.session_id,placed.batch.session_id);
    assert.equal(await sessionCount('1'),2);
  });
  console.log(JSON.stringify({
    database: await value('select version() as value'),
    scope:'Exact source migrations/functions on representative in-memory schema; entitlement, offer and role prerequisites fixture-only.',
    baseline:'c933501113d07e5132f640559e1a1330080fe8a7',
    passed,
    hosted_changes:false,
  },null,2));
} finally { await db.close(); }
