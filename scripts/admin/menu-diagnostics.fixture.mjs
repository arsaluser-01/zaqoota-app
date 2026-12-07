import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Fresh isolated PG only. Test roles stand in for the existing Supabase gate.
export async function runMenuDiagnosticsChecks(PGlite) {
  const db = new PGlite();
  const migration = new URL('../../supabase/migrations/20261207040000_admin_menu_support_snapshot.sql', import.meta.url);
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema zaqoota_service; create schema zaqoota_menu_import;
      create function auth.uid() returns uuid language sql as $$
        select nullif(current_setting('fixture.user_id', true), '')::uuid $$;
      create function public.is_admin() returns boolean language sql as $$
        select coalesce(current_setting('fixture.admin_mfa', true) = 'yes', false) $$;
      create table public.restaurants(id uuid primary key, is_published boolean not null);
      create table public.menu_items(restaurant_id uuid, is_available boolean, is_archived boolean);
      create table zaqoota_service.settings(restaurant_id uuid primary key, enabled boolean);
      create table zaqoota_service.active_tables(restaurant_id uuid, table_key text);
      create table zaqoota_menu_import.commits(restaurant_id uuid, result jsonb);
      insert into public.restaurants values
        ('11111111-1111-4111-8111-111111111111', true),
        ('22222222-2222-4222-8222-222222222222', false);
      insert into public.menu_items values
        ('11111111-1111-4111-8111-111111111111', true, false),
        ('11111111-1111-4111-8111-111111111111', true, true),
        ('11111111-1111-4111-8111-111111111111', false, false),
        ('22222222-2222-4222-8222-222222222222', true, false);
      insert into zaqoota_service.settings values ('11111111-1111-4111-8111-111111111111', true);
      insert into zaqoota_service.active_tables values ('11111111-1111-4111-8111-111111111111', 'synthetic');
      insert into zaqoota_menu_import.commits values ('22222222-2222-4222-8222-222222222222', '{"private_payload":"not returned"}');
    `);
    await db.exec(await readFile(migration, 'utf8'));
    const call = (rid) => db.query('select public.get_operator_menu_diagnostics($1) as result', [rid]);
    const a = '11111111-1111-4111-8111-111111111111', b = '22222222-2222-4222-8222-222222222222';
    await db.exec('set role anon');
    await assert.rejects(call(a), { code: '42501' });
    await db.exec('set role service_role');
    await assert.rejects(call(a), { code: '42501' });
    await db.exec("set role authenticated; set fixture.user_id = '33333333-3333-4333-8333-333333333333'");
    await assert.rejects(call(a), { code: '42501' });
    await db.exec("set fixture.admin_mfa = 'yes'");
    const first = (await call(a)).rows[0].result;
    const second = (await call(b)).rows[0].result;
    assert.deepEqual(Object.keys(first).sort(), [
      'active_menu_items', 'checked_at', 'configured_service_tables', 'published',
      'saved_menu_imports', 'table_service_configured',
    ]);
    assert.ok(Number.isFinite(Date.parse(first.checked_at)));
    assert.deepEqual([first.published, first.table_service_configured, first.configured_service_tables, first.active_menu_items, first.saved_menu_imports],
      [true, true, 1, 1, 0]);
    assert.deepEqual([second.published, second.table_service_configured, second.configured_service_tables, second.active_menu_items, second.saved_menu_imports],
      [false, null, 0, 1, 1]);
    await assert.rejects(call('44444444-4444-4444-8444-444444444444'), { code: 'P0002' });
    await db.exec("set fixture.user_id = ''");
    await assert.rejects(call(a), { code: '42501' });
    console.log('9 isolated aggregate and operator-scope assertions passed');
  } finally { await db.close(); }
}
