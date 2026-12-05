import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const migrations = new URL('../../../supabase/migrations/', import.meta.url);
const read = (file) => readFile(new URL(file, migrations), 'utf8');
const [baseline, queue, shift, options, candidate, service, manager, staffOrder, notes, staffSummary] = await Promise.all([
  '20261129112240_central_table_orders.sql',
  '20261204141314_keep_open_table_orders_in_staff_queue.sql',
  '20261130130000_staff_shift_assignments.sql',
  '20261129124244_dish_options_and_structured_menu_import.sql',
  '20261205181000_no_empty_cart_sessions.sql',
  '20261125204902_staff_service_requests.sql',
  '20261128173000_staff_roles_and_menu_permissions.sql',
  '20261130100000_staff_assisted_ordering.sql',
  '20261130100553_staff_order_preparation_notes.sql',
  '20261130101111_staff_order_attribution_name.sql',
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
const guestRead = (table, token) => value('select public.get_customer_table_order($1,$2,$3) as value', 'fixture', table, uid(token));
const submit = (table, token, key) => value(
  'select public.submit_table_order($1,$2,$3,$4,$5) as value',
  'fixture', table, uid(token), uid(key), JSON.stringify([{id:uid(2), quantity:2}]),
);
const queueRead = () => value('select public.get_staff_order_queue($1) as value', uid(1));
const roster = () => value("select (public.service_manager_settings($1)->'staff'->0->>'active_sessions')::int as value", uid(1));
try {
  // Representative prerequisites only. No network or hosted Supabase instance.
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema zaqoota_billing; create schema zaqoota_service;
    create schema zaqoota_offers; create schema zaqoota_menu_import;
    create table public.restaurants(id uuid primary key, public_code text, is_published bool, currency text);
    create table public.restaurant_members(restaurant_id uuid, user_id uuid, role text);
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
    create function zaqoota_billing.entitlement(uuid) returns jsonb language sql as $$ select '{"menu":true}'::jsonb $$;
    create function zaqoota_offers.snapshot(uuid,timestamptz) returns jsonb language sql as $$ select '{}'::jsonb $$;
    insert into public.restaurants values (${quote(1)},'fixture',true,'PKR'),(${quote(7)},'another-fixture',true,'PKR');
    insert into public.restaurant_members values (${quote(1)},${quote(3)},'owner'),(${quote(7)},${quote(6)},'owner');
    insert into public.menu_items values (${quote(2)},${quote(1)},'Fixture dish',65,true,false,'[]'),(${quote(8)},${quote(7)},'Other fixture dish',30,true,false,'[]');
    insert into auth.users values (${quote(4)},'waiter@example.invalid'),(${quote(5)},'manager@example.invalid'),(${quote(3)},'owner@example.invalid');
    insert into zaqoota_service.staff values (${quote(1)},${quote(4)},'waiter','Fixture waiter','available'),(${quote(1)},${quote(5)},'manager','Fixture manager','available');
    insert into zaqoota_service.active_tables values (${quote(1)},'1'),(${quote(1)},'2'),(${quote(1)},'3'),(${quote(7)},'1');
    insert into zaqoota_service.staff_table_assignments values
      (${quote(1)},'1',${quote(4)}),(${quote(1)},'2',${quote(4)});
    select set_config('qa.actor',${quote(3)},false);
  `);
  await db.exec(fn(service, 'create function zaqoota_service.is_owner('));
  await db.exec(fn(service, 'create function zaqoota_service.can_work('));
  await db.exec(fn(manager, 'create function zaqoota_service.can_manage('));
  await db.exec(baseline);
  await db.exec(fn(options, 'create or replace function zaqoota_menu_import.valid_order_options('));
  await db.exec(fn(options, 'create or replace function public.submit_table_order('));
  await db.exec(staffOrder);
  await db.exec(notes);
  await db.exec(staffSummary);
  await db.exec(queue);
  await db.exec(fn(shift, 'create or replace function public.service_manager_settings('));

  await db.exec(candidate);
  // All rows and identities are disposable. The actor selector simulates the normal signed-in identity.
  const as = async (actor, run) => {
    await db.exec('set role authenticated');
    await db.query("select set_config('qa.actor',$1,false)",[uid(actor)]);
    try { return await run(); } finally { await db.exec('reset role'); }
  };
  const transition = (id, action, reason=null) =>
    value('select public.transition_table_order($1,$2,$3,$4) as value',uid(1),id,action,reason);
  const close = id => value('select public.close_table_order_session($1,$2) as value',uid(1),id);
  const first = (await submit('1',12,20)).batch;
  const second = (await submit('3',13,21)).batch;
  const other = await value('select public.submit_table_order($1,$2,$3,$4,$5) as value',
    'another-fixture','1',uid(14),uid(22),JSON.stringify([{id:uid(8),quantity:1}]));
  assert.equal(other.status,'submitted');
  await db.query('update zaqoota_orders.order_batches set submitted_by=$1 where id=$2',[uid(4),first.id]);
  await db.query('insert into zaqoota_orders.staff_order_line_notes(line_id,restaurant_id,preparation_note) values ($1,$2,$3)',
    [first.lines[0].id,uid(1),'Synthetic note']);

  await check('owner sees both active tables in their restaurant', async () => {
    const q=await as(3,queueRead);
    assert.deepEqual(q.sessions.map(s=>s.table_key).sort(),['1','3']);
    assert.equal(q.orders.length,2);
  });
  await check('manager sees both tables and the assigned waiter workload', async () => {
    const q=await as(5,queueRead);
    assert.deepEqual(q.sessions.map(s=>s.table_key).sort(),['1','3']);
    assert.equal(await as(5,roster),1);
  });
  await check('assigned waiter dashboard shows just their table and can confirm the order', async () => {
    const q=await as(4,queueRead);
    assert.deepEqual(q.sessions.map(s=>s.table_key),['1']);
    assert.deepEqual(q.orders.map(o=>o.id),[first.id]);
    assert.equal(await as(4,()=>transition(first.id,'accept')),true);
    assert.equal((await as(5,queueRead)).orders.find(o=>o.id===first.id).status,'confirmed');
  });
  await check('only staff view includes the preparation note and staff attribution', async () => {
    const q=await as(4,queueRead);
    assert.equal(q.orders[0].submitted_by_name,'Fixture waiter');
    assert.equal(q.orders[0].lines[0].preparation_note,'Synthetic note');
    const guest=await guestRead('1',12);
    assert.equal(Object.hasOwn(guest.batches[0].lines[0],'preparation_note'),false);
  });
  await check('manager cannot close a table before its pending order is served', async () => {
    await assert.rejects(as(5,()=>close(first.session_id)),{code:'23514'});
    assert.equal((await as(5,queueRead)).sessions.find(s=>s.id===first.session_id).status,'open');
  });
  await check('waiter can mark the assigned order served, but only manager or owner can close', async () => {
    assert.equal(await as(4,()=>transition(first.id,'serve')),true);
    await assert.rejects(as(4,()=>close(first.session_id)),{code:'42501'});
    assert.equal(await as(5,()=>close(first.session_id)),true);
    const q=await as(5,queueRead);
    assert.equal(q.sessions.find(s=>s.id===first.session_id).status,'closed');
    assert.equal(q.orders.find(o=>o.id===first.id).status,'served');
  });
  await check('owner can cancel with a reason and close a separate table', async () => {
    assert.equal(await as(3,()=>transition(second.id,'cancel','Test guest changed their mind')),true);
    assert.equal(await as(3,()=>close(second.session_id)),true);
    const order=(await as(3,queueRead)).orders.find(o=>o.id===second.id);
    assert.equal(order.status,'cancelled');
    assert.equal(order.cancellation_reason,'Test guest changed their mind');
  });
  await check('the other restaurant’s owner still sees only their own open order', async () => {
    const q=await as(6,()=>value('select public.get_staff_order_queue($1) as value',uid(7)));
    assert.deepEqual(q.orders.map(o=>o.id),[other.batch.id]);
    assert.equal(q.sessions[0].status,'open');
  });
  console.log(JSON.stringify({
    database: await value('select version() as value'),
    scope:'Current order, role and queue SQL on representative isolated fixtures. Signed-in identities simulated via PostgreSQL roles; no hosted sign-in, data changes, or real orders.',
    deployed_source:'732cc2313e9089d88bebb37db5b4601166ae7620',
    passed,
  },null,2));
} finally { await db.close(); }
