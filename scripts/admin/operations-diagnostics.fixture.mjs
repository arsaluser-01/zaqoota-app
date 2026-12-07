import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function runOperationsDiagnosticsChecks(PGlite) {
  const db = new PGlite();
  const migration = new URL('../../supabase/migrations/20261207043000_admin_operations_support_snapshot.sql', import.meta.url);
  const tenant = '11111111-1111-4111-8111-111111111111';
  const other = '22222222-2222-4222-8222-222222222222';
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema zaqoota_service; create schema zaqoota_orders; create schema zaqoota_support;
      grant usage on schema zaqoota_support to authenticated;
      create function auth.uid() returns uuid language sql as $$
        select nullif(current_setting('fixture.user_id', true), '')::uuid $$;
      create function public.is_admin() returns boolean language sql as $$
        select coalesce(current_setting('fixture.admin_mfa', true) = 'yes', false) $$;
      create table public.restaurants(id uuid primary key);
      create table zaqoota_orders.order_batches(restaurant_id uuid, status text, created_at timestamptz);
      create table public.table_service_requests(restaurant_id uuid, status text, created_at timestamptz);
      create table zaqoota_service.staff(restaurant_id uuid, role text, availability text);
      insert into public.restaurants values ('${tenant}'), ('${other}');
      insert into zaqoota_orders.order_batches values
        ('${tenant}', 'submitted', now() - interval '23 hours'),
        ('${tenant}', 'confirmed', now() - interval '1 hour'),
        ('${tenant}', 'served', now() - interval '2 hours'),
        ('${tenant}', 'cancelled', now() - interval '3 hours'),
        ('${tenant}', 'submitted', now() - interval '24 hours'),
        ('${tenant}', 'served', now() + interval '1 hour'),
        ('${other}', 'submitted', now() - interval '23 hours');
      insert into public.table_service_requests values
        ('${tenant}', 'pending', now() - interval '2 hours'),
        ('${tenant}', 'pending', now() - interval '4 hours'),
        ('${tenant}', 'accepted', now() - interval '3 hours'),
        ('${tenant}', 'completed', now() - interval '2 hours'),
        ('${tenant}', 'accepted', now() + interval '1 hour'),
        ('${other}', 'accepted', now() - interval '2 hours');
      insert into zaqoota_service.staff values
        ('${tenant}', 'waiter', 'available'),
        ('${tenant}', 'waiter', 'break'),
        ('${tenant}', 'waiter', 'off_shift'),
        ('${tenant}', 'manager', 'available'),
        ('${other}', 'waiter', 'available');
    `);
    await db.exec(await readFile(migration, 'utf8'));
    const call = (id) => db.query('select public.get_operator_operations_diagnostics($1) as result',[id]);
    await db.exec('set role anon');
    await assert.rejects(call(tenant), {code:'42501'});
    await db.exec('set role service_role');
    await assert.rejects(call(tenant), {code:'42501'});
    await db.exec("set role authenticated; set fixture.user_id = '33333333-3333-4333-8333-333333333333'");
    await assert.rejects(call(tenant), {code:'42501'});
    await db.exec("set fixture.admin_mfa = 'yes'");
    const { orders, requests, staff, checked_at, ...rest } = (await call(tenant)).rows[0].result;
    assert.deepEqual(orders,{submitted:1,confirmed:1,served:1,cancelled:1});
    assert.deepEqual(requests,{pending:1,accepted:1});
    assert.deepEqual(staff,{available:1,break:1,off_shift:1});
    assert.ok(Number.isFinite(Date.parse(checked_at)));
    assert.deepEqual(rest,{});
    const zero = (await call(other)).rows[0].result;
    assert.deepEqual(zero.orders,{submitted:1,confirmed:0,served:0,cancelled:0});
    assert.deepEqual(zero.requests,{pending:0,accepted:1});
    assert.deepEqual(zero.staff,{available:1,break:0,off_shift:0});
    await assert.rejects(call('44444444-4444-4444-8444-444444444444'), {code:'P0002'});
    await db.exec("set fixture.user_id = ''");
    await assert.rejects(call(tenant), {code:'42501'});
    console.log('13 isolated operations snapshot assertions passed');
  } finally { await db.close(); }
}
