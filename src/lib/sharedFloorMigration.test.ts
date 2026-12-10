import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(new URL('../../supabase/migrations/20261210000100_shared_floor_waiter_routing.sql', import.meta.url), 'utf8');

describe('Shared floor rollout contract', () => {
  it('defaults to fixed tables and never opts an existing restaurant in during migration', () => {
    expect(migration).toContain("coalesce(current_mode,'fixed')");
    expect(migration).not.toMatch(/^insert into zaqoota_shared_floor\.policies/gm);
    expect(migration.match(/^begin;$/gm)).toHaveLength(1);
    expect(migration.match(/^commit;$/gm)).toHaveLength(1);
  });
  it('claims a table only once while sharing only minimal waiting-work fields', () => {
    expect(migration).toContain('primary key(restaurant_id,table_key)');
    expect(migration).toContain('for update;');
    expect(migration).toContain("'waiting_orders',o.count");
    expect(migration).not.toContain("'line_items'");
  });
  it('does not create waiting work from served batches alone', () => {
    expect(migration).toContain("b.status in ('submitted','confirmed')");
    expect(migration).toContain('zaqoota_visit_billing.bill_requests b');
    expect(migration).toContain('order by (w.new_orders>0) desc,w.since,t.table_key');
  });
  it('keeps staff and waiter RPCs off the anonymous role', () => {
    expect(migration).toContain('grant execute on function public.foodlantern_shared_floor(uuid,text) to authenticated;');
    expect(migration).toContain('grant execute on function public.foodlantern_floor_mode(uuid,text) to authenticated;');
    expect(migration).not.toMatch(/grant execute[^;]+to [^;]*anon;/i);
  });
});
