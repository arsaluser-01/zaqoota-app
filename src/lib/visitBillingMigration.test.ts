import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(new URL('../../supabase/migrations/20261209231701_paid_visit_billing.sql', import.meta.url), 'utf8');
describe('visit billing release contract', () => {
  it('has one outer transaction and does not activate any restaurant as part of migration', () => {
    expect(migration.match(/^begin;$/gm)).toHaveLength(1);
    expect(migration.match(/^commit;$/gm)).toHaveLength(1);
    expect(migration).not.toMatch(/^insert into zaqoota_visit_billing\.active_terms/gm);
  });
  it('requires a paid visit and one linked award per session', () => {
    expect(migration).toMatch(/create table zaqoota_visit_billing\.awards\s*\(\s*session_id uuid primary key/i);
    expect(migration).toContain('references zaqoota_visit_billing.payments(session_id, restaurant_id)');
    expect(migration).toContain('visit_award_required');
    expect(migration).toContain("l.kind = 'award' and l.delta = 1");
  });
  it('only grants staff actions to the authenticated database role', () => {
    for (const name of ['foodlantern_staff_bill','foodlantern_staff_visit_award','foodlantern_owner_bill_settings']) {
      expect(migration).toMatch(new RegExp('grant execute on function public\\.' + name + '\\([^\\n]+\\) to authenticated;'));
      expect(migration).not.toMatch(new RegExp('grant execute on function public\\.' + name + '\\([^\\n]+\\) to [^;]*anon'));
    }
  });
});
