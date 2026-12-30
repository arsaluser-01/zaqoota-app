import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
/** A fresh module is a new tab: no memory, same phone storage. */
const newTab = async () => { vi.resetModules(); return import('./tableOrderAccess'); };
const phoneStorage = () => {
  const saved = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => { saved.set(key, value); } });
  return saved;
};

it('stays the same phone in a new tab, renews while used, and starts again after 12 unused hours', async () => {
  phoneStorage();
  vi.useFakeTimers({ now: 0 });
  const token = (await newTab()).orderAccessToken('code', '1');
  vi.setSystemTime(11 * 3_600_000);
  const second = await newTab();
  expect(second.getExistingTableOrderAccessToken('code', '1')).toBe(token);
  expect(second.orderAccessToken('code', '1')).toBe(token);
  expect(second.orderAccessToken('code', '2')).not.toBe(token);
  vi.setSystemTime(22 * 3_600_000);
  expect((await newTab()).orderAccessToken('code', '1')).toBe(token);
  vi.setSystemTime(35 * 3_600_000);
  const later = await newTab();
  expect(later.getExistingTableOrderAccessToken('code', '1')).toBeNull();
  expect(later.orderAccessToken('code', '1')).not.toBe(token);
});

it('keeps one token for the open page when storage is blocked or damaged', async () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
  const blocked = await newTab();
  expect(blocked.orderAccessToken('code', '1')).toBe(blocked.orderAccessToken('code', '1'));
  phoneStorage().set('zaqoota.order.access:code:1', 'not json');
  const damaged = await newTab();
  expect(damaged.orderAccessToken('code', '1')).toBe(damaged.orderAccessToken('code', '1'));
});
