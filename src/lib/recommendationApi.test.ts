import { describe, expect, it, vi } from 'vitest';
import { fetchMenuRecommendations, shouldLoadMenuRecommendations } from './recommendationApi';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('./supabase', () => ({ supabase: { rpc } }));

describe('optional guest recommendations', () => {
  it('does not request recommendations during a plain QR menu visit', () => {
    expect(shouldLoadMenuRecommendations({ type: 'menu', code: 'qr-one' }, 'qr-one', false)).toBe(false);
  });
  it('loads on a dish dialog or open cart after the matching menu', () => {
    expect(shouldLoadMenuRecommendations({ type: 'dish', code: 'qr-one' }, 'qr-one', false)).toBe(true);
    expect(shouldLoadMenuRecommendations({ type: 'menu', code: 'qr-one' }, 'qr-one', true)).toBe(true);
  });
  it('does not query before a deep-linked dish menu has resolved', () => {
    expect(shouldLoadMenuRecommendations({ type: 'dish', code: 'new-menu' }, 'previous-menu', true, 'previous-menu')).toBe(false);
  });
  it('reuses the current result, but does not reuse another menu’s result', () => {
    expect(shouldLoadMenuRecommendations({ type: 'dish', code: 'qr-one' }, 'qr-one', true, 'qr-one')).toBe(false);
    expect(shouldLoadMenuRecommendations({ type: 'dish', code: 'qr-two' }, 'qr-two', false, 'qr-one')).toBe(true);
  });
  it('skips the local demo and non-guest routes', () => {
    expect(shouldLoadMenuRecommendations({ type: 'dish', code: 'DEMO' }, 'DEMO', true)).toBe(false);
    expect(shouldLoadMenuRecommendations({ type: 'owner', code: 'qr-one' }, 'qr-one', true)).toBe(false);
  });
});

describe('menu recommendation results', () => {
  it('leaves a transient failure unresolved and reads the plan on a later request', async () => {
    const plan = { links: [], featured: [], allowed: null };
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'Temporary failure' } });
    rpc.mockResolvedValueOnce({ data: plan, error: null });
    expect(await fetchMenuRecommendations('qr-one')).toBeUndefined();
    expect(await fetchMenuRecommendations('qr-one')).toEqual(plan);
    expect(rpc).toHaveBeenLastCalledWith('get_menu_recommendations', { p_code: 'qr-one' });
  });

  it('treats a confirmed absent plan as resolved', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null });
    expect(await fetchMenuRecommendations('qr-one')).toBeNull();
  });

  it('does not cache a malformed response or connection exception as an absent plan', async () => {
    rpc.mockResolvedValueOnce({ data: { featured: [] }, error: null });
    rpc.mockRejectedValueOnce(new Error('Connection dropped'));
    expect(await fetchMenuRecommendations('qr-one')).toBeUndefined();
    expect(await fetchMenuRecommendations('qr-one')).toBeUndefined();
  });
});

describe('recommendation plan boundaries', () => {
  it.each([
    { links: [null], featured: [] },
    { links: [{ from: { kind: 'dish', id: 'burger' }, to: null }], featured: [] },
    { links: [], featured: [{ kind: 'unknown', id: 'water' }] },
    { links: [], featured: [{ kind: 'dish', id: '' }] },
    { links: [], featured: [], allowed: 42 },
    { links: [], featured: [], allowed: ['water', null] },
  ])('leaves incomplete plan data unresolved', async data => {
    rpc.mockResolvedValueOnce({ data, error: null });
    expect(await fetchMenuRecommendations('qr-one')).toBeUndefined();
  });

  it('keeps valid exact dish, category and allowlist identifiers', async () => {
    const plan = {
      links: [{ from: { kind: 'category', id: 'sides' }, to: { kind: 'dish', id: 'water' } }],
      featured: [{ kind: 'category', id: 'desserts' }],
      allowed: ['water', 'cake'],
    };
    rpc.mockResolvedValueOnce({ data: plan, error: null });
    expect(await fetchMenuRecommendations('qr-one')).toEqual(plan);
  });
});
