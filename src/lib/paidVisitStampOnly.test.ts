import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
describe('paid-visit-only loyalty release contract', () => {
  const migration = read('../../supabase/migrations/20261210025500_require_paid_visit_for_loyalty_stamp.sql');
  it('keeps the legacy award action fail-closed without a legacy award ledger branch', () => {
    expect(migration).toMatch(/if p_action = 'award' then\s+return jsonb_build_object\('status','visit_award_required'\);/);
    expect(migration).toContain("auth.uid(), 'redeem', -program.target");
    expect(migration.match(/insert into zaqoota_loyalty\.ledger/g)).toHaveLength(1);
    expect(migration.match(/p_purchase_reference|p_purchase_minor/g)).toHaveLength(2);
    expect(migration).not.toContain('active_terms');
    expect(migration).toContain('grant execute on function public.loyalty_operate(uuid,uuid,text,text,integer) to authenticated;');
  });
  it('only allows check or redemption from the staff loyalty operator and does not route earning through a staff scan', () => {
    const operator = read('../components/LoyaltyOperator.tsx');
    const client = read('./loyalty.ts');
    expect(operator).toContain("checked?.action === 'redeem' ? 'redeem' : 'check'");
    expect(operator).toContain('Eligible stamps are awarded automatically when staff confirm payment');
    expect(operator).not.toContain('This is a stamp code. In Live Tickets → Table-wise');
    expect(read('../components/service/StaffVisitBill.tsx')).not.toContain('foodlantern_staff_visit_award');
    expect(operator).not.toMatch(/Unique receipt or order reference|Confirmed purchase total|Confirm stamp/);
    expect(client).toContain("action: 'check' | 'redeem'");
    expect(client).toContain('p_purchase_reference: null, p_purchase_minor: null');
  });
});
