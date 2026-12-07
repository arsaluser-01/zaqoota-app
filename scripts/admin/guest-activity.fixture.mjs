import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function runGuestActivityChecks(PGlite) {
  const db = new PGlite();
  const id=n=>'22222222-2222-4222-8222-'+String(n).padStart(12,'0');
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
      create table public.menu_events(restaurant_id uuid, event_type text, created_at timestamptz);
      insert into public.restaurants values ('${id(1)}'), ('${id(2)}'), ('${id(3)}');
      insert into public.menu_events values
        ('${id(1)}','menu_open',statement_timestamp()-interval '167 hours 59 minutes'),
        ('${id(1)}','menu_open',statement_timestamp()-interval '12 hours'),
        ('${id(1)}','item_view',statement_timestamp()-interval '12 hours'),
        ('${id(1)}','ar_start',statement_timestamp()-interval '12 hours'),
        ('${id(1)}','ar_failed',statement_timestamp()-interval '12 hours'),
        ('${id(1)}','ar_failed',statement_timestamp()-interval '13 hours'),
        ('${id(1)}','menu_open',statement_timestamp()-interval '168 hours 1 minute'),
        ('${id(1)}','item_view',statement_timestamp()+interval '1 minute'),
        ('${id(1)}','unknown',statement_timestamp()-interval '12 hours'),
        ('${id(2)}','item_view',statement_timestamp()-interval '12 hours');
    `);
    const migration=new URL('../../supabase/migrations/20261207073000_admin_guest_activity.sql', import.meta.url);
    await db.exec(await readFile(migration,'utf8'));
    const call=async n=>(await db.query('select public.get_operator_guest_activity($1) report',[id(n)])).rows[0].report;
    await db.exec('set role anon');
    await assert.rejects(call(1),{code:'42501'});
    await db.exec('set role service_role');
    await assert.rejects(call(1),{code:'42501'});
    await db.exec("set role authenticated; set fixture.user_id = '"+id(80)+"'");
    await assert.rejects(call(1),{code:'42501'});
    await db.exec("set fixture.admin_mfa = 'yes'");
    for (const [n,menu_opens,dish_views,ar_starts,ar_failures] of [[1,2,1,1,2],[2,0,1,0,0],[3,0,0,0,0]]) {
      const {checked_at,...counts}=await call(n);
      assert.ok(Number.isFinite(Date.parse(checked_at)));
      assert.deepEqual(counts,{menu_opens,dish_views,ar_starts,ar_failures});
    }
    await assert.rejects(call(4),{code:'P0002'});
    await db.exec("set fixture.user_id = ''");
    await assert.rejects(call(1),{code:'42501'});
    console.log('11 isolated guest activity assertions passed');
  } finally {await db.close();}
}
