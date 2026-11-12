// Disposable local Supabase only. Requires the recovery fixture and both admin migrations.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const [statusFile, directory] = process.argv.slice(2);
const s = JSON.parse(await fs.readFile(statusFile, 'utf8'));
const users = JSON.parse(await fs.readFile(directory + '/fixture.private.json', 'utf8'));
const fixture = JSON.parse(await fs.readFile(directory + '/application-fixtures.json', 'utf8'));
const factor = JSON.parse(await fs.readFile(directory + '/totp.private.json', 'utf8'));
assert.equal(new URL(s.API_URL).origin, 'http://127.0.0.1:57321');
const sql = (q) =>
  execFileSync(
    process.env.ZAQOOTA_DOCKER ?? 'docker',
    [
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
      q,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();
const json = (q) => JSON.parse(sql(q));
const owner = createClient(s.API_URL, s.ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const operator = createClient(s.API_URL, s.ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const service = createClient(s.API_URL, s.SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = createClient(s.API_URL, s.ANON_KEY, { auth: { persistSession: false } });
for (const [c, u] of [
  [owner, users[1]],
  [operator, users[0]],
])
  assert.equal((await c.auth.signInWithPassword(u)).error, null);
sql(`insert into public.platform_admins(user_id) values('${users[0].id}') on conflict do nothing`);
const call = async (name, args) => {
  const r = await operator.rpc(name, args);
  assert.equal(r.error, null, `${name}: ${r.error?.message}`);
  return r.data;
};
assert.equal(
  (
    await operator.rpc('operator_subscription_state', {
      p_restaurant: fixture.restaurants[0],
      p_scope: 'full',
      p_reason: 'test',
      p_request: randomUUID(),
    })
  ).error?.code,
  '42501',
);
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
let bits = '';
for (const c of factor.secret.replace(/=/g, ''))
  bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((x) => parseInt(x, 2)));
const time = Buffer.alloc(8);
time.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
const h = createHmac('sha1', key).update(time).digest(),
  off = h[19] & 15;
const code = String((h.readUInt32BE(off) & 0x7fffffff) % 1000000).padStart(6, '0');
assert.equal(
  (await operator.auth.mfa.challengeAndVerify({ factorId: factor.id, code })).error,
  null,
);
const checks = [];
const rid = randomUUID(),
  dish = randomUUID(),
  dish2 = randomUUID(),
  model = randomUUID(),
  slug = 'billing-' + rid;
sql(
  `insert into public.restaurants(id,slug,name) values('${rid}','${slug}','Disposable subscription fixture');insert into public.restaurant_members(restaurant_id,user_id,role) values('${rid}','${users[1].id}','owner')`,
);
const codePublic = sql(`select public_code from public.restaurants where id='${rid}'`);
assert.equal(
  (await owner.from('restaurants').update({ is_published: true }).eq('id', rid)).error?.code,
  '23514',
);
assert.equal(
  (await owner.from('menu_items').insert({ restaurant_id: rid, name: 'Unpaid bypass', price: 10 }))
    .error?.code,
  '23514',
);
const plans = await call('get_operator_plans');
const basic = plans.find((p) => p.code === 'basic'),
  starter = plans.find((p) => p.code === 'ar_starter');
const today =
  sql("select to_char(now() at time zone 'Asia/Karachi','YYYY-MM-DD')") + 'T00:00:00+05:00';
const assign = (plan, extra = {}) =>
  call('operator_assign_package', {
    p_restaurant: rid,
    p_plan: plan.id,
    p_start: today,
    p_dish_limit: 2,
    p_ar_limit: plan.ar_limit,
    p_reason: 'Disposable package agreement',
    p_request: randomUUID(),
    ...extra,
  });
await assign(basic);
const charge = async (kind = 'subscription', extra = {}) =>
  call('operator_create_charge', {
    p_restaurant: rid,
    p_kind: kind,
    p_description: 'Disposable ' + kind,
    p_amount: null,
    p_model: null,
    p_months: 1,
    p_reason: 'Disposable charge',
    p_request: randomUUID(),
    ...extra,
  });
const renewal = await charge();
const record = async (c, amount) =>
  call('operator_record_payment', {
    p_restaurant: rid,
    p_charge: c,
    p_amount: amount,
    p_method: 'cash',
    p_reference: randomUUID(),
    p_received: new Date().toISOString(),
    p_reason: 'Receipt recorded, not verified',
    p_request: randomUUID(),
  });
const first = await record(renewal.charge_id, 99000);
let billing = await call('get_operator_billing', { p_restaurant: rid });
assert.equal(billing.effective.menu, false);
assert.equal(billing.payments[0].verified_by, null);
assert.equal(billing.payments[0].status, 'recorded');
const verify = (payment, request = randomUUID()) =>
  call('operator_verify_payment', {
    p_payment: payment,
    p_reason: 'Authorized disposable verification',
    p_request: request,
  });
await verify(first.payment_id);
assert.equal((await call('get_operator_billing', { p_restaurant: rid })).effective.menu, false);
const second = await record(renewal.charge_id, 100000),
  third = await record(renewal.charge_id, 199000);
await Promise.all([verify(second.payment_id), verify(second.payment_id), verify(third.payment_id)]);
billing = await call('get_operator_billing', { p_restaurant: rid });
assert.equal(billing.effective.menu, true);
assert.equal(billing.effective.ar, false);
assert.equal(
  Number(
    sql(
      `select count(*) from zaqoota_billing.charge_applications where charge_id='${renewal.charge_id}'`,
    ),
  ),
  1,
);
assert.equal(
  Number(
    sql(
      `select sum(amount_paisa) from zaqoota_billing.payment_allocations where charge_id='${renewal.charge_id}'`,
    ),
  ),
  199000,
);
assert.equal(billing.subscription.paid_until, renewal.period_end);
checks.push(
  'recording and partial payment cannot activate; concurrent duplicate/overpayments extend exactly once with unallocated credit',
);
sql(
  `insert into public.menu_items(id,restaurant_id,name,price) values('${dish}','${rid}','Synthetic dish',100);insert into public.models(id,restaurant_id,item_id,glb_path,review_status) values('${model}','${rid}','${dish}','${rid}/${dish}/synthetic.glb','approved');update public.menu_items set active_model_id='${model}',ar_enabled=false where id='${dish}'`,
);
assert.equal(
  (await owner.from('menu_items').update({ ar_enabled: true }).eq('id', dish)).error?.code,
  '23514',
);
assert.equal(
  (await owner.from('restaurants').update({ is_published: true }).eq('id', rid)).error,
  null,
);
const menu = await anon.rpc('get_public_menu', { p_code: codePublic });
assert.equal(menu.error, null);
assert.equal(menu.data.items[0].has_model, false);
assert.equal(menu.data.items[0].glb_path, null);
checks.push(
  'Basic preserves live photos/menu but blocks direct REST AR activation and strips model references',
);
const inserts = await Promise.all(
  [dish2, randomUUID()].map((id) =>
    owner
      .from('menu_items')
      .insert({ id, restaurant_id: rid, name: 'Concurrent capacity', price: 1 })
      .select('id'),
  ),
);
assert.equal(inserts.filter((r) => !r.error).length, 1);
assert.equal(inserts.filter((r) => r.error?.code === '23514').length, 1);
const activeExtra = inserts.find((r) => !r.error).data[0].id;
const archived = await owner
  .from('menu_items')
  .insert({ restaurant_id: rid, name: 'Archived bypass', price: 1, is_archived: true })
  .select('id');
assert.equal(archived.error, null);
assert.equal(
  (await owner.from('menu_items').update({ is_archived: false }).eq('id', archived.data[0].id))
    .error?.code,
  '23514',
);
checks.push(
  'custom dish cap enforced on direct inserts, concurrent activation and unarchive bypass',
);
for (const [name, args] of [
  ['get_operator_billing', { p_restaurant: rid }],
  [
    'operator_verify_payment',
    { p_payment: first.payment_id, p_reason: 'forged', p_request: randomUUID() },
  ],
  [
    'operator_assign_package',
    {
      p_restaurant: rid,
      p_plan: starter.id,
      p_start: today,
      p_dish_limit: 999,
      p_ar_limit: 999,
      p_reason: 'forged',
      p_request: randomUUID(),
    },
  ],
  [
    'operator_subscription_state',
    { p_restaurant: rid, p_scope: 'restore', p_reason: 'forged', p_request: randomUUID() },
  ],
])
  assert.equal((await owner.rpc(name, args)).error?.code, '42501');
assert.equal(
  (await owner.from('menu_items').update({ price: 1 }).eq('id', fixture.item).select('id')).data
    .length,
  0,
);
checks.push('ordinary owner and operator AAL1 denied; cross-restaurant writes remain blocked');
const state = (scope) =>
  call('operator_subscription_state', {
    p_restaurant: rid,
    p_scope: scope,
    p_reason: 'Disposable ' + scope,
    p_request: randomUUID(),
  });
await state('full');
assert.equal((await anon.rpc('get_public_menu', { p_code: codePublic })).data, null);
const ip = 'a'.repeat(64);
const session = (
  await service.rpc('open_traffic_session', {
    p_code: codePublic,
    p_client_id: randomUUID(),
    p_ip_hash: ip,
  })
).data;
const media = () =>
  service.rpc('admit_traffic_media', {
    p_code: codePublic,
    p_session: session.session_token,
    p_ip_hash: ip,
    p_kind: 'model',
    p_item: dish,
  });
assert.equal((await media()).data.status, 'not_found');
await state('restore');
assert.notEqual((await anon.rpc('get_public_menu', { p_code: codePublic })).data, null);
assert.equal(sql(`select is_published from public.restaurants where id='${rid}'`), 't');
sql(
  `update zaqoota_billing.restaurant_subscriptions set paid_until=starts_at+interval '1 second',starts_at=starts_at-interval '2 months' where restaurant_id='${rid}'`,
);
await state('restore');
assert.equal((await anon.rpc('get_public_menu', { p_code: codePublic })).data, null);
checks.push(
  'full suspension and expiry deny public menu/media; restore keeps QR/publication and cannot grant expired service',
);
// Advance only synthetic contract to an expired period, allowing a reviewed new plan without proration.
const currentStart = sql(
  `select starts_at::text from zaqoota_billing.restaurant_subscriptions where restaurant_id='${rid}'`,
);
await assign(starter, { p_start: currentStart, p_ar_limit: 1, p_ar_items: [dish] });
const renewal2 = await charge(),
  paid = await record(renewal2.charge_id, 299000);
await verify(paid.payment_id);
assert.equal((await media()).data.status, 'allowed');
assert.equal(
  (
    await service.rpc('admit_traffic_media', {
      p_code: codePublic,
      p_session: session.session_token,
      p_ip_hash: 'b'.repeat(64),
      p_kind: 'model',
      p_item: dish,
    })
  ).data.status,
  'session_expired',
);
await state('ar_only');
const arOff = await anon.rpc('get_public_menu', { p_code: codePublic });
assert.notEqual(arOff.data, null);
assert.equal(arOff.data.items.find((i) => i.id === dish).has_model, false);
assert.equal((await media()).data.status, 'not_found');
await state('restore');
assert.equal((await media()).data.status, 'allowed');
assert.equal((await owner.from('menu_items').update({ price: 101 }).eq('id', dish)).error, null);
const model2 = randomUUID();
sql(
  `insert into public.models(id,restaurant_id,item_id,glb_path,review_status) values('${model2}','${rid}','${activeExtra}','${rid}/${activeExtra}/synthetic2.glb','approved');update public.menu_items set ar_enabled=false,active_model_id='${model2}' where id='${activeExtra}'`,
);
assert.equal(
  (await owner.from('menu_items').update({ ar_enabled: true }).eq('id', activeExtra)).error?.code,
  '23514',
);
checks.push(
  'paid AR Starter media remains session/IP-bound; AR-only suspension, restore and direct AR cap enforcement work',
);
const setup = await charge('setup'),
  photo = await charge('photography', { p_amount: 123400 }),
  production = await charge('standard_model', { p_model: model });
assert.equal(setup.amount_paisa, 650000);
assert.equal(photo.amount_paisa, 123400);
assert.equal(production.amount_paisa, 300000);
assert.equal(
  (
    await operator.rpc('operator_create_charge', {
      p_restaurant: rid,
      p_kind: 'standard_model',
      p_description: 'duplicate',
      p_amount: null,
      p_model: model,
      p_months: 1,
      p_reason: 'test',
      p_request: randomUUID(),
    })
  ).error?.code,
  '23514',
);
const req = randomUUID(),
  voidArgs = {
    p_charge: photo.charge_id,
    p_reason: 'Quoted charge entered in error',
    p_request: req,
  };
assert.deepEqual(
  await call('operator_void_charge', voidArgs),
  await call('operator_void_charge', voidArgs),
);
assert.equal(
  (await operator.rpc('operator_void_charge', { ...voidArgs, p_charge: setup.charge_id })).error
    ?.code,
  '22023',
);
assert.equal(
  sql("select zaqoota_billing.period_end('2028-01-31 00:00:00+05',1,31)::text"),
  '2028-02-28 19:00:00+00',
);
billing = await call('get_operator_billing', { p_restaurant: rid });
assert.ok(billing.audit.some((a) => a.actor === users[0].id && a.reason));
assert.equal(
  (await owner.rpc('get_owner_analytics', { p_restaurant: rid, p_days: 7 })).error,
  null,
);
assert.notEqual((await anon.rpc('get_public_menu', { p_code: fixture.publicCode })).data, null);
checks.push(
  'separate server-priced services, immutable audit/history, idempotency conflicts, leap-year calendar renewal and legacy menu/owner analytics preserved',
);
sql(`delete from public.platform_admins where user_id='${users[0].id}'`);
assert.equal(
  (await operator.rpc('get_operator_billing', { p_restaurant: rid })).error?.code,
  '42501',
);
checks.push('operator revocation immediately denies existing AAL2 token');
await fs.writeFile(
  directory + '/phase2-evidence.json',
  JSON.stringify(
    { checks, real_local_totp: true, production_changes: false, hosted_staging_tested: false },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({ passed: checks.length, real_local_totp: true, production_changes: false }),
);
