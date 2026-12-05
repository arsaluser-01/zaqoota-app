import { describe, expect, it, vi } from 'vitest';
import { shouldLoadMenuRecommendations } from './recommendationApi';

vi.mock('./supabase', () => ({ supabase: null }));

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
