import { expect, it } from 'vitest';
import { pickManagerAssignmentTable, submittedOrderCoverage } from './staffWorkspace';

it('flags submitted batches even if the latest batch is already served', () => {
  expect(submittedOrderCoverage([{ status: 'submitted' }, { status: 'served' }], true, false)).toBe('uncovered');
  expect(submittedOrderCoverage([{ status: 'served' }], true, false)).toBeNull();
});

it('separates unknown roster or queue data from confirmed missing coverage', () => {
  const orders = [{ status: 'submitted' }] as const;
  expect(submittedOrderCoverage(orders, false, true)).toBe('unknown');
  expect(submittedOrderCoverage(orders, false, false)).toBe('unknown');
  expect(submittedOrderCoverage(orders, true, true)).toBeNull();
});

it('keeps the chosen assignment table and never substitutes another for a removed scoped table', () => {
  expect(pickManagerAssignmentTable(['1', '7'], '7', '7')).toBe('7');
  expect(pickManagerAssignmentTable(['1', '3'], '7', '7')).toBe('');
  expect(pickManagerAssignmentTable(['1', '7'], '', '')).toBe('1');
});
