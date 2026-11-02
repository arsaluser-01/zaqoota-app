import { expect, it, vi } from 'vitest';
import { reuseSuccessfulUpload } from './uploadRecovery';
it('reuses completed uploads and coalesces concurrent requests', async () => {
  const file = new File(['photo'], 'photo.jpg');
  const upload = vi.fn(async () => ({ path: 'restaurant/dish/a.jpg', error: null }));
  const results = await Promise.all([reuseSuccessfulUpload(file, 'posters/a/b', upload), reuseSuccessfulUpload(file, 'posters/a/b', upload)]);
  expect(results[0]).toEqual(results[1]);
  await reuseSuccessfulUpload(file, 'posters/a/b', upload);
  expect(upload).toHaveBeenCalledTimes(1);
});
it('keeps buckets, dishes, and different files isolated', async () => {
  const file = new File(['photo'], 'photo.jpg');
  const upload = vi.fn(async () => ({ path: 'object.jpg', error: null }));
  for (const scope of ['posters/a/b', 'item-photos/a/b', 'posters/a/c']) await reuseSuccessfulUpload(file, scope, upload);
  await reuseSuccessfulUpload(new File(['other'], 'photo.jpg'), 'posters/a/b', upload);
  expect(upload).toHaveBeenCalledTimes(4);
});
it('retries failed uploads rather than caching failures', async () => {
  const file = new File(['photo'], 'photo.jpg');
  const upload = vi.fn().mockResolvedValueOnce({ error: 'Offline' }).mockResolvedValue({ path: 'object.jpg', error: null });
  expect((await reuseSuccessfulUpload(file, 'posters/a/b', upload)).error).toBe('Offline');
  expect((await reuseSuccessfulUpload(file, 'posters/a/b', upload)).error).toBeNull();
  expect(upload).toHaveBeenCalledTimes(2);
});
