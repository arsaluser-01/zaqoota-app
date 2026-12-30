import { describe, expect, it } from 'vitest';
import { errorMessage, ownerMessage, isDuplicateSlug, isMissingRpc } from './errors';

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
  it('turns database rules into words an owner can act on, and keeps every other message', () => {
    for (const raw of ['Assign a package before activating dishes', 'Package capacity reached; deactivate excess dishes or AR explicitly',
      'A verified current subscription is required to publish', 'Listing is on platform hold']) expect(ownerMessage(raw)).toContain('Daavaro');
    expect(ownerMessage('new row for relation "restaurants" violates check constraint "x_check"')).not.toMatch(/relation|constraint/);
    expect(ownerMessage('Permission denied')).toBe('Permission denied');
  });
});
