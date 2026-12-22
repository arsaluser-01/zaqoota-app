import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const base = '10000000-0000-4000-8000-000000000001';
const actor = '20000000-0000-4000-8000-000000000001';
const id = n => '30000000-0000-4000-8000-' + String(n).padStart(12,'0');
const catalog = async () => (await db.query('select public.get_operator_package_drafts() as result')).rows[0].result;
const create = async (request, prior, picks) => (await db.query(
  'select public.create_operator_package_draft_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb) as result',
  [id(request), prior, 'example', 'Example', 160000, 0, 0, 12, 0, 'Test fixture only', JSON.stringify(picks)]
)).rows[0].result;
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema zaqoota_billing;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('fixture.actor', true),'')::uuid
    $$;
    create function public.is_admin() returns boolean language sql stable as $$
      select coalesce(current_setting('fixture.mfa',true)='true',false)
    $$;
    create table zaqoota_billing.plan_versions (
      id uuid primary key default gen_random_uuid(), code text not null, version integer not null,
      name text not null, monthly_price_paisa bigint not null, setup_price_paisa bigint not null,
      standard_model_price_paisa bigint not null, dish_limit integer not null, ar_limit integer not null,
      features jsonb not null default '{}'::jsonb, published_at timestamptz, unique(code,version)
    );
    insert into zaqoota_billing.plan_versions values
      ('${base}','example',1,'Example',160000,0,0,12,0,'{"ordering":true,"preserve_me":true,"analytics":true}',now());
  `);
  for (const path of ['20261208043000_admin_package_drafts.sql','20261220213000_versioned_package_checklist.sql']) {
    await db.exec(await readFile(new URL('../../../supabase/migrations/' + path,import.meta.url),'utf8'));
  }
  await db.exec(`select set_config('fixture.actor','${actor}',false); set role authenticated;`);
  await assert.rejects(() => catalog(), { code:'42501' });
  await assert.rejects(() => create(1,base,['loyalty']), { code:'42501' });
  await db.exec("select set_config('fixture.mfa','true',false)");
  assert.equal((await catalog()).latest[0].package_checklist,null);
  for (const bad of [null, {}, ['future'], ['analytics','analytics'], [1]]) {
    await assert.rejects(() => create(1,base,bad), { code:'22023' });
  }
  const v2 = await create(1,base,['loyalty','analytics']);
  assert.equal(v2.version,2);
  assert.deepEqual(v2.package_checklist,['analytics','loyalty']);
  assert.deepEqual(await create(1,base,['analytics','loyalty']),v2);
  await assert.rejects(() => create(1,base,['feedback']), { code:'23514' });
  await assert.rejects(() => create(2,base,['feedback']), { code:'40001' });
  const v3 = await create(2,v2.id,[]);
  const data = await catalog();
  assert.equal(v3.version,3);
  assert.deepEqual(data.latest[0].package_checklist,[]);
  assert.deepEqual(data.history.find(item => item.id === v2.id).package_checklist,['analytics','loyalty']);
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../../../supabase/migrations/20261223120000_package_draft_offers_promotions.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('../../../supabase/migrations/20261223130000_draft_dish_photo_proposal.sql', import.meta.url), 'utf8'));
  await db.exec('set role authenticated');
  assert.deepEqual(await create(1,base,['analytics','loyalty']),v2);
  const propose = async (request, prior, limit) => (await db.query(
    'select public.create_operator_package_draft_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12) as result',
    [id(request), prior, 'example', 'Example', 160000, 0, 0, 12, 0, 'Photo proposal fixture', '["offers"]', limit]
  )).rows[0].result;
  await db.exec("select set_config('fixture.mfa','false',false)");
  await assert.rejects(() => propose(4,v3.id,1), {code:'42501'});
  await db.exec("select set_config('fixture.mfa','true',false)");
  await assert.rejects(() => propose(4,v3.id,2), {code:'22023'});
  const menu = await propose(4,v3.id,1);
  assert.equal(menu.dish_photo_limit,1);
  assert.deepEqual(await propose(4,v3.id,1),menu);
  await assert.rejects(() => propose(4,v3.id,3), {code:'23514'});
  await assert.rejects(() => propose(5,v3.id,3), {code:'40001'});
  const service = await propose(5,menu.id,3);
  const cleared = await propose(6,service.id,null);
  const result = await catalog();
  assert.equal(result.latest[0].dish_photo_limit,null);
  assert.deepEqual(result.history.filter(row => [menu.id,service.id,cleared.id].includes(row.id)).map(row => row.dish_photo_limit).sort(),[1,3,null]);
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../../../supabase/migrations/20261223150000_draft_analytics_access_proposal.sql', import.meta.url), 'utf8'));
  await db.exec('set role authenticated');
  assert.deepEqual(await create(1,base,['analytics','loyalty']),v2);
  assert.deepEqual(await propose(5,menu.id,3),service);
  const afterUpgrade = await catalog();
  assert.equal(afterUpgrade.history.find(row => row.id === v2.id).analytics_level,null);
  assert.equal(afterUpgrade.history.find(row => row.id === v2.id).legacy_analytics_flag,true);
  assert.deepEqual(afterUpgrade.history.find(row => row.id === v2.id).package_checklist,['analytics','loyalty']);
  const analytics = async (request, prior, level, checklist=['offers']) => (await db.query(
    'select public.create_operator_package_draft_v4($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13) as result',
    [id(request), prior, 'example', 'Example', 160000, 0, 0, 12, 0, 'Analytics proposal fixture', JSON.stringify(checklist), 3, level]
  )).rows[0].result;
  await db.exec("select set_config('fixture.mfa','false',false)");
  await assert.rejects(() => analytics(7,cleared.id,'limited'), {code:'42501'});
  await assert.rejects(() => catalog(), {code:'42501'});
  await db.exec("select set_config('fixture.mfa','true',false)");
  await assert.rejects(() => analytics(7,cleared.id,'overview'), {code:'22023'});
  await assert.rejects(() => analytics(7,cleared.id,'none',['analytics']), {code:'22023'});
  const unspecified = await analytics(7,cleared.id,null,['analytics']);
  assert.equal(unspecified.analytics_level,null);
  assert.deepEqual(unspecified.package_checklist,['analytics']);
  const none = await analytics(8,unspecified.id,'none');
  const limited = await analytics(9,none.id,'limited');
  assert.deepEqual(await analytics(9,none.id,'limited'),limited);
  await assert.rejects(() => analytics(9,none.id,'full'), {code:'23514'});
  await assert.rejects(() => analytics(10,none.id,'full'), {code:'40001'});
  const full = await analytics(10,limited.id,'full');
  const analyticsCatalog = await catalog();
  assert.equal(analyticsCatalog.latest[0].analytics_level,'full');
  assert.equal(analyticsCatalog.latest[0].dish_photo_limit,3);
  assert.deepEqual([none,limited,full].map(({id})=>analyticsCatalog.history.find(row=>row.id===id).analytics_level),['none','limited','full']);
  await db.exec('reset role');
  const rows = (await db.query('select version,features,published_at from zaqoota_billing.plan_versions order by version')).rows;
  assert.equal(rows.filter(row => row.published_at !== null).length,1);
  assert.deepEqual(rows[0].features,{ordering:true,preserve_me:true,analytics:true});
  assert.equal(rows.find(row => row.version===menu.version).features.proposed_dish_photo_limit,1);
  assert.equal(rows.some(row => 'dish_photo_limit' in row.features),false);
  assert.equal(rows.find(row => row.version===full.version).features.proposed_analytics_level,'full');
  assert.ok(rows.every(row => row.features.analytics===true));
  assert.equal((await db.query("select to_regclass('storage.objects') as object_table")).rows[0].object_table,null);
  console.log('PASS: Admin MFA, legacy V2 retry, proposed 1/3/unset, lost receipt, conflict, Analytics levels, chronology, photo preservation, no active key or Storage dependency.');
} finally {
  await db.close();
}
