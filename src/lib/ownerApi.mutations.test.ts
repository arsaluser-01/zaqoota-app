import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toggleDishAvailability, toggleDishArchived, togglePromotionActive, updateDishPosterPath } from './ownerApi';

const db = vi.hoisted(() => ({ from: vi.fn(), single: vi.fn(), filters: [] as unknown[][] }));
vi.mock(import('./supabase'), () => ({
  supabase: { from: db.from } as unknown as typeof import('./supabase').supabase,
  getPosterUrl: vi.fn(),
}));

const mutations = [
  ['availability', () => toggleDishAvailability('dish-a', false, 'restaurant-a')],
  ['archive', () => toggleDishArchived('dish-a', true, 'restaurant-a')],
  ['promotion', () => togglePromotionActive('promo-a', 'restaurant-a', false)],
  ['poster', () => updateDishPosterPath('dish-a', 'restaurant-a', null)],
] as const;

describe('owner mutation results', () => {
  beforeEach(() => {
    db.filters.length = 0;
    db.single.mockReset();
    const query = {
      update: () => query,
      eq: (...args: unknown[]) => { db.filters.push(args); return query; },
      select: () => query,
      maybeSingle: db.single,
    };
    db.from.mockReturnValue(query);
  });

  it.each(mutations)('%s rejects a zero-row update', async (_name, mutate) => {
    db.single.mockResolvedValue({ data: null, error: null });
    expect((await mutate()).error).toMatch(/not found or update not permitted/);
    expect(db.filters).toContainEqual(['restaurant_id', 'restaurant-a']);
  });

  it.each(mutations)('%s succeeds only for a returned row', async (_name, mutate) => {
    db.single.mockResolvedValue({ data: { id: 'record-a' }, error: null });
    expect(await mutate()).toEqual({ error: null });
  });

  it.each(mutations)('%s preserves a database failure', async (_name, mutate) => {
    db.single.mockResolvedValue({ data: null, error: { message: 'Permission denied' } });
    expect(await mutate()).toEqual({ error: 'Permission denied' });
  });
});
