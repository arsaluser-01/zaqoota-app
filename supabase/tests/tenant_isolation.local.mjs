// Proves that restaurant A cannot read or change restaurant B, on the complete structure staging runs.
// Every table and every function that visitors or signed-in people can reach is checked. A new one that
// this file does not understand fails the test instead of being skipped.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { buildStructure } from '../../scripts/admin/cart-session-qa/structure.mjs';

const { PGlite } = await import(process.argv[2] ? pathToFileURL(process.argv[2]).href : '@electric-sql/pglite');
const db = await buildStructure(PGlite);
const rows = async (sql, args) => (await db.query(sql, args)).rows;
const id = (tenant, n) => `${tenant}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// ---------- two restaurants with the same kinds of records ----------
function tenant(letter, name) {
  return { letter, name, restaurant: id(letter, 1), owner: id(letter, 2), staff: id(letter, 3), manager: id(letter, 4),
    waiter: id(letter, 5), category: id(letter, 10), item: id(letter, 11), item2: id(letter, 12), table: id(letter, 13), photo: id(letter, 14),
    model: id(letter, 15), job: id(letter, 16), promotion: id(letter, 17), request: id(letter, 18),
    invite: id(letter, 20), inviteToken: id(letter, 21), guest: id(letter, 22), order: id(letter, 23), card: id(letter, 24),
    feedback: id(letter, 25), code: `${letter}codecode`, label: 'T1' };
}
const A = tenant('a', 'Alpha'), B = tenant('b', 'Bravo');
const outsider = id('c', 1);

// PGlite's stack trace hides the PostgreSQL message, so report only that.
process.on('uncaughtException', error => { console.error([error.message, error.detail, error.where].filter(Boolean).join('\n')); process.exit(1); });

async function seed(t) {
  const secret = `${t.name}-secret`;
  for (const [user, kind] of [[t.owner, 'owner'], [t.staff, 'staff'], [t.manager, 'manager'], [t.waiter, 'waiter']])
    await db.query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())', [user, `${secret}-${kind}@example.test`]);
  await db.query(`insert into public.restaurants(id,public_code,slug,name) values ($1,$2,$3,$4)`,
    [t.restaurant, t.code, t.name.toLowerCase(), t.name]);
  await db.query('insert into zaqoota_billing.legacy_access(restaurant_id) values ($1) on conflict do nothing', [t.restaurant]);
  await db.query(`insert into public.restaurant_members values ($1,$2,'owner'),($1,$3,'staff')`, [t.restaurant, t.owner, t.staff]);
  await db.query('insert into public.categories(id,restaurant_id,name) values ($1,$2,$3)', [t.category, t.restaurant, secret]);
  for (const item of [t.item, t.item2])
    await db.query('insert into public.menu_items(id,restaurant_id,category_id,name,price) values ($1,$2,$3,$4,500)', [item, t.restaurant, t.category, `${secret}-${item.slice(-2)}`]);
  await db.query('insert into public.dining_tables(id,restaurant_id,label) values ($1,$2,$3)', [t.table, t.restaurant, secret]);
  await db.query('insert into public.item_photos(id,restaurant_id,item_id,storage_path) values ($1,$2,$3,$4)', [t.photo, t.restaurant, t.item, `${t.restaurant}/${t.item}/${secret}.png`]);
  await db.query(`insert into public.model_jobs(id,restaurant_id,item_id,error) values ($1,$2,$3,$4)`, [t.job, t.restaurant, t.item, secret]);
  await db.query('insert into public.models(id,restaurant_id,item_id,glb_path) values ($1,$2,$3,$4)', [t.model, t.restaurant, t.item, `${t.restaurant}/${t.item}/${secret}.glb`]);
  await db.query('insert into public.promotions(id,restaurant_id,title,menu_item_id) values ($1,$2,$3,$4)', [t.promotion, t.restaurant, secret, t.item]);
  await db.query(`insert into public.menu_events(restaurant_id,event_type,table_label) values ($1,'menu_open',$2)`, [t.restaurant, secret]);
  await db.query('insert into public.customer_favorites(user_id,restaurant_code,menu_item_id) values ($1,$2,$3)', [t.owner, t.code, t.item]);
  await db.query('insert into zaqoota_service.settings values ($1,true)', [t.restaurant]);
  await db.query('insert into zaqoota_service.active_tables values ($1,$2)', [t.restaurant, t.label]);
  await db.query(`insert into zaqoota_service.staff(restaurant_id,user_id,role,display_name) values ($1,$2,'manager',$4),($1,$3,'waiter',$4)`, [t.restaurant, t.manager, t.waiter, secret]);
  await db.query('insert into zaqoota_service.staff_table_assignments(restaurant_id,user_id,table_key) values ($1,$2,$3)', [t.restaurant, t.waiter, t.label]);
  await db.query('insert into zaqoota_service.invites(id,restaurant_id,token_hash,expires_at) values ($1,$2,sha256(uuid_send($3::uuid)),now()+interval \'1 day\')', [t.invite, t.restaurant, t.inviteToken]);
  await db.query(`insert into public.table_service_requests(id,restaurant_id,table_key,kind) values ($1,$2,$3,'waiter')`, [t.request, t.restaurant, t.label]);
  await db.query('update public.restaurants set is_published=true where id=$1', [t.restaurant]);
  await db.query(`insert into zaqoota_loyalty.programs(restaurant_id,enabled,name,reward,terms) values ($1,true,$2,$2,$2)`, [t.restaurant, secret]);
  await db.query(`insert into zaqoota_feedback.settings(restaurant_id,enabled) values ($1,true)`, [t.restaurant]);
  await db.query(`insert into zaqoota_feedback.responses(restaurant_id,id,submission_key,overall,comment) values ($1,$2,sha256('x'::bytea),5,$3)`, [t.restaurant, t.feedback, secret]);
  for (const [bucket, name] of [['branding', `${t.restaurant}/${secret}.png`], ['posters', `${t.restaurant}/${t.item}/${secret}.png`], ['item-photos', `${t.restaurant}/${t.item}/${secret}.png`], ['models', `${t.restaurant}/${t.item}/${secret}.glb`]])
    await db.query(`insert into storage.objects(bucket_id,name,metadata) values ($1,$2,'{"size":100}')`, [bucket, name]);
}
await db.query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())', [outsider, 'outsider@example.test']);
await seed(A); await seed(B);

// ---------- acting as somebody ----------
async function as(actor, work) {
  await db.exec('begin');
  try {
    await db.query("select set_config('request.jwt.claims',$1,true)", [actor ? JSON.stringify({ sub: actor, role: 'authenticated', aal: 'aal2' }) : '{"role":"anon"}']);
    await db.exec('set local role ' + (actor ? 'authenticated' : 'anon'));
    return await work();
  } finally { await db.exec('rollback'); }
}
async function attempt(actor, sql, args, after) {
  return as(actor, async () => {
    let result;
    try { const r = await db.query(sql, args); result = { rows: r.rows, count: r.affectedRows ?? 0 }; }
    catch (error) { return { code: error.code ?? 'client', message: [error.message, error.detail, error.hint].filter(Boolean).join(' ') }; }
    if (after) {
      await db.exec('reset role');
      // PostgreSQL gives a transaction an ID only once it writes. Without one, nothing can have changed.
      const wrote = (await rows('select pg_current_xact_id_if_assigned() is not null as wrote'))[0].wrote;
      if (wrote) result.after = await after();
    }
    return result;
  });
}

// Guests of each restaurant place an order, so order, visit and bill functions have something real to protect.
for (const t of [A, B]) {
  await db.exec('set role anon');
  await db.query("select set_config('request.jwt.claims','{\"role\":\"anon\"}',false)");
  await db.query('select public.open_table_order_session($1,$2,$3)', [t.code, t.label, t.guest]);
  const line = JSON.stringify([{ kind: 'dish', id: t.item, quantity: 1 }]);
  await db.query('select public.submit_table_order($1,$2,$3,$4,$5)', [t.code, t.label, t.guest, t.order, line]);
  await db.query('select public.loyalty_card($1,$2,true)', [t.code, t.card]);
  await db.exec('reset role');
  // Past the two-second pause between orders, so order calls reach the item check.
  await db.query("update zaqoota_orders.order_batches set created_at=created_at-interval '1 minute' where restaurant_id=$1", [t.restaurant]);
  t.session = (await rows('select id from zaqoota_orders.dining_sessions where restaurant_id=$1', [t.restaurant]))[0].id;
  t.batch = (await rows('select id from zaqoota_orders.order_batches where restaurant_id=$1', [t.restaurant]))[0].id;
  // An offer made by its owner, through the same function the app uses.
  await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: t.owner, role: 'authenticated', aal: 'aal2' })]);
  await db.exec('set role authenticated');
  await db.query('select public.save_menu_offer($1,null,$2)', [t.restaurant, JSON.stringify({ title: `${t.name}-secret`, kind: 'percent', amount: 10, timezone: 'Asia/Karachi', components: [{ id: t.item, quantity: 1 }] })]);
  await db.exec("reset role; select set_config('request.jwt.claims','',false)");
  t.offer = (await rows('select id from zaqoota_offers.offers where restaurant_id=$1', [t.restaurant]))[0].id;
  t.member = (await rows('select id from zaqoota_loyalty.members where restaurant_id=$1', [t.restaurant]))[0].id;
}

// A fingerprint of everything belonging to one restaurant, read with full access.
const tables = await rows(`select n.nspname||'.'||c.relname as name, n.nspname as schema,
    exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attname='restaurant_id' and not a.attisdropped) as scoped
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where c.relkind in ('r','p') and (n.nspname='public' or n.nspname ~ '^(zaqoota|foodlantern)_') order by 1`);
const fingerprintSql = t => tables.map(({ name, scoped }) => {
  const mine = scoped ? `x.restaurant_id='${t.restaurant}'` : name === 'public.restaurants' ? `x.id='${t.restaurant}'`
    : name === 'public.customer_favorites' ? `x.restaurant_code='${t.code}'`
    : name === 'zaqoota_orders.session_access' ? `x.session_id='${t.session}'` : null;
  return mine && `select '${name}' as name, md5(coalesce(string_agg(x::text, '|' order by x::text), '')) as hash from ${name} x where ${mine}`;
}).filter(Boolean).concat(`select 'storage.objects', md5(coalesce(string_agg(x::text,'|' order by x::text),'')) from storage.objects x where name like '${t.restaurant}/%'`).join(' union all ');
const fingerprint = async t => Object.fromEntries((await rows(fingerprintSql(t))).map(r => [r.name, r.hash]));
const changed = (before, after) => Object.keys(before).filter(name => before[name] !== after[name]);
const bravo = await fingerprint(B);
const foreign = value => [B.restaurant.slice(0, 19), B.session, B.batch, B.member, B.offer].some(part => JSON.stringify(value).includes(part));
const everything = async t => (await rows(tables.filter(x => x.scoped).map(({ name }) => `select '${name}' as name, x::text as row from ${name} x where x.restaurant_id='${t.restaurant}'`).join(' union all ')));
const leaks = value => /bravo-secret/i.test(JSON.stringify(value) ?? '');

// ---------- functions ----------
const functions = await rows(`select p.oid, p.proname as name, p.oid::regprocedure::text as signature,
    coalesce(p.proargnames[1:p.pronargs], '{}') as names,
    array(select format_type(u.t, null) from unnest(p.proargtypes::oid[]) with ordinality u(t, o) order by u.o) as types,
    has_function_privilege('anon', p.oid, 'execute') as anon
  from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f'
    and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute')) order by 2,3`);
const today = new Date().toISOString().slice(0, 10);
// Realistic values, so a call is stopped by the access check and not by an earlier complaint about the input.
const values = (t, own) => ({
  p_restaurant: own.restaurant, p_restaurant_id: own.restaurant, rid: own.restaurant, p_code: own.code, p_table: own.label, p_claim_table: own.label,
  p_id: t.offer, p_item: t.item, p_item_id: t.item, p_item_ids: [t.item], p_bottled_item: t.item, p_category: t.category, p_session: t.session, p_batch: t.batch,
  p_member: t.member, p_user: t.waiter, p_invite: t.invite, p_feedback: t.feedback, p_model: t.model, p_model_id: t.model,
  p_access_token: t.guest, p_order_access: t.guest, p_credential: t.card, p_loyalty_credential: t.card, p_token: t.inviteToken, p_visit: id('d', 7),
  p_idempotency_key: id('d', 1), p_request: t.request, p_request_id: id('d', 2), p_ticket_id: id('d', 3), p_report: id('d', 4), p_charge: id('d', 5), p_payment: id('d', 6), p_draft: id('d', 7),
  p_plan: id('d', 8), p_expected_plan: id('d', 8), p_base: id('d', 8), p_expected_revision: 1, p_version: 1,
  p_days: 7, p_end: today, p_all_time: true, p_page: 1, p_offset: 0, p_limit: 20, p_search: '', p_publication: 'all', p_status: null, p_sort: 'newest', p_report_name: 'orders',
  p_lines: JSON.stringify([{ id: t.item, quantity: 1 }]), p_rules: '[]', p_rows: '[]', p_quote: null, p_gallery_orders: '[]', p_checklist: '{}',
  p_offer: JSON.stringify({ title: 'Lunch', kind: 'percent', amount: 10, timezone: 'Asia/Karachi', components: [{ id: t.item, quantity: 1 }] }),
  p_enabled: true, p_active: true, p_assign: true, p_add: true, p_complete: false, p_confirm: true, p_approve: true, p_archived: false, p_members: true, p_join: true, p_complimentary: true, p_waiter_can_attest: false,
  p_name: 'Card', p_slug: 'new-place', p_role: 'waiter', p_availability: 'available', p_mode: 'shared', p_kind: 'waiter', p_reward: 'Tea', p_terms: 'Terms', p_target: 5, p_minimum_minor: 0,
  p_google_url: null, p_phone: '923001234567', p_modes: ['pickup'], p_tax_mode: 'none', p_tax_basis_points: 0, p_reminder: 2, p_manager: 5, p_critical: 10,
  p_delta: 1, p_reason: 'Checked by the test', p_purchase_reference: 'R1', p_purchase_minor: 100, p_rating: null, p_overall: 5, p_food: 5, p_service: 5, p_cleanliness: 5, p_value: 5, p_comment: 'ok', p_waiter_rating: null,
  p_new_poster_path: `${t.restaurant}/${t.item}/${t.name}-secret.png`, p_glb_path: `${t.restaurant}/${t.item}/${t.name}-secret.glb`, p_usdz_path: null,
});
const special = {
  'close_table_order_session': {}, 'transition_table_order': { p_action: 'confirm' }, 'foodlantern_staff_bill': { p_action: 'status' }, 'change_menu_offer': { p_action: 'archive' },
  'update_owner_feedback': { p_action: 'archive' }, 'loyalty_operate': { p_action: 'award' }, 'loyalty_present': { p_action: 'award' }, 'get_owner_report_details': { p_report: 'orders' },
  'loyalty_owner_report': { p_page: 0 }, 'loyalty_customer_history': { p_page: 0 }, 'foodlantern_staff_reward_ticket_action': { p_action: 'fulfill' },
};
const argumentsFor = (fn, t, own) => {
  const all = { ...values(t, own), ...special[fn.name] };
  return fn.names.map((name, i) => {
    if (fn.types[i] === 'uuid' && name === 'p_code') return id('d', 9);
    if (fn.types[i] === 'boolean' && name === 'p_request') return false;
    if (fn.types[i] === 'bigint' && typeof all[name] !== 'number') return 1000;
    if (fn.types[i] === 'integer' && typeof all[name] !== 'number' && all[name] !== null) return 10;
    if (name in all) return all[name];
    return null;
  });
};
const call = (fn, args) => [`select public.${fn.name}(${fn.types.map((type, i) => `$${i + 1}::${type}`).join(',')}) as result`, args];


const problems = [];
let checks = 0;
const expect = (ok, what) => { checks += 1; if (!ok) problems.push(what); };
const brief = r => r.code ? `${r.code} ${r.message.slice(0, 90)}` : `accepted ${JSON.stringify(r.rows[0]?.result ?? null).slice(0, 90)}`;
const intruders = [['A owner', A.owner], ['A staff', A.staff], ['A manager', A.manager], ['A waiter', A.waiter], ['signed-in stranger', outsider]];

// Reached with a menu code or a guest's own secret token, not with a restaurant account.
const guestFunctions = new Set(['connect_table_order_session', 'customer_order_history', 'customer_submit_table_order', 'feedback_available',
  'foodlantern_customer_submit_table_order_with_loyalty', 'foodlantern_feedback_visit', 'foodlantern_guest_bill', 'foodlantern_guest_reward_dishes',
  'foodlantern_public_menu_with_placements', 'foodlantern_redeem_reward_dish', 'foodlantern_submit_table_order_with_loyalty', 'foodlantern_submit_visit_feedback',
  'get_customer_table_order', 'get_menu_offers', 'get_menu_recommendations', 'get_multilingual_menu', 'get_public_menu', 'get_public_whatsapp_ordering',
  'get_table_water_options', 'loyalty_card', 'loyalty_customer_history', 'loyalty_present', 'open_table_order_session', 'service_available', 'service_status',
  'service_submit', 'submit_listing_report', 'submit_menu_feedback', 'submit_table_order']);
// These publish the menu or loyalty terms to every visitor on purpose.
const publicContent = new Set(['foodlantern_public_menu_with_placements', 'get_multilingual_menu', 'get_public_menu', 'loyalty_card']);
// These answer only about the caller, or create something new for the caller.
const selfFunctions = new Set(['create_restaurant', 'get_operator_access', 'is_admin', 'is_member', 'is_restaurant_owner', 'loyalty_operator_restaurant',
  'service_redeem_invite', 'service_restaurants', 'storage_restaurant_id']);
const isOperator = name => /operator/.test(name) && !selfFunctions.has(name);
// Refusals that do not use the standard permission error.
const refusesQuietly = { foodlantern_shared_floor: r => r.rows?.[0].result.status === 'unavailable' && !r.rows[0].result.waiting.length,
  review_model: r => /not allowed/.test(r.message ?? '') };

const alphaBefore = foreign(await everything(A));
assert.equal(alphaBefore, false, 'The two restaurants must start unconnected');
const counted = { restaurant: 0, operator: 0, guest: 0, self: 0 };
for (const fn of functions) {
  const byRestaurant = /^p_restaurant(_id)?$/.test(fn.names[0] ?? '') && !selfFunctions.has(fn.name) || fn.name === 'review_model';
  if (isOperator(fn.name)) {
    counted.operator += 1;
    for (const [who, actor] of [...intruders, ['B owner', B.owner]]) {
      const r = await attempt(actor, ...call(fn, argumentsFor(fn, B, B)));
      expect(r.code === '42501', `${fn.signature}: ${who} was not refused: ${brief(r)}`);
    }
  } else if (byRestaurant) {
    counted.restaurant += 1;
    expect(!fn.anon, `${fn.signature}: visitors without an account can call it`);
    const args = argumentsFor(fn, B, B);
    for (const [who, actor] of intruders) {
      const r = await attempt(actor, ...call(fn, args), () => fingerprint(B));
      expect(r.code === '42501' || refusesQuietly[fn.name]?.(r), `${fn.signature}: ${who} was not refused for B: ${brief(r)}`);
      expect(!r.after || !changed(bravo, r.after).length, `${fn.signature}: ${who} changed B: ${r.after && changed(bravo, r.after)}`);
      expect(!leaks(r.rows ?? r.message), `${fn.signature}: ${who} saw B's data`);
    }
    // The same call by B's own people gets past the access check; otherwise the refusals above prove nothing.
    const own = [];
    for (const actor of [B.owner, B.manager, B.waiter]) own.push(await attempt(actor, ...call(fn, args)));
    expect(own.some(r => r.code !== '42501' && r.code !== 'client' && r.code !== '22P02' && !refusesQuietly[fn.name]?.(r)) || fn.name === 'foodlantern_shared_floor',
      `${fn.signature}: the control call by B failed too: ${own.map(brief).join(' / ')}`);
    // A's own restaurant combined with B's dishes, staff, visits and orders.
    for (const [who, actor] of [['A owner', A.owner], ['A manager', A.manager], ['A waiter', A.waiter]]) {
      const r = await attempt(actor, ...call(fn, argumentsFor(fn, B, A)), async () => ({ b: await fingerprint(B), linked: foreign(await everything(A)) }));
      expect(!r.after || !changed(bravo, r.after.b).length, `${fn.signature}: ${who} changed B through A: ${r.after && changed(bravo, r.after.b)}`);
      expect(!r.after?.linked, `${fn.signature}: ${who} attached B's records to A`);
      expect(!leaks(r.rows ?? r.message), `${fn.signature}: ${who} saw B's data through A`);
    }
  } else if (guestFunctions.has(fn.name)) {
    counted.guest += 1;
    // A's guest uses their own secrets at B, and B's at A.
    for (const [who, args] of [['A guest at B', argumentsFor(fn, A, B)], ['B secrets at A', argumentsFor(fn, B, A)]])
      for (const actor of fn.anon ? [null, A.owner] : [A.owner]) {
        const r = await attempt(actor, ...call(fn, args), () => fingerprint(B));
        expect(!['client', '22P02'].includes(r.code), `${fn.signature}: ${who} test call is malformed: ${brief(r)}`);
        expect(publicContent.has(fn.name) && who === 'A guest at B' || !leaks(r.rows ?? r.message), `${fn.signature}: ${who} saw private data: ${brief(r)}`);
        if (who === 'B secrets at A') expect(!r.after || !changed(bravo, r.after).length, `${fn.signature}: ${who} changed B: ${r.after && changed(bravo, r.after)}`);
      }
  } else {
    counted.self += 1;
    expect(selfFunctions.has(fn.name), `${fn.signature}: new function; decide who may call it and add it to this test`);
    if (['service_redeem_invite'].includes(fn.name)) continue; // Holding B's one-time invitation is the permission.
    for (const [who, actor] of intruders) {
      const r = await attempt(actor, ...call(fn, argumentsFor(fn, B, B)), () => fingerprint(B));
      expect(!leaks(r.rows ?? r.message) && (!r.after || !changed(bravo, r.after).length), `${fn.signature}: ${who} reached B`);
      if (/^is_(member|restaurant_owner)$/.test(fn.name)) expect(r.rows?.[0].result === false, `${fn.signature}: ${who} is treated as B's`);
    }
  }
}
// Controls: B's own guest does reach their order and card with the same functions.
for (const name of ['get_customer_table_order', 'loyalty_card']) {
  const fn = functions.find(x => x.name === name);
  expect(leaks((await attempt(null, ...call(fn, argumentsFor(fn, B, B)))).rows), `${name}: the control by B's guest failed`);
}
for (const name of [...guestFunctions, ...selfFunctions]) expect(functions.some(fn => fn.name === name), `${name} is listed in this test but no longer exists`);

// ---------- tables ----------
const key = { 'public.restaurants': ['id', B.restaurant], 'public.customer_favorites': ['restaurant_code', B.code], 'public.platform_admins': null, 'public.gallery_request_limits': null };
const memberReadable = ['categories', 'dining_tables', 'item_photos', 'menu_events', 'menu_items', 'model_jobs', 'models', 'promotions', 'restaurant_members', 'restaurants', 'customer_favorites', 'table_service_requests'].map(t => 'public.' + t);
const everyone = [...intruders, ['visitor', null]];
const columns = async (table, privilege) => (await rows(`select a.attname as name from pg_attribute a where a.attrelid=$1::regclass and a.attnum>0 and not a.attisdropped and a.attidentity='' and has_column_privilege('authenticated',a.attrelid,a.attnum,$2) order by a.attnum`, [table, privilege])).map(r => r.name);
for (const { name, schema } of tables) {
  if (schema !== 'public') {
    for (const [who, actor] of [...everyone, ['B owner', B.owner]])
      for (const sql of [`select 1 from ${name} limit 1`, `delete from ${name}`, `insert into ${name} default values`]) {
        const r = await attempt(actor, sql);
        expect(r.code === '42501', `${name}: ${who} is not blocked from "${sql.slice(0, 6)}": ${r.code ?? 'accepted'}`);
      }
    continue;
  }
  const [column, value] = name in key ? key[name] ?? [] : ['restaurant_id', B.restaurant];
  if (!column) {
    for (const [who, actor] of [...everyone, ['B owner', B.owner]]) {
      const r = await attempt(actor, `select * from ${name}`);
      expect(r.code === '42501' || r.rows?.length === 0, `${name}: ${who} can read it`);
    }
    const r = await attempt(A.owner, name === 'public.platform_admins' ? `insert into ${name} values ('${A.owner}')` : `insert into ${name}(client_hash,minute_bucket) values ('x',now())`);
    expect(r.code === '42501', `${name}: A owner can write to it: ${brief({ rows: [], ...r })}`);
    continue;
  }
  const where = `where ${column}='${value}'`;
  expect(memberReadable.includes(name), `${name}: new table; decide who may read it and add it to this test`);
  const mine = await attempt(B.owner, `select * from ${name} ${where}`);
  // Its access rule consults a private table, so nobody can read it directly; the app uses service_queue().
  expect(name === 'public.table_service_requests' ? mine.code === '42501' : mine.rows?.length > 0, `${name}: the control read by B's owner found nothing`);
  const sample = (await rows(`select * from ${name} ${where} limit 1`))[0];
  if (name === 'public.restaurants') sample.is_published = false; // Publishing has its own rule, which would answer first.
  if (!sample) { expect(false, `${name}: the test has no sample row for B`); continue; }
  const insertable = await columns(name, 'INSERT'), updatable = await columns(name, 'UPDATE');
  for (const [who, actor] of everyone) {
    const read = await attempt(actor, `select * from ${name} ${where}`);
    expect(read.code === '42501' || read.rows?.length === 0, `${name}: ${who} can read B's rows`);
    for (const target of updatable) {
      const r = await attempt(actor, `update ${name} set ${target}=${target} ${where}`);
      expect(r.code === '42501' || r.count === 0, `${name}.${target}: ${who} can update B's rows`);
    }
    const removed = await attempt(actor, `delete from ${name} ${where}`);
    expect(removed.code === '42501' || removed.count === 0, `${name}: ${who} can delete B's rows`);
    const wide = await attempt(actor, `delete from ${name}`, [], () => fingerprint(B));
    expect(!wide.after || !changed(bravo, wide.after).length, `${name}: ${who} deleting everything reached B`);
    if (insertable.length) {
      const use = insertable.filter(c => sample[c] !== null && c !== 'id');
      const r = await attempt(actor, `insert into ${name}(${use}) select ${use.map(c => 'x.' + c)} from jsonb_populate_record(null::${name}, $1::jsonb) x`, [JSON.stringify(sample)]);
      expect(r.code === '42501', `${name}: ${who} can add a row to B: ${r.code ?? 'accepted'} ${r.message ?? ''}`);
    }
    if (column === 'restaurant_id' && updatable.includes(column)) {
      const r = await attempt(actor, `update ${name} set restaurant_id='${B.restaurant}'`);
      expect(r.code === '42501' || r.count === 0, `${name}: ${who} can move a row into B: ${r.code ?? r.count}`);
    }
  }
}

// A's own rows must not point at B's records.
for (const [what, sql] of [
  ['menu item in B category', `update public.menu_items set category_id='${B.category}' where id='${A.item}'`],
  ['new menu item in B category', `insert into public.menu_items(restaurant_id,category_id,name,price) values ('${A.restaurant}','${B.category}','x',1)`],
  ['promotion of B dish', `update public.promotions set menu_item_id='${B.item}' where id='${A.promotion}'`],
  ['photo on B dish', `insert into public.item_photos(restaurant_id,item_id,storage_path) values ('${A.restaurant}','${B.item}','${A.restaurant}/${B.item}/x.png')`],
]) {
  const r = await attempt(A.owner, sql);
  expect(r.code, `A owner can save a ${what}`);
}

// ---------- files ----------
for (const [bucket, file] of [['branding', 'x.png'], ['posters', `${B.item}/x.png`], ['item-photos', `${B.item}/x.png`], ['models', `${B.item}/x.glb`]]) {
  const where = `where bucket_id='${bucket}' and name like '${B.restaurant}/%'`;
  const add = `insert into storage.objects(bucket_id,name) values ('${bucket}','${B.restaurant}/${file}')`;
  expect(!(await attempt(B.owner, add)).code, `files/${bucket}: the control upload by B failed`);
  expect((await attempt(B.owner, `select * from storage.objects ${where}`)).rows?.length, `files/${bucket}: the control read by B failed`);
  for (const [who, actor] of everyone) {
    expect(!(await attempt(actor, `select * from storage.objects ${where}`)).rows?.length, `files/${bucket}: ${who} can list B's files`);
    expect((await attempt(actor, add)).code === '42501', `files/${bucket}: ${who} can upload into B's folder`);
    expect(!(await attempt(actor, `update storage.objects set metadata='{}' ${where}`)).count, `files/${bucket}: ${who} can replace B's files`);
    expect(!(await attempt(actor, `delete from storage.objects ${where}`)).count, `files/${bucket}: ${who} can delete B's files`);
    const moved = await attempt(actor, `update storage.objects set name='${B.restaurant}/${file}' where bucket_id='${bucket}' and name like '${A.restaurant}/%'`);
    expect(moved.code === '42501' || !moved.count, `files/${bucket}: ${who} can move a file into B's folder`);
  }
}

// ---------- live messages ----------
const topic = `table-service:${B.restaurant}`;
const receives = async actor => (await attempt(actor, 'select zaqoota_service.can_receive($1) as result', [topic])).rows?.[0].result === true;
expect(await receives(B.owner), 'live messages: the control by B owner failed');
for (const [who, actor] of everyone) expect(!await receives(actor), `live messages: ${who} can listen to B`);

assert.deepEqual(changed(bravo, await fingerprint(B)), [], 'B must be untouched after the whole run');
if (problems.length) {
  console.error(`${problems.length} of ${checks} isolation checks failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`PASS: ${checks} isolation checks on ${tables.length} tables and ${functions.length} functions (${counted.restaurant} restaurant, ${counted.operator} operator, ${counted.guest} guest, ${counted.self} other), 4 file areas and live messages`);
await db.close();
