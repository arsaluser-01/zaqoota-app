import { describe, expect, it } from 'vitest';
import { errorMessage, isDuplicateSlug, isMissingRpc } from './errors';

describe('owner error handling', () => {
  it('keeps meaningful messages and falls back for malformed errors', () => {
    expect(errorMessage(new Error('Permission denied'), 'fallback')).toBe('Permission denied');
    for (const error of [null, {}, { message: 123 }, { message: '  ' }]) expect(errorMessage(error, 'fallback')).toBe('fallback');
  });
  it('recognizes the missing RPC code without mistaking internal failures for missing deployments', () => {
    expect(isMissingRpc({ code: 'PGRST202' })).toBe(true);
    expect(isMissingRpc({ code: '42501', message: 'Permission denied for reconcile_dish_photos' })).toBe(false);
    expect(isMissingRpc({ code: '42883', message: 'An internal function does not exist' })).toBe(false);
  });
  it('does not mislabel unrelated unique constraints as duplicate slugs', () => {
    expect(isDuplicateSlug({ code: '23505', message: 'duplicate key violates restaurants_public_code_key' })).toBe(false);
    expect(isDuplicateSlug({ code: '23505', message: 'duplicate key violates restaurants_slug_key' })).toBe(true);
    expect(isDuplicateSlug({ message: 'This slug already exists' })).toBe(true);
  });
});
