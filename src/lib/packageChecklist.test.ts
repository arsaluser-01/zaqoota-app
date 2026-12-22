import { describe, expect, it } from 'vitest';
import { checklistMatches, isPackageChecklist, packageFeatureOptions } from './packageChecklist';

describe('versioned package checklist', () => {
  it('allows explicit empty and full selections', () => {
    expect(isPackageChecklist([])).toBe(true);
    expect(isPackageChecklist(packageFeatureOptions.map(([key]) => key))).toBe(true);
  });
  it('distinguishes legacy, unknown and duplicate entries from a saved checklist', () => {
    for (const value of [null, {}, [true], ['future'], ['analytics', 'analytics']]) {
      expect(isPackageChecklist(value)).toBe(false);
    }
  });
  it('keeps Offers and Promotions independent and preserves historical selections', () => {
    expect(checklistMatches(['offers'], ['offers'])).toBe(true);
    expect(checklistMatches(['promotions'], ['promotions'])).toBe(true);
    expect(checklistMatches(['offers'], ['promotions'])).toBe(false);
    expect(checklistMatches(['promotions', 'offers'], ['offers', 'promotions'])).toBe(true);
    expect(checklistMatches(['ordering', 'analytics'], ['ordering', 'analytics'])).toBe(true);
    expect(checklistMatches(['ordering'], ['ordering', 'offers'])).toBe(false);
  });
  it('accepts a canonicalized saved receipt only for the same checklist', () => {
    expect(checklistMatches(['analytics', 'loyalty'], ['loyalty', 'analytics'])).toBe(true);
    expect(checklistMatches(['analytics'], ['loyalty'])).toBe(false);
    expect(checklistMatches([], [])).toBe(true);
    expect(checklistMatches(null, [])).toBe(false);
  });
});
