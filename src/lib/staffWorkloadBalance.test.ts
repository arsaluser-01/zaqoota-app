import { describe, expect, it } from 'vitest';
import { evaluateWaiterRecommendation, confirmedActiveSessions, type WaiterWorkload } from './staffWorkloadBalance';

const waiter = (id: string, values: Partial<WaiterWorkload> = {}): WaiterWorkload => ({
  id, display_name: id, email: `${id}@example.invalid`, availability: 'available',
  tables: [], active_sessions: 0, open_requests: 0, ...values,
  coverage_tables: 'coverage_tables' in values ? values.coverage_tables : values.tables ?? [],
});
const candidate = (staff: WaiterWorkload[], table = '6') => {
  const result = evaluateWaiterRecommendation(staff, table);
  return result.status === 'ready' ? result.waiter.id : result.status;
};

describe('manager waiter recommendation', () => {
  it('uses active sessions plus open requests, then assigned tables and stable user ID', () => {
    expect(candidate([waiter('a', { active_sessions: 2 }), waiter('b', { open_requests: 1 }), waiter('c', { tables: ['1'] })])).toBe('c');
    expect(candidate([waiter('b', { tables: ['1'] }), waiter('c'), waiter('a')])).toBe('a');
  });

  it('does not use counts from waiters on break or off shift; distinguishes no table and no availability', () => {
    const paused = [waiter('break', { availability: 'break', active_sessions: undefined }),
      waiter('off', { availability: 'off_shift', coverage_tables: undefined })];
    expect(candidate([...paused, waiter('ready', { active_sessions: 1 })])).toBe('ready');
    expect(candidate(paused)).toBe('no_available');
    expect(candidate([waiter('a')], '')).toBe('no_table');
    expect(candidate([waiter('unknown', { availability: undefined }), waiter('ready')])).toBe('unverified');
  });

  it.each([undefined, Number.NaN, Infinity, -4, 2.5, Number.MAX_SAFE_INTEGER + 1])(
    'pauses ranking when one available waiter has unverified count %s', value => {
      expect(candidate([waiter('a', { active_sessions: value }), waiter('b', { active_sessions: 1 })])).toBe('unverified');
    },
  );

  it('requires a valid request count and a safe combined count', () => {
    expect(candidate([waiter('a', { open_requests: -1 }), waiter('b')])).toBe('unverified');
    expect(candidate([waiter('a', { open_requests: Number.MAX_SAFE_INTEGER, active_sessions: 1 }), waiter('b')])).toBe('unverified');
  });

  it('does not recommend over fixed or temporary coverage and treats unknown real coverage as unverified', () => {
    expect(candidate([waiter('a', { tables: ['6'] }), waiter('b')])).toBe('already_covered');
    expect(candidate([waiter('a', { coverage_tables: ['6'] }), waiter('b')])).toBe('already_covered');
    expect(candidate([waiter('a', { tables: ['2'], coverage_tables: ['3'] }), waiter('b')])).toBe('unverified');
    expect(candidate([waiter('a', { coverage_tables: undefined }), waiter('b')])).toBe('unverified');
    expect(confirmedActiveSessions(waiter('a', { tables: ['2','3'], coverage_tables: ['3','2'], active_sessions: 2 }))).toBe(2);
  });

  it('fails closed for unusable or duplicate staff IDs and malformed table labels', () => {
    expect(candidate([waiter(''), waiter('b')])).toBe('unverified');
    expect(candidate([waiter('a'), waiter('a')])).toBe('unverified');
    expect(candidate([waiter('a', { tables: ['1','1'] }), waiter('b')])).toBe('unverified');
  });
});
