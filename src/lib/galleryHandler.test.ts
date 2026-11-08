import { describe, expect, it, vi } from 'vitest';
import { createGalleryHandler } from '../../supabase/functions/public-gallery-urls/handler';

const restaurantId = '10000000-0000-4000-8000-000000000001';
const itemId = '20000000-0000-4000-8000-000000000002';
function setup(overrides: { published?: boolean; available?: boolean; archived?: boolean; foreign?: boolean; path?: string } = {}) {
  const rows = {
    restaurants: [{ id: restaurantId, public_code: 'pilot', is_published: overrides.published ?? true }],
    menu_items: [{ id: itemId, restaurant_id: overrides.foreign ? 'other' : restaurantId,
      is_available: overrides.available ?? true, is_archived: overrides.archived ?? false }],
    item_photos: [{ id: 'photo', item_id: itemId, restaurant_id: restaurantId,
      storage_path: overrides.path ?? `${restaurantId}/${itemId}/photo.jpg`, sort_order: 1 }],
  };
  const sign = vi.fn().mockResolvedValue({ data: [{ signedUrl: 'https://example.test/temporary' }], error: null });
  const db = {
    rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
    storage: { from: vi.fn().mockReturnValue({ createSignedUrls: sign }) },
    from: (table: string) => {
      let filtered = rows[table as keyof typeof rows] as any[];
      const query = {
        select: () => query,
        eq: (column: string, value: unknown) => { filtered = filtered.filter(row => row[column] === value); return query; },
        order: () => query,
        maybeSingle: async () => ({ data: filtered[0] ?? null, error: null }),
        limit: async (count: number) => ({ data: filtered.slice(0, count), error: null }),
      };
      return query;
    },
  };
  const call = () => createGalleryHandler(db)(new Request('https://example.test/gallery', {
    method: 'POST', body: JSON.stringify({ p_code: 'pilot', item_id: itemId }),
  }));
  return { call, sign };
}
describe('public gallery authorization', () => {
  for (const [name, fixture] of [
    ['archived dish', { archived: true }], ['unavailable dish', { available: false }],
    ['draft menu', { published: false }], ['foreign dish', { foreign: true }],
  ] as const) {
    it(`never signs photos for a ${name}`, async () => {
      const { call, sign } = setup(fixture);
      expect((await call()).status).toBe(404);
      expect(sign).not.toHaveBeenCalled();
    });
  }
  it('signs only visible, tenant-scoped photos for fifteen minutes', async () => {
    const { call, sign } = setup();
    const response = await call();
    expect(response.status).toBe(200);
    expect((await response.json()).photos).toHaveLength(1);
    expect(sign).toHaveBeenCalledWith([`${restaurantId}/${itemId}/photo.jpg`], 900);
  });
  it('rejects a gallery path outside the authorized dish', async () => {
    const { call, sign } = setup({ path: 'another-restaurant/file.jpg' });
    expect((await call()).status).toBe(500);
    expect(sign).not.toHaveBeenCalled();
  });
});
