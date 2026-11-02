import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createOwnerPromotion, createPromotion } from './ownerApi';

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

  it('preserves an explicitly inactive promotion and its linked dish', async () => {
    const insert = mockInsert({ data: savedPromotion, error: null });

    expect(await createPromotion('restaurant-a', {
      title: ' Lunch special ',
      subtitle: ' Lunch only ',
      image_path: 'restaurant-a/lunch.jpg',
      is_active: false,
      menu_item_id: 'dish-a',
    }, 2)).toEqual({ data: savedPromotion, error: null });
    expect(database.from).toHaveBeenCalledWith('promotions');
    expect(insert).toHaveBeenCalledWith({
      restaurant_id: 'restaurant-a',
      title: 'Lunch special',
      subtitle: 'Lunch only',
      image_path: 'restaurant-a/lunch.jpg',
      is_active: false,
      menu_item_id: 'dish-a',
      sort_order: 2,
    });
  });

  it('preserves explicit active state and numeric dish IDs including zero', async () => {
    const insert = mockInsert({ data: savedPromotion, error: null });

    await createPromotion('restaurant-a', { title: 'Lunch special', is_active: true, menu_item_id: 0 });

    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ is_active: true, menu_item_id: 0 }));
  });

  it('preserves an explicit null dish link', async () => {
    const insert = mockInsert({ data: savedPromotion, error: null });

    await createPromotion('restaurant-a', { title: 'Lunch special', menu_item_id: null });

    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ is_active: true, menu_item_id: null }));
  });

  it('keeps existing positional dashboard calls active by default', async () => {
    const insert = mockInsert({ data: savedPromotion, error: null });

    await createOwnerPromotion('restaurant-a', ' Lunch special ', '   ', null, 3);

    expect(insert).toHaveBeenCalledWith({
      restaurant_id: 'restaurant-a', title: 'Lunch special', subtitle: null,
      image_path: null, is_active: true, sort_order: 3,
    });
  });

  it('uses the same defaults for the compatibility helper without optional fields', async () => {
    const insert = mockInsert({ data: savedPromotion, error: null });

    await createPromotion('restaurant-a', { title: 'Lunch special' });

    expect(insert).toHaveBeenCalledWith({
      restaurant_id: 'restaurant-a', title: 'Lunch special', subtitle: null,
      image_path: null, is_active: true, sort_order: 0,
    });
  });

  it('returns database failures without reporting successful creation', async () => {
    mockInsert({ data: null, error: { message: 'Dish does not belong to restaurant' } });

    expect(await createPromotion('restaurant-a', { title: 'Lunch special', menu_item_id: 'other-dish' }))
      .toEqual({ data: null, error: 'Dish does not belong to restaurant' });
  });

  it('returns rejected requests as errors', async () => {
    mockInsert(new Error('Network unavailable'));

    expect(await createPromotion('restaurant-a', { title: 'Lunch special' }))
      .toEqual({ data: null, error: 'Network unavailable' });
  });

  it('does not send requests without a configured client', async () => {
    database.configured = false;

    expect(await createPromotion('restaurant-a', { title: 'Lunch special' }))
      .toEqual({ data: null, error: 'Supabase client not configured.' });
    expect(database.from).not.toHaveBeenCalled();
  });
});
