import { describe, expect, it, vi } from 'vitest';
import { parseRewardDishChoices } from './OwnerRewardDishes';

describe('owner reward dish catalog', () => {
  const available = { id: 'available', name: 'Rice', selected: false, available: true };
  const unavailable = { id: 'unavailable', name: 'Archived dish', selected: true, available: false };

  it('retains unavailable selections so they can be removed', () => {
    expect(parseRewardDishChoices({ options: [available, unavailable] })).toEqual([available, unavailable]);
  });

  it('allows a confirmed catalog with no options', () => {
    expect(parseRewardDishChoices({ options: [] })).toEqual([]);
  });

  it('rejects duplicate identifiers and non-Boolean availability or selection', () => {
    expect(() => parseRewardDishChoices({ options: [available, available] })).toThrow();
    expect(() => parseRewardDishChoices({ options: [{ ...available, available: 0 }] })).toThrow();
    expect(() => parseRewardDishChoices({ options: [{ ...available, selected: null }] })).toThrow();
  });

  it('does not interpret malformed data as a cleared catalog', () => {
    expect(() => parseRewardDishChoices(null)).toThrow();
    expect(() => parseRewardDishChoices({})).toThrow();
  });
});

vi.mock('../../lib/supabase', () => ({ supabase: null }));
