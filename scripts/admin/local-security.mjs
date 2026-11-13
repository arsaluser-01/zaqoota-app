// Requires the two local recovery fixtures. No hosted URL, grant or deployment is supported.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHmac, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const [statusFile, fixtureDirectory] = process.argv.slice(2);
if (!statusFile || !fixtureDirectory)
  throw Error('Provide local target status and recovery fixture directory');
const s = JSON.parse(await fs.readFile(statusFile, 'utf8')),
  users = JSON.parse(await fs.readFile(fixtureDirectory + '/fixture.private.json', 'utf8')),
  f = JSON.parse(await fs.readFile(fixtureDirectory + '/application-fixtures.json', 'utf8'));
assert.equal(new URL(s.API_URL).hostname, '127.0.0.1');
assert.equal(new URL(s.API_URL).port, '57321');
const docker = process.env.ZAQOOTA_DOCKER ?? 'docker',
  args = [
    'exec',
    'supabase_db_zaqoota_recovery_target',
    'psql',
    '-U',
    'postgres',
    '-d',
    'postgres',
    '-X',
    '-qAt',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
  ];
const sql = (q) => {
  try {
    return execFileSync(docker, [...args, q], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch {
    throw Error('Local SQL security assertion failed; no hosted data accessed');
  }
};
const failure = (q, state) =>
  sql(
    `do $$ begin begin ${q};raise exception 'Expected failure did not occur';exception when sqlstate '${state}' then null;end;end $$;`,
  );
const clients = users.map(() =>
  createClient(s.API_URL, s.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } }),
);
for (let i = 0; i < 2; i++)
  assert.equal((await clients[i].auth.signInWithPassword(users[i])).error, null);
sql(`delete from public.platform_admins where user_id='${users[0].id}'`);
const evidence = [];
const denied = async (c, name, args) => {
  const r = await c.rpc(name, args);
  assert.equal(r.error?.code, '42501');
};
for (const client of clients) {
  assert.deepEqual((await client.rpc('get_operator_access')).data, {
    operator: false,
    allowed: false,
  });
  await denied(client, 'get_operator_restaurants');
  await denied(client, 'get_operator_restaurant', { p_restaurant: f.restaurants[1] });
}
evidence.push('ordinary owners denied all operator reports');
failure(
  `set local role authenticated; insert into public.platform_admins(user_id) values('${users[1].id}')`,
  '42501',
);
sql(`insert into public.platform_admins(user_id) values('${users[0].id}')`);
assert.deepEqual((await clients[0].rpc('get_operator_access')).data, {
  operator: true,
  allowed: false,
});
await denied(clients[0], 'get_operator_restaurants');
await denied(clients[0], 'get_owner_analytics', { p_restaurant: f.restaurants[1], p_days: 7 });
evidence.push('operator AAL1 denied new portal and existing cross-tenant analytics bypass');
assert.equal(
  (await clients[0].rpc('get_owner_analytics', { p_restaurant: f.restaurants[0], p_days: 7 }))
    .error,
  null,
);
const edit = await clients[0]
  .from('menu_items')
  .update({ price: 125 })
  .eq('id', f.item)
  .select('id');
assert.equal(edit.error, null);
assert.equal(edit.data.length, 1);
assert.equal(
  (await clients[0].from('menu_items').update({ price: 124 }).eq('id', f.item)).error,
  null,
);
evidence.push('owner membership still permits own analytics and menu edits at AAL1');
let enrolled;
try {
  const saved = JSON.parse(await fs.readFile(fixtureDirectory + '/totp.private.json', 'utf8'));
  if (saved.user === users[0].id)
    enrolled = { data: { id: saved.id, totp: { secret: saved.secret } }, error: null };
} catch {}
if (!enrolled) {
  enrolled = await clients[0].auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Disposable operator test',
  });
  assert.equal(enrolled.error, null);
  await fs.writeFile(
    fixtureDirectory + '/totp.private.json',
    JSON.stringify({ user: users[0].id, id: enrolled.data.id, secret: enrolled.data.totp.secret }),
    { mode: 0o600 },
  );
}
function totp(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret.replace(/=/g, ''))
    bits += alphabet.indexOf(c.toUpperCase()).toString(2).padStart(5, '0');
  const bytes = Buffer.from((bits.match(/.{8}/g) ?? []).map((x) => parseInt(x, 2)));
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac('sha1', bytes).update(time).digest(),
    offset = h[19] & 15;
  return String((h.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
}
assert.equal(
  (
    await clients[0].auth.mfa.challengeAndVerify({
      factorId: enrolled.data.id,
      code: totp(enrolled.data.totp.secret),
    })
  ).error,
  null,
);
assert.deepEqual((await clients[0].rpc('get_operator_access')).data, {
  operator: true,
  allowed: true,
});
const list = await clients[0].rpc('get_operator_restaurants', {
  p_search: 'Recovery fixture',
  p_offset: 0,
});
assert.equal(list.error, null);
assert.equal(list.data.total, 2);
assert.equal(list.data.restaurants.length, 2);
const detail = await clients[0].rpc('get_operator_restaurant', { p_restaurant: f.restaurants[1] });
assert.equal(detail.error, null);
assert.equal(detail.data.restaurant.id, f.restaurants[1]);
const plans = await clients[0].rpc('get_operator_plans');
assert.equal(plans.error, null);
assert.deepEqual(
  plans.data.map((p) => [p.monthly_price_paisa, p.dish_limit, p.ar_limit]),
  [
    [199000, 40, 0],
    [299000, 80, 5],
    [449000, 150, 15],
  ],
);
evidence.push(
  'real local Auth TOTP challenge grants AAL2 and scoped read-only reports; exact versioned prices/caps',
);
await denied(clients[1], 'get_operator_restaurant', { p_restaurant: f.restaurants[0] });
sql(`delete from public.platform_admins where user_id='${users[0].id}'`);
await denied(clients[0], 'get_operator_restaurants');
evidence.push('operator revocation immediately blocks an existing AAL2 token');
failure(
  "update zaqoota_billing.plan_versions set monthly_price_paisa=1 where code='basic'",
  '23514',
);
failure('delete from zaqoota_billing.operator_audit', '23514');
failure('set local role authenticated; select * from zaqoota_billing.manual_payments', '42501');
evidence.push('published price versions and audit immutable; private billing tables inaccessible');
const pay = randomUUID(),
  idem = randomUUID(),
  c1 = randomUUID(),
  c2 = randomUUID();
sql(
  `select set_config('zaqoota.audit_reason','Disposable billing constraints test',false);insert into zaqoota_billing.manual_payments(id,restaurant_id,amount_paisa,method,receipt_reference,idempotency_key,received_at,verified_by,status) values('${pay}','${f.restaurants[0]}',1000,'cash','test-${pay}','${idem}',now(),'${users[0].id}','posted');insert into zaqoota_billing.charges(id,restaurant_id,kind,amount_paisa,description,price_snapshot,service_reference,status) values('${c1}','${f.restaurants[0]}','adjustment',700,'Local test one','{}','${c1}','posted'),('${c2}','${f.restaurants[0]}','adjustment',700,'Local test two','{}','${c2}','posted')`,
);
failure(`update zaqoota_billing.manual_payments set amount_paisa=2 where id='${pay}'`, '23514');
failure(
  `insert into zaqoota_billing.payment_allocations(restaurant_id,payment_id,charge_id,amount_paisa) values('${f.restaurants[1]}','${pay}','${c1}',100)`,
  '23503',
);
const exec = promisify(execFile);
const concurrent = await Promise.allSettled(
  [c1, c2].map((charge) =>
    exec(docker, [
      ...args,
      `begin;insert into zaqoota_billing.payment_allocations(restaurant_id,payment_id,charge_id,amount_paisa) values('${f.restaurants[0]}','${pay}','${charge}',700);select pg_sleep(0.2);commit;`,
    ]),
  ),
);
assert.equal(concurrent.filter((r) => r.status === 'fulfilled').length, 1);
assert.equal(
  Number(
    sql(
      `select sum(amount_paisa) from zaqoota_billing.payment_allocations where payment_id='${pay}'`,
    ),
  ),
  700,
);
evidence.push(
  'cross-tenant allocation denied; concurrent allocations cannot overspend a payment; posted payment immutable',
);
// Leave the fixture operator unassigned. Browser acceptance can explicitly bootstrap it later locally.
await fs.writeFile(
  fixtureDirectory + '/admin-security-evidence.json',
  JSON.stringify({ checks: evidence, production_changes: false, real_local_totp: true }, null, 2),
);
console.log(
  JSON.stringify({ passed: evidence.length, real_local_totp: true, production_changes: false }),
);
