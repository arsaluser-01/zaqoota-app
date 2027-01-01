import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createOwnerPromotion } from './ownerApi';

const database = vi.hoisted(() => ({ configured: true, from: vi.fn() }));

vi.mock(import('./supabase'), () => ({
  get supabase() {
    return (database.configured ? { from: database.from } : null) as
      typeof import('./supabase').supabase;
  },
  getPosterUrl: vi.fn(),
}));

function mockInsert(result: { data: unknown; error: { message: string } | null } | Error) {
  const insert = vi.fn(() => ({
    select: () => ({
      single: async () => {
        if (result instanceof Error) throw result;
        return result;
      },
    }),
  }));
  database.from.mockReturnValue({ insert });
  return insert;
}

const savedPromotion = {
  id: 'promotion-a',
  restaurant_id: 'restaurant-a',
  title: 'Lunch special',
  subtitle: null,
  image_path: null,
  is_active: false,
  sort_order: 2,
  menu_item_id: 'dish-a',
};

describe('promotion creation', () => {
  beforeEach(() => {
    database.configured = true;
    database.from.mockReset();
  });

  it('creates an active promotion with trimmed text', async () => {
    const insert = mockInsert({ data: savedPromotion, error: null });

    await createOwnerPromotion('restaurant-a', ' Lunch special ', '   ', null, 3);

    expect(insert).toHaveBeenCalledWith({
      restaurant_id: 'restaurant-a', title: 'Lunch special', subtitle: null,
      image_path: null, is_active: true, sort_order: 3,
    });
  });

  it('returns database failures without reporting successful creation', async () => {
    mockInsert({ data: null, error: { message: 'Permission denied' } });

    expect(await createOwnerPromotion('restaurant-a', 'Lunch special'))
      .toEqual({ data: null, error: 'Permission denied' });
  });

  it('returns rejected requests as errors', async () => {
    mockInsert(new Error('Network unavailable'));

    expect(await createOwnerPromotion('restaurant-a', 'Lunch special'))
      .toEqual({ data: null, error: 'Network unavailable' });
  });

  it('does not send requests without a configured client', async () => {
    database.configured = false;

    expect(await createOwnerPromotion('restaurant-a', 'Lunch special'))
      .toEqual({ data: null, error: 'Supabase client not configured.' });
    expect(database.from).not.toHaveBeenCalled();
  });
});
