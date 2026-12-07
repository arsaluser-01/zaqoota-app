import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function runGuestDiagnosticsChecks(PGlite) {
  const db = new PGlite();
  const migration = new URL('../../supabase/migrations/20261207044000_admin_guest_support_snapshot.sql', import.meta.url);
  const tenant = '11111111-1111-4111-8111-111111111111';
  const other = '22222222-2222-4222-8222-222222222222';
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema zaqoota_loyalty; create schema zaqoota_feedback;
      create schema zaqoota_recommendations; create schema zaqoota_offers; create schema zaqoota_support;
      grant usage on schema zaqoota_support to authenticated;
      create function auth.uid() returns uuid language sql as $$
        select nullif(current_setting('fixture.user_id', true), '')::uuid $$;
      create function public.is_admin() returns boolean language sql as $$
        select coalesce(current_setting('fixture.admin_mfa', true) = 'yes', false) $$;
      create table public.restaurants(id uuid primary key);
      create table zaqoota_loyalty.programs(restaurant_id uuid primary key, enabled boolean);
      create table zaqoota_feedback.settings(restaurant_id uuid primary key, enabled boolean, google_review_url text);
      create table zaqoota_recommendations.settings(restaurant_id uuid primary key, enabled boolean);
      create table zaqoota_offers.offers(restaurant_id uuid, enabled boolean, archived boolean);
      insert into public.restaurants values ('${tenant}'), ('${other}');
      insert into zaqoota_loyalty.programs values ('${tenant}',true);
      insert into zaqoota_feedback.settings values ('${tenant}',false,'https://example.invalid/private-fixture-link'), ('${other}',true,'   ');
      insert into zaqoota_recommendations.settings values ('${tenant}',false);
      insert into zaqoota_offers.offers values ('${tenant}',true,false), ('${tenant}',true,true), ('${tenant}',false,false), ('${other}',true,false), ('${other}',true,false);
    `);
    await db.exec(await readFile(migration, 'utf8'));
    const call = (id) => db.query('select public.get_operator_guest_diagnostics($1) as result',[id]);
    await db.exec('set role anon');
    await assert.rejects(call(tenant), {code:'42501'});
    await db.exec('set role service_role');
    await assert.rejects(call(tenant), {code:'42501'});
    await db.exec("set role authenticated; set fixture.user_id = '33333333-3333-4333-8333-333333333333'");
    await assert.rejects(call(tenant), {code:'42501'});
    await db.exec("set fixture.admin_mfa = 'yes'");
    const { checked_at: firstTime, ...first } = (await call(tenant)).rows[0].result;
    const { checked_at: secondTime, ...second } = (await call(other)).rows[0].result;
    assert.ok(Number.isFinite(Date.parse(firstTime)) && Number.isFinite(Date.parse(secondTime)));
    assert.deepEqual(first,{loyalty_enabled:true,feedback_enabled:false,review_link_configured:true,recommendations_enabled:false,offers_switched_on:1});
    assert.deepEqual(second,{loyalty_enabled:null,feedback_enabled:true,review_link_configured:false,recommendations_enabled:null,offers_switched_on:2});
    await assert.rejects(call('44444444-4444-4444-8444-444444444444'), {code:'P0002'});
    await db.exec("set fixture.user_id = ''");
    await assert.rejects(call(tenant), {code:'42501'});
    console.log('8 isolated guest feature setup assertions passed');
  } finally { await db.close(); }
}
