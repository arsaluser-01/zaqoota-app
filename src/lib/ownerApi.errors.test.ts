import { beforeEach, expect, it, vi } from 'vitest';
import { reconcileDishPhotosRpc } from './ownerApi';
const db = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock(import('./supabase'), () => ({
  supabase: { rpc: db.rpc } as unknown as typeof import('./supabase').supabase,
  getPosterUrl: vi.fn(),
}));
const params = { restaurantId: 'restaurant-a', itemId: 'dish-a', newPosterPath: 'restaurant-a/dish-a/photo.jpg', galleryOrders: [] };
beforeEach(() => db.rpc.mockReset());
it('does not report a permission failure as a missing RPC', async () => {
  db.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Function public.reconcile_dish_photos access denied' } });
  expect(await reconcileDishPhotosRpc(params)).toMatchObject({ data: null, isRpcMissing: false, error: expect.stringContaining('access denied') });
});
it('rejects malformed RPC responses', async () => {
  db.rpc.mockResolvedValue({ data: 'invalid JSON', error: null });
  expect(await reconcileDishPhotosRpc(params)).toMatchObject({ data: null, error: expect.any(String), isRpcMissing: false });
});
it('accepts a valid successful response', async () => {
  const data = { success: true, new_poster_path: params.newPosterPath };
  db.rpc.mockResolvedValue({ data, error: null });
  expect(await reconcileDishPhotosRpc(params)).toMatchObject({ data, error: null });
});
