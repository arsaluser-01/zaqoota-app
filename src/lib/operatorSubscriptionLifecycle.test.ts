import { describe, expect, it } from 'vitest';
import { agreementActionLabel, billingLifecycleNotice, hasUnappliedSubscriptionCharge, packageChangePreview, subscriptionChargeLabel, subscriptionChargePreview } from './operatorSubscriptionLifecycle';

const start='2026-12-01T00:00:00+05:00';
const end='2027-01-01T00:00:00+05:00';
const now=Date.parse('2026-12-08T00:00:00+05:00');
const current={ plan_version_id:'v1', starts_at:start, paid_until:end };
const waiting={ ...current, paid_until:start };
const open={ kind:'subscription', applied:false, voided:false };

describe('operator agreement and renewal copy',()=>{
  it('identifies a first assignment without treating an unknown snapshot as unassigned',()=>{
    expect(agreementActionLabel(null)).toBe('Assign first package');
    expect(agreementActionLabel(undefined)).toBe('Review package change');
    expect(packageChangePreview(null,'v2',now)).toContain('does not create a charge, verify payment, or grant paid access');
  });
  it('allows truthful copy for current-term same-version limit edits',()=>{
    const note=packageChangePreview(current,'v1',now);
    expect(note).toContain('same version');
    expect(note).toContain('can change immediately if the server accepts');
    expect(note).toContain('start, paid-through date and payment history stay unchanged');
  });
  it('does not represent a different version as queued or prorated during a paid term',()=>{
    const note=packageChangePreview(current,'v2',now);
    expect(note).toContain('recorded paid term runs through');
    expect(note).toContain('server blocks a different version');
    expect(note).toContain('Nothing is queued or prorated');
  });
  it('permits an immediate reviewed change at the exclusive paid-through boundary without implying renewal',()=>{
    const note=packageChangePreview(current,'v2',Date.parse(end));
    expect(note).toContain('changes the agreement now, not on a future date');
    expect(note).toContain('does not create a new paid term');
  });
  it('distinguishes future unpaid boundary from a paid term',()=>{
    const future={ ...waiting, starts_at:end, paid_until:end };
    const note=packageChangePreview(future,'v2',now);
    expect(note).toContain('recorded agreement boundary');
    expect(note).not.toContain('recorded paid term');
  });
  it('identifies legacy non-midnight start without attempting a change',()=>{
    expect(packageChangePreview({...current,starts_at:'2026-12-01T00:43:00+05:00'},'v1',now)).toContain('Billing support must review it');
  });
  it('keeps incomplete snapshot guidance noncommittal',()=>{
    const note=packageChangePreview({...current,paid_until:'bad'},'different',now);
    expect(note).toContain('review eligibility');
    expect(note).not.toContain('changes the agreement now');
  });
  it('recognizes only unapplied and unvoided subscription charges as reusable',()=>{
    expect(hasUnappliedSubscriptionCharge([{...open,applied:true},{...open,voided:true},{...open,kind:'setup'}])).toBe(false);
    expect(hasUnappliedSubscriptionCharge([open])).toBe(true);
    expect(subscriptionChargePreview(current,[open])).toContain('reuses it without changing its months, dates or amount');
  });
  it('distinguishes first term charges from renewals, with unknown as neutral',()=>{
    expect(subscriptionChargeLabel(waiting)).toBe('First subscription term');
    expect(subscriptionChargeLabel(current)).toBe('Subscription renewal');
    expect(subscriptionChargeLabel(undefined)).toBe('Subscription term charge');
    expect(subscriptionChargePreview(waiting,[])).toContain('no earlier than the agreement start or today');
    expect(subscriptionChargePreview(current,[])).toContain('latest of the agreement start, paid-through date or today');
  });
  it('never equates assignment, recording, charging, or verification with active access',()=>{
    expect(billingLifecycleNotice('package',true,{})).toContain('No charge or payment was recorded');
    expect(billingLifecycleNotice('package',false,{})).toContain('Paid dates and payment history were not changed');
    expect(billingLifecycleNotice('payment',false,{})).toContain('does not verify payment or change access');
    expect(billingLifecycleNotice('verify',false,{})).toContain('effective access separately');
    expect(billingLifecycleNotice('charge',false,{existing:true})).toContain('Dates, amount and access did not change');
    expect(billingLifecycleNotice('charge',false,{})).toContain('does not verify payment or extend access');
  });
});
