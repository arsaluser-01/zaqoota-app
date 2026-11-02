import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { uploadGalleryPhoto, uploadDishPhoto, uploadAndPublishDishModel } from './ownerApi';
const db = vi.hoisted(() => ({ upload: vi.fn(), insert: vi.fn(), existing: vi.fn(), rpc: vi.fn(), published: false, glbPath: '' }));
vi.mock(import('./supabase'), () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: 'user-a' } }, error: null }) },
    storage: { from: () => ({ upload: db.upload, createSignedUrl: async () => ({ data: { signedUrl: 'preview' }, error: null }) }) },
    from: (table: string) => {
      const query = {
        select: () => query, eq: () => query, order: () => query, limit: () => query,
        insert: (value: unknown) => { db.insert(value); return query; },
        single: async () => table === 'menu_items'
          ? { data: { active_model_id: db.published ? 'model-a' : null }, error: null }
          : db.insert.mock.results.at(-1)?.value,
        maybeSingle: async () => table === 'restaurant_members' ? { data: { role: 'owner' }, error: null }
          : table === 'models' ? { data: { id: 'model-a', glb_path: db.glbPath, usdz_path: null }, error: null }
          : db.existing(),
      };
      return query;
    },
    rpc: db.rpc,
  } as unknown as typeof import('./supabase').supabase,
  getPosterUrl: vi.fn(),
}));
beforeEach(() => {
  db.upload.mockReset().mockImplementation(async (path: string) => { db.glbPath = path; return { data: {}, error: null }; });
  db.insert.mockReset(); db.existing.mockReset().mockResolvedValue({ data: null, error: null });
  db.rpc.mockReset(); db.published = false;
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

it('retries gallery linking without uploading the binary again', async () => {
  const file = new File(['photo'], 'food.jpg', { type: 'image/jpeg' });
  db.insert.mockResolvedValueOnce({ data: null, error: { message: 'Insert unavailable' } })
    .mockResolvedValue({ data: { id: 'photo-a', storage_path: 'a/b/c.jpg' }, error: null });
  expect((await uploadGalleryPhoto('restaurant-a', 'dish-a', file)).error).toContain('Insert unavailable');
  expect((await uploadGalleryPhoto('restaurant-a', 'dish-a', file)).error).toBeNull();
  expect(db.upload).toHaveBeenCalledTimes(1);
  expect(db.insert).toHaveBeenCalledTimes(2);
});
it('recognizes a gallery insert whose response was lost', async () => {
  const file = new File(['photo'], 'food.jpg', { type: 'image/jpeg' });
  db.insert.mockResolvedValue({ data: null, error: { message: 'Response lost' } });
  await uploadGalleryPhoto('restaurant-a', 'dish-a', file);
  db.existing.mockResolvedValue({ data: { id: 'photo-a', storage_path: 'a/b/c.jpg' }, error: null });
  expect((await uploadGalleryPhoto('restaurant-a', 'dish-a', file)).data?.id).toBe('photo-a');
  expect(db.upload).toHaveBeenCalledTimes(1); expect(db.insert).toHaveBeenCalledTimes(1);
});
it('reuses cover uploads without sharing them with another dish', async () => {
  const file = new File(['photo'], 'food.jpg', { type: 'image/jpeg' });
  const a = await uploadDishPhoto('restaurant-a', 'dish-a', file);
  expect(await uploadDishPhoto('restaurant-a', 'dish-a', file)).toEqual(a);
  await uploadDishPhoto('restaurant-a', 'dish-b', file);
  expect(db.upload).toHaveBeenCalledTimes(2);
});
it('verifies a model publication after a lost response without uploading or publishing twice', async () => {
  const file = new File(['model'], 'dish.glb');
  db.rpc.mockImplementation(async () => { db.published = true; return { data: null, error: { message: 'Response lost', code: 'NETWORK_ERROR' } }; });
  const params = { restaurantId: 'restaurant-a', itemId: 'dish-a', glbFile: file };
  expect((await uploadAndPublishDishModel(params)).success).toBe(false);
  expect((await uploadAndPublishDishModel(params)).success).toBe(true);
  expect(db.upload).toHaveBeenCalledTimes(1); expect(db.rpc).toHaveBeenCalledTimes(1);
});
it('does not repeat an uncertain publication when the backend cannot confirm it', async () => {
  db.rpc.mockResolvedValue({ data: null, error: { message: 'Response lost', code: 'NETWORK_ERROR' } });
  const params = { restaurantId: 'restaurant-a', itemId: 'dish-a', glbFile: new File(['model'], 'dish.glb') };
  await uploadAndPublishDishModel(params);
  const retry = await uploadAndPublishDishModel(params);
  expect(retry.success).toBe(false);
  expect(retry.error).toContain('could not be confirmed');
  expect(db.rpc).toHaveBeenCalledTimes(1);
});
