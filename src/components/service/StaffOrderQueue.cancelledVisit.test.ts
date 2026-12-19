import { describe, expect, it, vi } from 'vitest';
vi.mock('../../lib/supabase', () => ({ supabase: null, customerSupabase: null }));
import { canCloseCancelledVisit } from './StaffOrderQueue';

const cancelled = { status: 'cancelled' } as const;

describe('all-cancelled visit checkout', () => {
  it.each(['available', 'requested'] as const)('offers supervisors a no-payment close when the bill is %s', bill_state => {
    expect(canCloseCancelledVisit(true, { status: 'open', bill_state }, [cancelled, cancelled])).toBe(true);
  });

  it.each(['submitted', 'confirmed', 'served'] as const)('keeps the normal checkout with any %s order', status => {
    expect(canCloseCancelledVisit(true, { status: 'open', bill_state: 'available' }, [cancelled, { status }])).toBe(false);
  });

  it.each(['issued', 'needs_review', 'paid', 'closed_unpaid', null, undefined] as const)('does not replace checkout for bill state %s', bill_state => {
    expect(canCloseCancelledVisit(true, { status: 'open', bill_state }, [cancelled])).toBe(false);
  });

  it('does not add a waiter action or allow empty or already closed visits', () => {
    expect(canCloseCancelledVisit(false, { status: 'open', bill_state: 'available' }, [cancelled])).toBe(false);
    expect(canCloseCancelledVisit(true, { status: 'open', bill_state: 'available' }, [])).toBe(false);
    expect(canCloseCancelledVisit(true, { status: 'closed', bill_state: 'available' }, [cancelled])).toBe(false);
  });
});
