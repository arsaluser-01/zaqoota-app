import { expect, it, vi } from 'vitest';
import { parseStructuredImportReceipt, structuredImportAttempt, structuredImportRejection } from './structuredImportCommit';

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

it('does not turn an uncertain import replay into permission for a new save', () => {
  expect(structuredImportRejection({code:'42501'}, false)).toBe('access');
  expect(structuredImportRejection({code:'22023',message:'Invalid approved dish or options'}, false)).toBe('review');
  expect(structuredImportRejection({code:'22023',message:'Import request already used'}, false)).toBeNull();
  expect(structuredImportRejection({code:'23514'}, false)).toBe('review');
  expect(structuredImportRejection({code:'42501'}, true)).toBeNull();
  expect(structuredImportRejection({code:'22023'}, true)).toBeNull();
  expect(structuredImportRejection({code:'PGRST502'}, false)).toBeNull();
  expect(structuredImportRejection(new Error('No valid import receipt'), false)).toBeNull();
});
