// Use an installed PGlite entry point. The database is in memory and uses synthetic records.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';

const { PGlite } = await import(pathToFileURL(process.argv[2]).href);
const db = new PGlite();
const [a, b, owner, otherOwner, waiter, secondWaiter, unverified] = Array.from({ length: 7 }, randomUUID);
const placeholders = values => values.map((_, index) => '$' + (index + 1)).join(',');
const call = async (name, ...args) =>
  (await db.query('select public.service_' + name + '(' + placeholders(args) + ') as result', args)).rows[0].result;
const identity = async (role, user = '') => {
  await db.exec('reset role; set role ' + role);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
};
const topic = restaurant => 'table-service:' + restaurant;
const subscribe = async restaurant => {
  await db.query("select set_config('realtime.topic', $1, false)", [topic(restaurant)]);
  return (await db.query('select topic, payload, private from realtime.messages')).rows;
};
const denied = error => error.code === '42501';

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table public.restaurants (id uuid primary key, name text, public_code text unique, is_published boolean);
    create table public.restaurant_members (restaurant_id uuid, user_id uuid, role text);
    create schema realtime;
    create table realtime.messages (topic text, extension text, payload jsonb, private boolean);
    alter table realtime.messages enable row level security;
    grant usage on schema realtime to anon, authenticated;
    grant select, insert on realtime.messages to anon, authenticated;
    create function realtime.topic() returns text language sql stable as $$
      select current_setting('realtime.topic', true)
    $$;
    create function realtime.send(jsonb, text, text, boolean) returns void language sql as $$
      insert into realtime.messages values ($3, 'broadcast', $1, $4)
    $$;
    create policy unrelated_read on realtime.messages to anon, authenticated using (true);
  `);
  await db.query("insert into public.restaurants values ($1,'A','alpha',true),($2,'B','beta',true)", [a, b]);
  await db.query("insert into public.restaurant_members values ($1,$2,'owner'),($3,$4,'owner')", [a, owner, b, otherOwner]);
  await db.query(`insert into auth.users values
    ($1,'waiter@example.test',now()),($2,'second@example.test',now()),($3,'unverified@example.test',null)`,
  [waiter, secondWaiter, unverified]);
  await db.exec(await readFile(new URL('../migrations/20261125204902_staff_service_requests.sql', import.meta.url), 'utf8'));

  const receiptToken = randomUUID();
  await identity('anon');
  assert.equal(await call('available', 'alpha', '7'), false);
  await assert.rejects(() => call('queue', a), denied);
  await assert.rejects(() => db.query('select * from public.table_service_requests'), denied);
  await assert.rejects(() => db.query('select * from zaqoota_service.receipts'), denied);
  await identity('authenticated', owner);
  await assert.rejects(() => call('set_enabled', b, true), denied);
  await call('set_enabled', a, true);
  await call('set_table', a, '7', true);
  const invite = await call('make_invite', a);
  const secondInvite = await call('make_invite', a);
  const canceledInvite = await call('make_invite', a);
  const settings = await call('settings', a);
  assert.equal(settings.invites.length, 3);
  assert(settings.invites.every(row => row.id && !Object.hasOwn(row, 'token_hash')));

  await identity('anon');
  assert.equal(await call('available', 'alpha', '7'), true);
  assert.equal((await call('submit', 'alpha', '8', 'waiter', randomUUID())).status, 'unavailable');
  assert.equal((await call('submit', 'beta', '7', 'waiter', randomUUID())).status, 'unavailable');
  await assert.rejects(() => call('submit', 'alpha', '7', 'unknown', randomUUID()), error => error.code === '22023');
  const sent = await call('submit', 'alpha', '7', 'waiter', receiptToken);
  assert.deepEqual(sent, { status: 'sent', receipt: { status: 'pending', kind: 'waiter' } });
  assert.deepEqual(await call('submit', 'alpha', '7', 'waiter', receiptToken), sent);
  assert.deepEqual(await call('status', receiptToken), sent.receipt);
  assert.equal(await call('status', randomUUID()), null);
  assert.deepEqual(await call('submit', 'alpha', '7', 'waiter', randomUUID()), { status: 'duplicate' });
  assert.deepEqual(await call('submit', 'alpha', '7', 'bill', randomUUID()), { status: 'limited' });
  assert.deepEqual(await subscribe(a), []);

  await identity('authenticated', otherOwner);
  assert.deepEqual(await subscribe(a), []);
  assert.equal((await db.query('select count(*)::int as count from public.table_service_requests')).rows[0].count, 0);
  await assert.rejects(() => call('queue', a), denied);
  await identity('authenticated', unverified);
  await assert.rejects(() => call('redeem_invite', invite), denied);
  await identity('authenticated', waiter);
  await assert.rejects(() => call('queue', a), denied);
  assert.equal(await call('redeem_invite', invite), a);
  assert.deepEqual(await call('restaurants'), [{ id: a, name: 'A', owner: false }]);
  assert.deepEqual(await subscribe(a), [{ topic: topic(a), payload: {}, private: true }]);
  assert.deepEqual(await subscribe(b), []);
  await assert.rejects(() => db.query("insert into realtime.messages values ($1,'broadcast','{}',true)", [topic(a)]), denied);
  await assert.rejects(() => call('set_enabled', a, false), denied);
  await assert.rejects(() => call('settings', a), denied);
  await assert.rejects(() => call('queue', b), denied);
  const [request] = await call('queue', a);
  assert.equal(await call('status', request.id), null);
  assert.equal(Object.hasOwn(request, 'token_hash'), false);
  assert.equal(await call('transition', a, request.id, true), false);
  await assert.rejects(() => db.query("update public.table_service_requests set status = 'completed'"), denied);

  // Two competing claims target the same pending row. PGlite queues the queries on one backend.
  const claims = await Promise.all([call('transition', a, request.id, false), call('transition', a, request.id, false)]);
  assert.deepEqual(claims, [true, false]);
  await identity('authenticated', secondWaiter);
  assert.equal(await call('redeem_invite', invite), null);
  assert.equal(await call('redeem_invite', secondInvite), a);
  assert.equal(await call('transition', a, request.id, false), false);
  assert.equal(await call('transition', a, request.id, true), false);
  assert.equal(await call('status', receiptToken).then(receipt => receipt.status), 'accepted');

  await identity('authenticated', owner);
  assert.equal(await call('transition', a, request.id, true), true);
  const [completed] = await call('queue', a);
  assert(completed.created_at && completed.accepted_at && completed.completed_at);
  assert.equal(completed.accepted_by, waiter);
  await call('set_table', a, '7', false);
  assert.equal(await call('available', 'alpha', '7'), false);
  await call('set_table', a, '7', true);
  await call('set_enabled', a, false);
  await call('remove_staff', a, waiter);
  const [unclaimed] = (await call('settings', a)).invites;
  await call('revoke_invite', a, unclaimed.id);
  assert.deepEqual((await call('settings', a)).invites, []);
  await identity('authenticated', waiter);
  assert.equal(await call('redeem_invite', canceledInvite), null);
  assert.deepEqual(await call('restaurants'), []);
  assert.deepEqual(await subscribe(a), []);
  await assert.rejects(() => call('queue', a), denied);

  await identity('anon');
  assert.equal(await call('available', 'alpha', '7'), false);
  assert.equal((await call('submit', 'alpha', '7', 'bill', randomUUID())).status, 'unavailable');
  assert.deepEqual(await call('status', receiptToken), { status: 'completed', kind: 'waiter' });
  console.log('PASS: context, duplicate/cooldown, receipt privacy, claim and completion, staff lifecycle, tenant boundaries and private signal policy.');
} finally {
  await db.close();
}
