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
      ('${base}','example',1,'Example',160000,0,0,12,0,'{"ordering":true,"preserve_me":true}',now());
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
  await db.exec('set role authenticated');
  assert.deepEqual(await create(1, base, ['analytics', 'loyalty']), v2);
  const offers = await create(3, v3.id, ['offers']);
  assert.deepEqual((await catalog()).latest[0].package_checklist, ['offers']);
  const promotions = await create(4, offers.id, ['promotions']);
  assert.deepEqual((await catalog()).latest[0].package_checklist, ['promotions']);
  const both = await create(5, promotions.id, ['promotions', 'offers']);
  assert.deepEqual(both.package_checklist, ['offers', 'promotions']);
  assert.deepEqual(await create(5, promotions.id, ['offers', 'promotions']), both);
  assert.deepEqual((await catalog()).history.find(item => item.id === offers.id).package_checklist, ['offers']);
  await assert.rejects(() => create(6, both.id, ['promotions', 'promotions']), { code: '22023' });
  await db.exec('reset role');
  const rows = (await db.query('select version,features,published_at from zaqoota_billing.plan_versions order by version')).rows;
  assert.equal(rows.filter(row => row.published_at !== null).length,1);
  assert.deepEqual(rows[0].features,{ordering:true,preserve_me:true});
  assert.deepEqual(rows[1].features,{ordering:true,preserve_me:true,package_checklist:['analytics','loyalty']});
  await assert.rejects(() => db.query("update zaqoota_billing.plan_versions set published_at=now() where version=2"), {code:'23514'});
  console.log('PASS: MFA, validation, exact retry, conflict, history, empty checklist and unchanged published version.');
} finally {
  await db.close();
}
