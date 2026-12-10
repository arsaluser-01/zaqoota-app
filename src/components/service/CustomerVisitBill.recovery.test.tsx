import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import CustomerVisitBill, { GuestBillRecovery } from './CustomerVisitBill';

vi.mock('../../lib/tableOrders', () => ({ getGuestVisitBill: vi.fn() }));
const renderError = (failure: 'read' | 'request', hasBill: boolean, checking = false) =>
  renderToStaticMarkup(<GuestBillRecovery failure={failure} hasBill={hasBill} checking={checking} onRetry={() => {}} />);

describe('diner bill recovery', () => {
  it('keeps billing unobtrusive until there is a result or a failure', () => {
    expect(renderToStaticMarkup(<CustomerVisitBill code="sample" table="3" loyaltyAvailable={false} />)).toBe('');
  });
  it('puts a read-only retry within reach after the very first failed bill read', () => {
    const initial = renderError('read', false);
    expect(initial).toContain('Couldn’t check your bill.');
    expect(initial).toContain('Retry bill status');
    expect(initial).not.toContain('last confirmed bill');
  });
  it('describes a stale existing bill without implying newly confirmed payment', () => {
    const delayed = renderError('read', true, true);
    expect(delayed).toContain('Showing your last confirmed bill');
    expect(delayed).toContain('Checking bill status');
    expect(delayed).toContain('aria-disabled="true"');
  });
  it('makes a lost request acknowledgement explicit and never labels the repair as a resend', () => {
    const ambiguous = renderError('request', true);
    expect(ambiguous).toContain('Couldn’t confirm whether the bill request reached staff');
    expect(ambiguous).toContain('Retry bill status');
    expect(ambiguous).not.toContain('Ask for the bill');
  });
});
