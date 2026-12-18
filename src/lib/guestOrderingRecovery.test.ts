import { expect, it, vi } from 'vitest';
import { fetchPublicOrdering } from './orderingApi';
import { supabase } from './supabase';

vi.mock('./supabase', () => ({ supabase: { rpc: vi.fn() } }));

it('distinguishes a temporary failure from deliberately disabled ordering', async () => {
  const rpc = vi.mocked(supabase!.rpc);
  rpc.mockReturnValueOnce(Promise.resolve({ data: null, error: { message: 'network unavailable' } }) as never);
  await expect(fetchPublicOrdering('qa', { throwOnError: true })).rejects.toThrow('Could not load order options.');
  rpc.mockReturnValueOnce(Promise.resolve({ data: { enabled: false }, error: null }) as never);
  await expect(fetchPublicOrdering('qa', { throwOnError: true })).resolves.toBeNull();
  rpc.mockReturnValueOnce(Promise.resolve({ data: { enabled: true, phone: '03001234567', modes: ['takeaway'] }, error: null }) as never);
  await expect(fetchPublicOrdering('qa', { throwOnError: true })).resolves.toEqual({ phone: '923001234567', modes: ['takeaway'] });
});
