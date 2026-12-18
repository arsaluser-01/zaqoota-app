import { afterEach, describe, expect, it, vi } from 'vitest';
import { readGuestLanguage, storeGuestLanguage } from './guestLanguagePreference';
import { getMenuCopy } from './menuCopy';
import { validateHandoffDetails } from './whatsappOrder';

afterEach(() => vi.unstubAllGlobals());
describe('guest language preferences and validation', () => {
  it('recovers a restaurant language on remount without affecting another restaurant', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('window', { localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    } });
    expect(readGuestLanguage('demo')).toBe('original');
    storeGuestLanguage('demo', 'ur');
    expect(readGuestLanguage('demo')).toBe('ur');
    expect(readGuestLanguage('another')).toBe('original');
    storeGuestLanguage('demo', 'original');
    expect(readGuestLanguage('demo')).toBe('original');
  });
  it('does not fail when local storage is disabled', () => {
    vi.stubGlobal('window', { get localStorage() { throw new Error('denied'); } });
    expect(() => storeGuestLanguage('demo', 'ur')).not.toThrow();
    expect(readGuestLanguage('demo')).toBe('original');
  });
  it('localizes every delivery validation message without changing validation', () => {
    const errors = validateHandoffDetails('delivery', { customerName: '', contact: '', address: '' });
    const messages = [errors.customerName, errors.contact, errors.address];
    expect(messages.every(Boolean)).toBe(true);
    for (const message of messages) {
      expect(getMenuCopy('original')(message!)).toBe(message);
      expect(getMenuCopy('ur')(message!)).toMatch(/[\u0600-\u06ff]/);
    }
  });
});
