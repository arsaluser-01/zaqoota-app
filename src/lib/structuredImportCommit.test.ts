import { expect, it, vi } from 'vitest';
import { parseStructuredImportReceipt, structuredImportAttempt } from './structuredImportCommit';

it('reuses an unresolved request only for the same restaurant and approved rows', () => {
  const makeId = vi.fn().mockReturnValueOnce('one').mockReturnValueOnce('two').mockReturnValueOnce('three').mockReturnValueOnce('four');
  const rows = [{ name: 'Tea', price: 90 }];
  const first = structuredImportAttempt(null, 'cafe', rows, makeId);
  expect(structuredImportAttempt(first, 'cafe', [{ ...rows[0] }], makeId)).toBe(first);
  expect(structuredImportAttempt(first, 'cafe', [{ ...rows[0], price: 95 }], makeId).id).toBe('two');
  expect(structuredImportAttempt(first, 'another', rows, makeId).id).toBe('three');
  expect(structuredImportAttempt(null, 'cafe', rows, makeId).id).toBe('four');
});

it.each([null, {}, { imported: -1, skipped: 2 }, { imported: '1', skipped: 0 }, { imported: 1, skipped: 1 }])
  ('rejects an absent or inconsistent receipt: %j', data => {
    expect(parseStructuredImportReceipt(data, 1)).toBeNull();
  });

it('recognizes a valid result when every selected dish was a duplicate', () => {
  expect(parseStructuredImportReceipt({ imported: 0, skipped: 2, categories: 0 }, 2)).toEqual({ imported: 0, skipped: 2 });
});
