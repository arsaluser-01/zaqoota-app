import { describe, expect, it } from 'vitest';
import { tableOrderLimitNotice } from './tableOrderLimits';

const lines = (...quantities: number[]) => quantities.map(quantity => ({ quantity }));

describe('dine-in order limits', () => {
  it('accepts exactly 20 per selection, 20 selections and 50 units', () => {
    expect(tableOrderLimitNotice(lines(20, 12, ...Array<number>(18).fill(1)))).toBeNull();
  });
  it('explains how to reduce a selection over 20', () => {
    expect(tableOrderLimitNotice(lines(21, 1))).toMatch(/Reduce.*20/);
  });
  it('explains the 20-selection limit even when the total is under 50', () => {
    expect(tableOrderLimitNotice(lines(...Array<number>(21).fill(1)))).toMatch(/20 selections/);
  });
  it('gives the specific number of extra units, then clears after correction', () => {
    expect(tableOrderLimitNotice(lines(20, 20, 13))).toMatch(/Remove 3 units.*50 units/);
    expect(tableOrderLimitNotice(lines(20, 20, 10))).toBeNull();
  });
  it.each([NaN, Infinity, 0, -1, 1.5])('rejects invalid quantity %s', quantity => {
    expect(tableOrderLimitNotice(lines(quantity))).toMatch(/invalid quantity/);
  });
  it('leaves the empty cart to its existing empty state', () => {
    expect(tableOrderLimitNotice([])).toBeNull();
  });
});
