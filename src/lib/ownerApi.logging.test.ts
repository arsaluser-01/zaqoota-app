import { afterEach, expect, it, vi } from 'vitest';
import { uploadDishModelFile } from './ownerApi';
const mocks = vi.hoisted(() => ({ log: vi.fn(), upload: vi.fn().mockResolvedValue({ data: {}, error: null }) }));
vi.mock(import('./owner/uploadLogging'), () => ({ logOwnerUpload: mocks.log }));
vi.mock(import('./supabase'), () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: 'private-id', email: 'private@example.com' } }, error: null }) },
    from: () => {
      const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: { role: 'owner' } }) };
      return query;
    },
    storage: { from: () => ({ upload: mocks.upload }) },
  } as unknown as typeof import('./supabase').supabase,
  getPosterUrl: vi.fn(),
}));
afterEach(() => vi.restoreAllMocks());
it('routes upload events through the safe logger without raw console payloads', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const result = await uploadDishModelFile('restaurant-a', 'dish-a', new File(['model'], 'private-filename.glb'), 'glb');
  expect(result.error).toBeNull();
  expect(mocks.log).toHaveBeenCalledWith('succeeded', { step: 1, bucket: 'models' });
  expect(log).not.toHaveBeenCalled();
  expect(JSON.stringify(mocks.log.mock.calls)).not.toMatch(/private/);
});
