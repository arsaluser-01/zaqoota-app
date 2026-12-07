import { describe, expect, it } from 'vitest';
import { loyaltyDraftChanges, prepareLoyaltyDraft } from './ownerLoyaltyReview';
const program = { enabled: true, name: 'Rewards', reward: 'Dessert', terms: '', target: 5, minimum_minor: 0 };

describe('owner loyalty program review', () => {
  it('normalizes unchanged inputs so no save is necessary merely for leading spaces or empty minimum', () => {
    const draft = prepareLoyaltyDraft({ ...program, name: ' Rewards ', reward: ' Dessert ' }, '');
    expect(draft).toEqual(program);
    expect(loyaltyDraftChanges(program, draft!)).toEqual([]);
  });
  it('preserves cents and identifies only actual policy changes', () => {
    const draft = prepareLoyaltyDraft({ ...program, enabled: false, target: 7 }, '19.99');
    expect(draft?.minimum_minor).toBe(1999);
    expect(loyaltyDraftChanges(program, draft!)).toEqual(['enabled', 'target', 'minimum_minor']);
  });
  it.each(['19.999', '-1', 'NaN', '1000000.01', '1e3'])('does not approximate an invalid minimum %s', amount => {
    expect(prepareLoyaltyDraft(program, amount)).toBeNull();
  });
  it.each([0, 1.5, 51, NaN])('does not preview a nonqualifying target %s', target => {
    expect(prepareLoyaltyDraft({ ...program, target }, '')).toBeNull();
  });
  it('requires descriptive fields while accepting the exact supported ceilings', () => {
    expect(prepareLoyaltyDraft({ ...program, name: ' ' }, '')).toBeNull();
    expect(prepareLoyaltyDraft({ ...program, reward: 'x'.repeat(201) }, '')).toBeNull();
    expect(prepareLoyaltyDraft({ ...program, terms: 'x'.repeat(1001) }, '')).toBeNull();
    expect(prepareLoyaltyDraft({ ...program, target: 50 }, '1000000.00')?.minimum_minor).toBe(100000000);
  });
});
