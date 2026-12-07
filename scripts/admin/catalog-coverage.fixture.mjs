import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function runCatalogCoverageChecks(PGlite) {
  const db = new PGlite();
  const id = n => '11111111-1111-4111-8111-' + String(n).padStart(12,'0');
  const migration = name => readFile(new URL('../../supabase/migrations/' + name, import.meta.url),'utf8');
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema zaqoota_service; create schema zaqoota_menu_import;
      create function auth.uid() returns uuid language sql as $$
        select nullif(current_setting('fixture.user_id', true), '')::uuid $$;
      create function public.is_admin() returns boolean language sql as $$
        select coalesce(current_setting('fixture.admin_mfa', true) = 'yes', false) $$;
      create table public.restaurants(id uuid primary key, is_published boolean);
      create table public.menu_items(id uuid primary key, restaurant_id uuid, is_available boolean, is_archived boolean, name_ur text, poster_path text);
      create table public.item_photos(item_id uuid, restaurant_id uuid, storage_path text);
      create table zaqoota_service.settings(restaurant_id uuid, enabled boolean);
      create table zaqoota_service.active_tables(restaurant_id uuid);
      create table zaqoota_menu_import.commits(restaurant_id uuid);
    `);
    for (const n of [1,2,3]) await db.query('insert into public.restaurants values ($1,$2)',[id(n),n===1]);
    for (const row of [
      [1,1,true,false,'چائے', 'fixture-poster'],
      [2,1,true,false,null,null],
      [3,1,true,false,' \t',' \t'],
      [4,1,true,true,null,null],
      [5,1,false,false,null,null],
      [6,2,true,false,'پانی','fixture-poster'],
    ]) await db.query('insert into public.menu_items values ($1,$2,$3,$4,$5,$6)',[id(row[0]),id(row[1]),...row.slice(2)]);
    for (const [item,restaurant,path] of [[2,1,'fixture-gallery'],[3,2,'foreign-gallery'],[3,1,' \t']])
      await db.query('insert into public.item_photos values ($1,$2,$3)',[id(item),id(restaurant),path]);
    await db.query('insert into zaqoota_service.settings values ($1,false)',[id(1)]);
    await db.query('insert into zaqoota_service.active_tables values ($1)',[id(1)]);
    await db.query('insert into zaqoota_menu_import.commits values ($1)',[id(1)]);
    await db.exec(await migration('20261207040000_admin_menu_support_snapshot.sql'));
    const call = async n => (await db.query('select public.get_operator_menu_diagnostics($1) as report',[id(n)])).rows[0].report;
    await db.exec("set role authenticated; set fixture.user_id = '" + id(80) + "'; set fixture.admin_mfa = 'yes'");
    const {checked_at: beforeTime, ...before} = await call(1);
    await db.exec('reset role');
    await db.exec(await migration('20261207063000_admin_catalog_coverage.sql'));
    await db.exec('set role anon');
    await assert.rejects(call(1),{code:'42501'});
    await db.exec('set role service_role');
    await assert.rejects(call(1),{code:'42501'});
    await db.exec("set role authenticated; set fixture.admin_mfa = 'no'");
    await assert.rejects(call(1),{code:'42501'});
    await db.exec("set fixture.admin_mfa = 'yes'");
    const {checked_at, items_without_configured_photo, items_using_original_name_in_urdu, ...unchanged} = await call(1);
    assert.ok(Number.isFinite(Date.parse(beforeTime)) && Number.isFinite(Date.parse(checked_at)));
    assert.deepEqual(unchanged,before);
    assert.equal(items_without_configured_photo,1);
    assert.equal(items_using_original_name_in_urdu,2);
    const other = await call(2);
    assert.deepEqual([other.active_menu_items,other.items_without_configured_photo,other.items_using_original_name_in_urdu],[1,0,0]);
    const empty = await call(3);
    assert.deepEqual([empty.active_menu_items,empty.items_without_configured_photo,empty.items_using_original_name_in_urdu],[0,0,0]);
    await assert.rejects(call(4),{code:'P0002'});
    console.log('10 isolated catalog coverage assertions passed');
  } finally { await db.close(); }
}
