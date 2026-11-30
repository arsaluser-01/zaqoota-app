import { afterEach, expect, it, vi } from 'vitest';
import { getStaffNotificationPermission, requestStaffNotificationPermission, showStaffNotification } from './staffNotifications';

afterEach(() => vi.unstubAllGlobals());

it('requests notification permission only through the explicit opt-in helper', async () => {
  const requestPermission = vi.fn().mockResolvedValue('granted');
  vi.stubGlobal('window', { Notification: class {
    static permission = 'default';
    static requestPermission = requestPermission;
  }, focus: vi.fn() });

  expect(getStaffNotificationPermission()).toBe('default');
  await expect(requestStaffNotificationPermission()).resolves.toBe('granted');
  expect(requestPermission).toHaveBeenCalledOnce();
});

it('shows no notification unless permission was granted', () => {
  const create = vi.fn();
  vi.stubGlobal('window', { Notification: class {
    static permission = 'denied';
    constructor(...args: unknown[]) { create(...args); }
  }, focus: vi.fn() });

  expect(showStaffNotification('Zaqoota', 'Table 1', 'request-1')).toBe(false);
  expect(create).not.toHaveBeenCalled();
});

it('uses a private, PII-free notification when permission is granted', () => {
  const create = vi.fn();
  vi.stubGlobal('window', { Notification: class {
    static permission = 'granted';
    onclick: (() => void) | null = null;
    constructor(...args: unknown[]) { create(...args); }
  }, focus: vi.fn() });

  expect(showStaffNotification('New customer request', 'Call waiter · Table 1', 'service-request-1')).toBe(true);
  expect(create).toHaveBeenCalledWith('New customer request', { body: 'Call waiter · Table 1', tag: 'service-request-1', silent: true });
});
