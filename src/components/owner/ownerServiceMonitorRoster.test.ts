import { describe, expect, it } from 'vitest';
import { summarizeOwnerRoster } from './ownerServiceMonitorData';

describe('owner Service Monitor waiter counts', () => {
  it('counts only the verified roster and deduplicates records', () => {
    const waiter = { id: 'a', role: 'waiter', availability: 'available' };
    expect(summarizeOwnerRoster({ staff: [waiter, waiter,
      { id: 'b', role: 'waiter', availability: 'break' },
      { id: 'c', role: 'waiter', availability: 'off_shift' },
      { id: 'd', role: 'waiter' }] })).toEqual({ available: 1, break: 1, off_shift: 1, unknown: 1 });
  });
  it('distinguishes no waiters from missing or invalid data', () => {
    expect(summarizeOwnerRoster({ staff: [] })).toEqual({ available: 0, break: 0, off_shift: 0, unknown: 0 });
    expect(summarizeOwnerRoster(null)).toBeNull();
    expect(summarizeOwnerRoster({ staff: [{}] })).toBeNull();
  });
});
