import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updatePromotionsOrder } from './ownerApi';

const database = vi.hoisted(() => ({ configured: true, from: vi.fn() }));

vi.mock(import('./supabase'), () => ({
  get supabase() {
    return (database.configured ? { from: database.from } : null) as
      typeof import('./supabase').supabase;
  },
  getPosterUrl: vi.fn(),
}));

type UpdateResponse = { error: { message: string } | null };
type Write = {
  table: string;
  values: { sort_order: number };
  filters: Record<string, string | number>;
};

function mockUpdates(...responses: (UpdateResponse | Error)[]) {
  const writes: Write[] = [];
  database.from.mockImplementation((table: string) => ({
    update: (values: Write['values']) => ({
      eq: (idColumn: string, id: string | number) => ({
        eq: async (tenantColumn: string, tenant: string) => {
          writes.push({ table, values, filters: { [idColumn]: id, [tenantColumn]: tenant } });
          const response = responses.shift() ?? { error: null };
          if (response instanceof Error) throw response;
          return response;
        },
      }),
    }),
  }));
  return writes;
}

const restaurantId = 'restaurant-a';
const order = [
  { id: 'promo-c', sort_order: 1 },
  { id: 'promo-a', sort_order: 2 },
  { id: 'promo-b', sort_order: 3 },
];

describe('updatePromotionsOrder', () => {
  beforeEach(() => {
    database.configured = true;
    database.from.mockReset();
  });

  it('returns the database error and stops when the first update fails', async () => {
    const writes = mockUpdates({ error: { message: 'Permission denied' } });

    expect(await updatePromotionsOrder(restaurantId, order)).toEqual({ error: 'Permission denied' });
    expect(writes).toHaveLength(1);
  });

  it('does not hide a later failure or continue updating remaining promotions', async () => {
    const writes = mockUpdates({ error: null }, { error: { message: 'Constraint violation' } });

    expect(await updatePromotionsOrder(restaurantId, order)).toEqual({ error: 'Constraint violation' });
    expect(writes).toHaveLength(2);
  });

  it('reports success when all updates succeed and keeps writes tenant-scoped', async () => {
    const writes = mockUpdates();

    expect(await updatePromotionsOrder(restaurantId, order)).toEqual({ error: null });
    expect(writes).toEqual(order.map((item) => ({
      table: 'promotions',
      values: { sort_order: item.sort_order },
      filters: { id: item.id, restaurant_id: restaurantId },
    })));
  });

  it('returns a transport exception and stops issuing updates', async () => {
    const writes = mockUpdates(new Error('Connection interrupted'));

    expect(await updatePromotionsOrder(restaurantId, order)).toEqual({ error: 'Connection interrupted' });
    expect(writes).toHaveLength(1);
  });

  it('does not send database requests for an empty order', async () => {
    expect(await updatePromotionsOrder(restaurantId, [])).toEqual({ error: null });
    expect(database.from).not.toHaveBeenCalled();
  });

  it('returns a configuration error if the client is unavailable', async () => {
    database.configured = false;

    expect(await updatePromotionsOrder(restaurantId, order)).toEqual({
      error: 'Supabase client not configured.',
    });
    expect(database.from).not.toHaveBeenCalled();
  });
});
