import { expect, it } from 'vitest';
import { summarizeStaffDraft } from './staffOrderDraft';

it('summarizes quantities and selected unit prices without applying promotions', () => {
  expect(summarizeStaffDraft([
    { quantity: 2, price: 450 },
    { quantity: 1, price: 275 },
  ])).toEqual({ itemCount: 3, subtotal: 1175 });
});

it('returns an empty summary for an empty draft', () => {
  expect(summarizeStaffDraft([])).toEqual({ itemCount: 0, subtotal: 0 });
});
