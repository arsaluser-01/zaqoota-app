import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(new URL('../../supabase/migrations/20261210021500_waiter_close_covered_visit.sql', import.meta.url), 'utf8');
const closure = sql.split('$close$')[1];
describe('waiter visit closure rollout contract', () => {
  it('adds an authenticated waiter action without replacing manager or paid checkout', () => {
    expect(sql).toContain('from public,anon,authenticated,service_role;');
    expect(sql).toContain('grant execute on function public.foodlantern_waiter_close_visit(uuid,uuid) to authenticated;');
    expect(sql).not.toMatch(/create (?:or replace )?function public\.(close_table_order_session|foodlantern_staff_bill)/i);
  });
  it('checks current access and bill state before closing the exact eligible visit', () => {
    expect(closure).toContain('auth.uid()');
    expect(closure).toContain("s.role='waiter' and s.availability='available'");
    expect(closure).toContain('zaqoota_shared_floor.handling_waiter');
    expect(closure).toContain('zaqoota_service.staff_table_assignments');
    expect(closure).toContain("s.table_key=table_label and s.status='open' for update");
    expect(closure).toContain('zaqoota_visit_billing.active_terms');
    expect(closure).toContain('zaqoota_visit_billing.visit_terms');
    expect(closure).toContain("b.status in ('submitted','confirmed')");
    expect(closure).toContain("actor,'session_closed'");
    expect(closure).not.toMatch(/(?:insert into|update) zaqoota_(?:visit_billing|loyalty)\./i);
  });
});
