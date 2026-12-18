import { describe, expect, it, vi } from 'vitest';
import { matchesOwnerDishSearch, matchesOwnerDishStatus } from './OwnerCategoryPlacements';

vi.mock('../../lib/supabase', () => ({ supabase: null }));

describe('owner dish search across categories', () => {
  const dish = { name: 'Pilaf', name_ur: 'پلاؤ', description: 'Rice with herbs', ingredients: ['Saffron'], is_archived: false };
  it.each(['pilaf', 'پلاؤ', ' Rice WITH ', 'saffron'])('matches all visible fields for %s', query => {
    expect(matchesOwnerDishSearch(dish, query)).toBe(true);
  });
  it('keeps status and search rules independent in every category', () => {
    expect(matchesOwnerDishStatus(dish, 'archived')).toBe(false);
    expect(matchesOwnerDishSearch(dish, 'pasta')).toBe(false);
    expect(matchesOwnerDishSearch({ ...dish, ingredients: 'Cumin, rice' }, 'CUMIN')).toBe(true);
  });
});
