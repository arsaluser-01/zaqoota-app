import { afterEach, expect, it, vi } from 'vitest';
import { classifyStaffQueueAlerts, getStaffNotificationPermission, requestStaffNotificationPermission, sendStaffBrowserAlertTest, showStaffNotification } from './staffNotifications';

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

const initialRequest = { id: 'request-a', status: 'pending' };
const nextRequest = { id: 'request-b', status: 'pending' };
const acceptedRequest = { id: 'request-c', status: 'accepted' };
const snapshot = new Map([['request-a', 'critical'], ['request-b', 'normal'], ['request-c', 'overdue']]);

it('keeps the first snapshot silent', () => {
  expect(classifyStaffQueueAlerts([initialRequest, nextRequest], undefined, snapshot))
    .toEqual({ newRequests: [], escalatedRequests: [] });
});
it('counts all simultaneous arrivals without classifying a fresh urgent request twice', () => {
  expect(classifyStaffQueueAlerts([initialRequest, nextRequest], new Map(), snapshot))
    .toEqual({ newRequests: [initialRequest, nextRequest], escalatedRequests: [] });
});
it('counts multiple upgraded requests but never repeats an unchanged snapshot', () => {
  const previous = new Map([['request-a', 'normal'], ['request-b', 'normal'], ['request-c', 'reminder']]);
  expect(classifyStaffQueueAlerts([initialRequest, nextRequest, acceptedRequest], previous, snapshot))
    .toEqual({ newRequests: [], escalatedRequests: [initialRequest, acceptedRequest] });
  expect(classifyStaffQueueAlerts([initialRequest, nextRequest, acceptedRequest], snapshot, snapshot))
    .toEqual({ newRequests: [], escalatedRequests: [] });
});
it('does not announce completed or newly observed accepted requests', () => {
  const complete = { ...initialRequest, status: 'completed' };
  expect(classifyStaffQueueAlerts([complete, acceptedRequest], new Map([['request-a','normal']]), snapshot))
    .toEqual({ newRequests: [], escalatedRequests: [] });
});

it('local alert test never prompts or attempts a browser alert without permission', () => {
  const ask = vi.fn(); const create = vi.fn();
  vi.stubGlobal('window', {Notification: class {
    static permission = 'default';
    static requestPermission = ask;
    constructor() { create(); }
  }});
  expect(sendStaffBrowserAlertTest()).toEqual({permission:'default',result:'unavailable'});
  expect(ask).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});

it('requests only a generic silent test, never a guest or table notification', () => {
  const create = vi.fn();
  vi.stubGlobal('window', {Notification: class {
    static permission = 'granted';
    constructor(...args: unknown[]) { create(...args); }
  }});
  expect(sendStaffBrowserAlertTest()).toEqual({permission:'granted',result:'requested'});
  expect(create).toHaveBeenCalledWith('FoodLantern browser alert test',{
    body:'This is a test from the open staff page. No guest request was created.',
    tag:'foodlantern-staff-browser-test',silent:true,
  });
});

it('reports mobile-style notification constructor rejection even with permission', () => {
  vi.stubGlobal('window', {Notification: class {
    static permission = 'granted';
    constructor() { throw new TypeError('Notification constructor unsupported'); }
  }});
  expect(sendStaffBrowserAlertTest()).toEqual({permission:'granted',result:'failed'});
});
