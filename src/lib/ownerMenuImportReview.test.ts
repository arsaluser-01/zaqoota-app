import { describe, expect, it } from 'vitest';
import { extractionReviewDemo, extractionReviewFlags, parseOwnerExtraction } from './ownerMenuImportReview';

describe('verified import review data', () => {
  it('accepts both new Edge metadata and legacy cached transport envelopes', () => {
    const items = [extractionReviewDemo[0]];
    expect(parseOwnerExtraction({ items, mocked: false })).toEqual({ items, mocked: false });
    expect(parseOwnerExtraction({ items })).toEqual({ items, mocked: false });
    expect(parseOwnerExtraction({ items, mocked: true })).toEqual({ items, mocked: true });
    expect(parseOwnerExtraction({ items: [] })).toEqual({ items: [], mocked: false });
  });

  it('keeps malformed metadata and fabricated or malformed rows out of the preview', () => {
    const items = [extractionReviewDemo[0]];
    for (const value of [null, [], { items, mocked: 'true' }, { items, warning: 'unexpected' },
      { items: [{ ...items[0], price: '180' }] }, { items: [{ ...items[0], price: 19.999 }] },
      { items: [{ ...items[0], confidence: 0.99 }] }]) {
      expect(() => parseOwnerExtraction(value)).toThrow();
    }
  });

  it('preserves the provider warning and never infers a missing price or foreign currency', () => {
    const dish = extractionReviewDemo[1];
    expect(extractionReviewFlags({ ...dish, currency: 'USD', category: null, price: '' }, true)).toEqual([
      'Category is missing.', 'Price is missing or unclear.', 'Currency must be verified as PKR.',
      'Possible duplicate name; existing dishes will not be replaced.', dish.warning,
    ]);
  });

  it('clears corrected validity issues but does not treat that as source verification', () => {
    const item = { ...extractionReviewDemo[0], price: '19.99' };
    expect(extractionReviewFlags(item, false)).toEqual([]);
    for (const price of ['-2', '19.999', '1e2', '10,000', '10000001']) {
      expect(extractionReviewFlags({ ...item, price }, false)).toContain('Enter a non-negative price with at most two decimals.');
    }
  });
});
