import { describe, expect, it, vi } from 'vitest';
import { modelUrlsAreFresh, requestModelUrls } from './modelDelivery';
vi.mock('./trafficSession', () => ({ getTrafficSession: vi.fn().mockResolvedValue('10000000-0000-4000-8000-000000000001'), invalidateTrafficSession: vi.fn() }));
const base = 'https://project.supabase.co';
const url = `${base}/storage/v1/object/sign/models/restaurant/dish/file.glb?token=test`;
describe('temporary model delivery client', () => {
  it('passes cancellation to authorization so closing or replacing a dish can abort work', async () => {
    const signal = new AbortController().signal;
    const invoke = vi.fn().mockResolvedValue({ data: { glb_url: url, usdz_url: null, expires_at: Date.now() + 900000 } });
    await requestModelUrls({ functions: { invoke } }, base, 'code', 'dish', signal);
    expect(invoke.mock.calls[0][1].signal).toBe(signal);
  });
  it('uses backend authorization and preserves signed URLs for external AR launchers', async () => {
    const invoke = vi.fn().mockResolvedValue({ data: { glb_url: url, usdz_url: url.replace('.glb', '.usdz'), expires_at: Date.now() + 900000 } });
    const result = await requestModelUrls({ functions: { invoke } }, base, 'code', 42);
    expect(invoke).toHaveBeenCalledWith('public-model-urls', { body: { p_code: 'code', item_id: '42', session_token: '10000000-0000-4000-8000-000000000001' } });
    expect(result.glbUrl).toBe(url); expect(result.usdzUrl).toContain('.usdz?token=test');
  });
  it('fails closed on expired, public or foreign URLs without a public fallback', async () => {
    for (const data of [
      { glb_url: url.replace('/sign/', '/public/'), expires_at: Date.now() + 900000 },
      { glb_url: url.replace('project.supabase.co', 'attacker.test'), expires_at: Date.now() + 900000 },
      { glb_url: url, expires_at: Date.now() - 1 },
    ]) await expect(requestModelUrls({ functions: { invoke: vi.fn().mockResolvedValue({ data: { usdz_url: null, ...data } }) } }, base, 'code', 'id')).rejects.toThrow();
  });
  it('renews with at least a minute left for Scene Viewer and Quick Look to fetch', () => {
    const data = { glbUrl: url, usdzUrl: null, expiresAt: 900000 };
    expect(modelUrlsAreFresh(data, 839999)).toBe(true);
    expect(modelUrlsAreFresh(data, 840000)).toBe(false);
    expect(modelUrlsAreFresh(null)).toBe(false);
  });
  it('surfaces authorization/network failure without returning old paths', async () => {
    await expect(requestModelUrls({ functions: { invoke: vi.fn().mockResolvedValue({ error: { message: 'denied' } }) } }, base, 'code', 'id')).rejects.toThrow();
  });
});
