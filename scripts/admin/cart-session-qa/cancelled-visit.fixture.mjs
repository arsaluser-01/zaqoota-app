import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

// Representative tables only. Run the exact migration without any hosted access.
const db = new PGlite();
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const venue = id(1), other = id(2), owner = id(3), manager = id(4), waiter = id(5);
const rows = async (sql, args = []) => (await db.query(sql, args)).rows;
const value = async (sql, args = []) => (await rows(sql, args))[0]?.value;
const close = (n, v = venue) => value('select public.foodlantern_close_cancelled_visit($1,$2) as value', [v,id(n)]);
const actor = who => value("select set_config('qa.actor',$1,false) as value", [who]);
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema zaqoota_service; create schema zaqoota_orders; create schema zaqoota_visit_billing;
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('qa.actor',true),'')::uuid$$;
    create function zaqoota_service.can_manage(venue uuid) returns boolean language sql stable as
      $$select venue='${venue}' and auth.uid() in ('${owner}','${manager}')$$;
    create table zaqoota_orders.dining_sessions(id uuid primary key, restaurant_id uuid, status text, closed_at timestamptz);
    create table zaqoota_orders.order_batches(restaurant_id uuid, session_id uuid, status text);
    create table zaqoota_orders.activity_events(restaurant_id uuid, session_id uuid, actor_user_id uuid, action text, reason text);
    create table zaqoota_visit_billing.visit_terms(restaurant_id uuid, session_id uuid);
    create table zaqoota_visit_billing.bill_requests(restaurant_id uuid, session_id uuid, requested_at timestamptz, issued_at timestamptz, mismatch_at timestamptz);
    create table zaqoota_visit_billing.bills(restaurant_id uuid, session_id uuid);
    create table zaqoota_visit_billing.payments(restaurant_id uuid, session_id uuid);
    create table zaqoota_visit_billing.awards(restaurant_id uuid, session_id uuid);
  `);
  await db.exec(await readFile(new URL('../../../supabase/migrations/20261220213200_close_cancelled_visit.sql', import.meta.url), 'utf8'));
  const visits = [
    [11,['cancelled','cancelled']], [12,['cancelled']], [13,['cancelled','served']],
    [14,['cancelled','confirmed']], [15,['cancelled','submitted']], [16,[]],
    [17,['cancelled']], [18,['cancelled']], [19,['cancelled']], [20,['cancelled']],
    [21,['cancelled']], [22,['cancelled']], [23,['cancelled']],
  ];
  for (const [n, statuses] of visits) {
    const r = n === 22 ? other : venue;
    await rows("insert into zaqoota_orders.dining_sessions values($1,$2,'open',null)", [id(n),r]);
    if (n !== 21) await rows("insert into zaqoota_visit_billing.visit_terms values($1,$2)", [r,id(n)]);
    for (const status of statuses) await rows("insert into zaqoota_orders.order_batches values($1,$2,$3)", [r,id(n),status]);
  }
  await rows("insert into zaqoota_visit_billing.bill_requests values($1,$2,now(),null,null),($1,$3,now(),now(),null),($1,$4,now(),now(),now())", [venue,id(12),id(17),id(18)]);
  await rows("insert into zaqoota_visit_billing.bills values($1,$2),($1,$3)", [venue,id(19),id(20)]);
  await rows("insert into zaqoota_visit_billing.payments values($1,$2)", [venue,id(20)]);
  const entitlement = role => value("select has_function_privilege($1,'public.foodlantern_close_cancelled_visit(uuid,uuid)','execute') as value",[role]);
  for (const role of ['anon','service_role']) assert.equal(await entitlement(role),false,role);
  assert.equal(await entitlement('authenticated'),true);
  await db.exec('set role authenticated');
  await actor('');
  await assert.rejects(close(11), { code: '42501' });
  await actor(waiter);
  await assert.rejects(close(11), { code: '42501' });
  await actor(owner);
  await assert.rejects(close(22,other), { code: '42501' });
  for (const n of [13,14,15,16,17,18,19,20,21,22,99]) assert.equal(await close(n),false,`blocked visit ${n}`);
  assert.equal(await close(11),true);
  assert.equal(await close(11),false);
  await actor(manager);
  assert.equal(await close(12),true);
  await db.exec('reset role');
  assert.deepEqual(await rows("select session_id,actor_user_id,action from zaqoota_orders.activity_events order by session_id"),[
    {session_id:id(11),actor_user_id:owner,action:'session_closed'},
    {session_id:id(12),actor_user_id:manager,action:'session_closed'},
  ]);
  assert.deepEqual(await rows("select id,status from zaqoota_orders.dining_sessions where closed_at is not null order by id"),[
    {id:id(11),status:'closed'}, {id:id(12),status:'closed'},
  ]);
  assert.equal(await value("select count(*)::int as value from zaqoota_orders.order_batches where session_id=$1 and status='cancelled'",[id(11)]),2);
  assert.equal(await value("select count(*)::int as value from zaqoota_visit_billing.bill_requests where session_id=$1 and issued_at is null",[id(12)]),1);
  assert.equal(await value("select count(*)::int as value from zaqoota_visit_billing.bills"),2);
  assert.equal(await value("select count(*)::int as value from zaqoota_visit_billing.payments"),1);
  assert.equal(await value("select count(*)::int as value from zaqoota_visit_billing.awards"),0);
  console.log('PASS: owner + manager, request-only closure, replay, waiter/anonymous/cross-restaurant denial, empty or non-cancelled orders, issued/mismatch/financial records, retained history and no new bill/payment/stamp.');
} finally { await db.close(); }
