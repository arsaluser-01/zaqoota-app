import { describe, expect, it } from 'vitest';
import { createArLaunchGuard } from './arLaunchGuard';

describe('AR launch ownership', () => {
  it('excludes overlapping taps until the session exits or fails', () => {
    const guard = createArLaunchGuard();
    const first = guard.begin();
    expect(first).not.toBeNull();
    expect(guard.begin()).toBeNull();
    expect(guard.isCurrent(first!)).toBe(true);
    guard.reset();
    expect(guard.begin()).not.toBeNull();
  });
  it('ignores a rejected activation from an attempt that already ended', () => {
    const guard = createArLaunchGuard();
    const first = guard.begin()!;
    guard.reset();
    const second = guard.begin()!;
    expect(guard.isCurrent(first)).toBe(false);
    expect(guard.isCurrent(second)).toBe(true);
    expect(guard.isBusy()).toBe(true);
  });
  it('invalidates pending callbacks on timeout, retry or unmount', () => {
    const guard = createArLaunchGuard();
    const attempt = guard.begin()!;
    guard.reset();
    expect(guard.isCurrent(attempt)).toBe(false);
    expect(guard.isBusy()).toBe(false);
    expect(guard.begin()).not.toBeNull();
  });
});
