import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function runArDiagnosticsChecks(PGlite) {
  const db = new PGlite();
  const migration = new URL('../../supabase/migrations/20261207050500_admin_ar_support_snapshot.sql', import.meta.url);
  const id = (n) => '11111111-1111-4111-8111-' + String(n).padStart(12,'0');
  const rows = [
    [1,1,true,false,true,1,'approved',1,1],
    [2,1,true,false,true,2,'pending',1,2],
    [3,1,true,false,true,3,'approved',2,3],
    [4,1,true,false,true,4,'approved',1,99],
    [5,1,true,false,true,null,null,1,5],
    [6,1,true,true,true,6,'approved',1,6],
    [7,1,false,false,true,7,'approved',1,7],
    [8,1,true,false,false,8,'approved',1,8],
    [9,2,true,false,true,9,'approved',2,9],
  ];
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema zaqoota_support;
      grant usage on schema zaqoota_support to authenticated;
      create function auth.uid() returns uuid language sql as $$
        select nullif(current_setting('fixture.user_id', true), '')::uuid $$;
      create function public.is_admin() returns boolean language sql as $$
        select coalesce(current_setting('fixture.admin_mfa', true) = 'yes', false) $$;
      create table public.restaurants(id uuid primary key);
      create table public.menu_items(id uuid primary key, restaurant_id uuid, is_available boolean, is_archived boolean, ar_enabled boolean, active_model_id uuid);
      create table public.models(id uuid primary key, restaurant_id uuid, item_id uuid, review_status text);
      insert into public.restaurants values ('${id(1)}'), ('${id(2)}'), ('${id(3)}');
    `);
    for (const [dish, restaurant, available, archived, enabled, model, status, modelRestaurant, modelDish] of rows) {
      await db.query('insert into public.menu_items values ($1,$2,$3,$4,$5,$6)', [id(dish),id(restaurant),available,archived,enabled,model === null ? null : id(model)]);
      if (model !== null) await db.query('insert into public.models values ($1,$2,$3,$4)', [id(model),id(modelRestaurant),id(modelDish),status]);
    }
    await db.exec(await readFile(migration,'utf8'));
    const call = (n) => db.query('select public.get_operator_ar_diagnostics($1) as result', [id(n)]);
    await db.exec('set role anon');
    await assert.rejects(call(1), {code:'42501'});
    await db.exec('set role service_role');
    await assert.rejects(call(1), {code:'42501'});
    await db.exec("set role authenticated; set fixture.user_id = '" + id(80) + "'");
    await assert.rejects(call(1), {code:'42501'});
    await db.exec("set fixture.admin_mfa = 'yes'");
    for (const [restaurant, switchedOn, approved] of [[1,5,1],[2,1,1],[3,0,0]]) {
      const { checked_at, ...result } = (await call(restaurant)).rows[0].result;
      assert.ok(Number.isFinite(Date.parse(checked_at)));
      assert.deepEqual(result,{ar_switched_on:switchedOn,approved_active_models:approved});
    }
    await assert.rejects(call(4), {code:'P0002'});
    await db.exec("set fixture.user_id = ''");
    await assert.rejects(call(1), {code:'42501'});
    console.log('11 isolated AR readiness assertions passed');
  } finally { await db.close(); }
}
