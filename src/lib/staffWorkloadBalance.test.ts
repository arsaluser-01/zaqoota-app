import { describe, expect, it } from 'vitest';
import { recommendLightestAvailableWaiter, type WaiterWorkload } from './staffWorkloadBalance';

const waiter = (id: string, values: Partial<WaiterWorkload> = {}): WaiterWorkload => ({
  id, display_name: id, email: `${id}@example.invalid`, availability: 'available',
  tables: [], active_sessions: 0, open_requests: 0, ...values,
});

describe('recommendLightestAvailableWaiter', () => {
  it('uses active sessions plus open requests, then assigned tables', () => {
    expect(recommendLightestAvailableWaiter([
      waiter('a', { active_sessions: 2 }),
      waiter('b', { open_requests: 1 }),
      waiter('c', { tables: ['1'] }),
    ], '6')?.id).toBe('c');
  });

  it('breaks equal work by table count and then stable user id', () => {
    expect(recommendLightestAvailableWaiter([
      waiter('b', { tables: ['1'] }),
      waiter('c'),
      waiter('a'),
    ], '6')?.id).toBe('a');
  });

  it('excludes break/off-shift staff and staff already assigned to the table', () => {
    expect(recommendLightestAvailableWaiter([
      waiter('break', { availability: 'break' }),
      waiter('off', { availability: 'off_shift' }),
      waiter('already', { tables: ['6'] }),
      waiter('ready'),
    ], '6')?.id).toBe('ready');
  });

  it('returns no recommendation without an unassigned table or available waiter', () => {
    expect(recommendLightestAvailableWaiter([waiter('a')], '')).toBeNull();
    expect(recommendLightestAvailableWaiter([waiter('a', { availability: 'break' })], '6')).toBeNull();
  });

  it('treats negative or non-finite workload values as zero', () => {
    expect(recommendLightestAvailableWaiter([
      waiter('a', { active_sessions: Number.NaN, open_requests: -2 }),
      waiter('b', { active_sessions: 1 }),
    ], '6')?.id).toBe('a');
  });
});
