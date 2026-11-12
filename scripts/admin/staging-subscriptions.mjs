// Hosted staging only: uses synthetic owners provisioned by the reviewed staging fixture procedure.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const [source, output, mode = 'main'] = process.argv.slice(2);
const config = JSON.parse(await fs.readFile(source + '/staging-public-config.json', 'utf8'));
const creds = JSON.parse(await fs.readFile(source + '/fixture-credentials.json', 'utf8'));
assert.equal(config.url, 'https://xhmjsqpegnmexqasjuvr.supabase.co');
assert.equal(creds.project_ref, 'xhmjsqpegnmexqasjuvr');
const operator = createClient(config.url, config.key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const owner = createClient(config.url, config.key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = createClient(config.url, config.key, { auth: { persistSession: false } });
for (const [c, u] of [
  [operator, creds.owners[0]],
  [owner, creds.owners[1]],
])
  assert.equal((await c.auth.signInWithPassword(u)).error, null);
const rid = '50000000-0000-4000-8000-000000000003',
  item = '60000000-0000-4000-8000-000000000001',
  item2 = '60000000-0000-4000-8000-000000000002',
  code = 'phase2-stage';
assert.equal(
  (await operator.rpc('get_operator_billing', { p_restaurant: rid })).error?.code,
  '42501',
);
let factor;
try {
  factor = JSON.parse(await fs.readFile(output + '/factor.private.json', 'utf8'));
} catch {}
if (!factor) {
  const e = await operator.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Synthetic staging operator Phase 2',
  });
  assert.equal(e.error, null);
  factor = { id: e.data.id, secret: e.data.totp.secret };
  await fs.writeFile(output + '/factor.private.json', JSON.stringify(factor), { mode: 0o600 });
}
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
let bits = '';
for (const c of factor.secret.replace(/=/g, ''))
  bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((x) => parseInt(x, 2))),
  time = Buffer.alloc(8);
time.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
const h = createHmac('sha1', key).update(time).digest(),
  off = h[19] & 15;
assert.equal(
  (
    await operator.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code: String((h.readUInt32BE(off) & 0x7fffffff) % 1000000).padStart(6, '0'),
    })
  ).error,
  null,
);
const rpc = async (name, args) => {
  const r = await operator.rpc(name, args);
  assert.equal(r.error, null, `${name}: ${r.error?.message}`);
  return r.data;
};
const billing = () => rpc('get_operator_billing', { p_restaurant: rid });
const menu = () => anon.rpc('get_public_menu', { p_code: code });
const state = (scope) =>
  rpc('operator_subscription_state', {
    p_restaurant: rid,
    p_scope: scope,
    p_reason: 'Synthetic staging ' + scope,
    p_request: randomUUID(),
  });
const endpoint = async (name, body) => {
  const r = await fetch(config.url + '/functions/v1/' + name, {
    method: 'POST',
    headers: { apikey: config.key, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: r.status, data: await r.json() };
};
const evidence = [];
if (mode === 'revoked') {
  assert.equal((await operator.rpc('get_operator_access')).data.operator, false);
  assert.equal((await operator.rpc('get_operator_billing', { p_restaurant: rid })).error?.code, '42501');
  evidence.push('hosted temporary operator assignment removed; even real AAL2 cannot access billing');
} else if (mode === 'expiry') {
  assert.equal((await billing()).effective.status, 'expired');
  assert.equal((await menu()).data, null);
  await state('restore');
  assert.equal((await menu()).data, null);
  const session = (
    await endpoint('public-traffic', { action: 'session', p_code: code, client_id: randomUUID() })
  ).data;
  assert.equal(
    (
      await endpoint('public-model-urls', {
        p_code: code,
        item_id: item,
        session_token: session.session_token,
      })
    ).status,
    404,
  );
  evidence.push(
    'hosted expiry denies public menu and signed model requests; restore does not extend paid dates',
  );
} else {
  const plans = await rpc('get_operator_plans'),
    plan = plans.find((p) => p.code === 'ar_starter');
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  await rpc('operator_assign_package', {
    p_restaurant: rid,
    p_plan: plan.id,
    p_start: today + 'T00:00:00+05:00',
    p_dish_limit: 2,
    p_ar_limit: 1,
    p_active_items: [item, item2],
    p_ar_items: [item],
    p_reason: 'Synthetic staging agreement',
    p_request: randomUUID(),
  });
  const charge = await rpc('operator_create_charge', {
    p_restaurant: rid,
    p_kind: 'subscription',
    p_description: 'Synthetic staging month',
    p_amount: null,
    p_model: null,
    p_months: 1,
    p_reason: 'Synthetic staging charge',
    p_request: randomUUID(),
  });
  assert.equal(charge.amount_paisa, 299000);
  const record = (amount) =>
    rpc('operator_record_payment', {
      p_restaurant: rid,
      p_charge: charge.charge_id,
      p_amount: amount,
      p_method: 'cash',
      p_reference: randomUUID(),
      p_received: new Date().toISOString(),
      p_reason: 'Synthetic unverified receipt',
      p_request: randomUUID(),
    });
  const p1 = await record(100000);
  let b = await billing();
  assert.equal(b.effective.menu, false);
  assert.equal(b.payments[0].verified_by, null);
  const verify = (id) =>
    rpc('operator_verify_payment', {
      p_payment: id,
      p_reason: 'Synthetic operator checked actual receipt',
      p_request: randomUUID(),
    });
  await verify(p1.payment_id);
  assert.equal((await billing()).effective.menu, false);
  const p2 = await record(199000),
    p3 = await record(299000);
  await Promise.all([verify(p2.payment_id), verify(p2.payment_id), verify(p3.payment_id)]);
  b = await billing();
  assert.equal(b.effective.menu, true);
  assert.equal(b.subscription.paid_until, charge.period_end);
  assert.equal(b.charges.filter((c) => c.kind === 'subscription' && c.applied).length, 1);
  assert.equal(b.charges.find((c) => c.id === charge.charge_id).allocated_paisa, 299000);
  evidence.push(
    'hosted AAL1 blocked; real Auth TOTP AAL2 required; recording/partial payment does not activate; simultaneous duplicate payments apply one renewal',
  );
  assert.equal(
    (await owner.from('restaurants').update({ is_published: true }).eq('id', rid)).error,
    null,
  );
  const bytes = await owner.storage
    .from('models')
    .download(
      '10000000-0000-4000-8000-000000000002/20000000-0000-4000-8000-000000000002/fixture.glb',
    );
  assert.equal(bytes.error, null);
  const upload = await owner.storage
    .from('models')
    .upload(`${rid}/${item}/fixture.glb`, bytes.data, {
      contentType: 'model/gltf-binary',
      upsert: false,
    });
  assert.ok(!upload.error || /already exists/i.test(upload.error.message));
  const session = (
    await endpoint('public-traffic', { action: 'session', p_code: code, client_id: randomUUID() })
  ).data;
  assert.ok(session.session_token);
  const getModel = () =>
    endpoint('public-model-urls', {
      p_code: code,
      item_id: item,
      session_token: session.session_token,
    });
  const m = await getModel();
  assert.equal(m.status, 200);
  assert.ok(m.data.glb_url.includes('xhmjsqpegnmexqasjuvr'));
  const downloaded = await fetch(m.data.glb_url);
  assert.equal(downloaded.status, 200);
  assert.deepEqual(
    Buffer.from(await downloaded.arrayBuffer()),
    Buffer.from(await bytes.data.arrayBuffer()),
  );
  assert.notEqual((await menu()).data, null);
  await state('ar_only');
  assert.notEqual((await menu()).data, null);
  assert.equal((await getModel()).status, 404);
  await state('restore');
  assert.equal((await getModel()).status, 200);
  await state('full');
  assert.equal((await menu()).data, null);
  assert.equal((await getModel()).status, 404);
  await state('restore');
  assert.equal((await getModel()).status, 200);
  evidence.push(
    'hosted private Storage upload/signed download bytes verified; actual media Edge Function honors AR-only/full suspension and restore',
  );
  const inserts = await Promise.all(
    [0, 1].map((i) =>
      owner.from('menu_items').insert({ restaurant_id: rid, name: 'Quota bypass ' + i, price: 1 }),
    ),
  );
  assert.equal(inserts.filter((r) => r.error?.code === '23514').length, 2);
  assert.equal(
    (
      await owner.rpc('operator_subscription_state', {
        p_restaurant: rid,
        p_scope: 'restore',
        p_reason: 'forged',
        p_request: randomUUID(),
      })
    ).error?.code,
    '42501',
  );
  assert.equal(
    (await owner.rpc('get_operator_billing', { p_restaurant: rid })).error?.code,
    '42501',
  );
  assert.equal(
    (
      await owner
        .from('menu_items')
        .update({ price: 999 })
        .eq('restaurant_id', '10000000-0000-4000-8000-000000000001')
        .select('id')
    ).data.length,
    0,
  );
  assert.equal((await owner.from('menu_items').update({ price: 101 }).eq('id', item)).error, null);
  assert.equal(
    (await owner.rpc('get_owner_analytics', { p_restaurant: rid, p_days: 7 })).error,
    null,
  );
  const event = {
    action: 'event',
    p_code: code,
    session_token: session.session_token,
    event_id: randomUUID(),
    event_type: 'item_view',
    item_id: item,
  };
  assert.equal((await endpoint('public-traffic', event)).data.status, 'recorded');
  assert.equal((await endpoint('public-traffic', event)).data.status, 'duplicate');
  evidence.push(
    'hosted direct REST quota bypass denied; ordinary owners cannot bill/suspend or change another tenant; own menu editing/analytics and protected event replay still work',
  );
  b = await billing();
  assert.ok(b.audit.some((a) => a.actor === creds.owners[0].id && a.reason));
  await fs.writeFile(
    output + '/agreement.json',
    JSON.stringify(
      {
        rid,
        paid_until: b.subscription.paid_until,
        starts_at: b.subscription.starts_at,
        revision: b.subscription.revision,
      },
      null,
      2,
    ),
  );
}
await fs.writeFile(
  output + `/${mode}-results.json`,
  JSON.stringify(
    {
      project_ref: 'xhmjsqpegnmexqasjuvr',
      checks: evidence,
      production_changes: false,
      real_totp: true,
    },
    null,
    2,
  ),
);
console.log(JSON.stringify({ passed: evidence.length, mode, production_changes: false }));
