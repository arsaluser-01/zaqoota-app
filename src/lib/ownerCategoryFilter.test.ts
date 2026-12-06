import { describe, expect, it } from 'vitest';
import { resolveOwnerCategoryFilter } from './ownerCategoryFilter';

describe('owner category filter', () => {
  const active = { restaurantId: 'first', categoryId: 'coffee' };
  it('uses All when nothing is selected', () => {
    expect(resolveOwnerCategoryFilter(null, 'first', [{ id: 'coffee' }])).toBe('all');
  });
  it('keeps a valid selection and accepts numeric category IDs', () => {
    expect(resolveOwnerCategoryFilter(active, 'first', [{ id: 'coffee' }])).toBe('coffee');
    expect(resolveOwnerCategoryFilter({ restaurantId: 'first', categoryId: '42' }, 'first', [{ id: 42 }])).toBe('42');
  });
  it('shows remaining categories after the selected one is removed', () => {
    expect(resolveOwnerCategoryFilter(active, 'first', [{ id: 'tea' }])).toBe('all');
  });
  it('does not apply the previous restaurant selection to the next one', () => {
    expect(resolveOwnerCategoryFilter(active, 'second', [{ id: 'coffee' }])).toBe('all');
  });
});
