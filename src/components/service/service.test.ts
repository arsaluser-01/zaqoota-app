import { describe, expect, it, vi } from 'vitest';
import { actions, countServiceRequestsNeedingAttention, isOpenServiceRequest, isServiceActionDisabled, listenForQueueWake, parsePendingServiceTokens, parseServiceTokens, requestAgeMinutes, requestUrgency, serializeServiceTokens, supportedServiceRequests, type ServiceKind, type ServiceRequest } from './service';

const token = (suffix: string) => `00000000-0000-4000-8000-0000000000${suffix}`;

describe('customer service receipt tokens', () => {
  it('reads the previous single-token format and the new bounded list format', () => {
    expect(parseServiceTokens(token('01'))).toEqual([token('01')]);
    expect(parseServiceTokens(JSON.stringify([token('01'), token('02')]))).toEqual([token('01'), token('02')]);
  });

  it('deduplicates tokens and retains at most six customer-owned receipts', () => {
    const values = Array.from({ length: 7 }, (_, index) => token(String(index + 1).padStart(2, '0')));
    expect(parseServiceTokens(serializeServiceTokens([...values, values[6]]))).toEqual(values.slice(1));
  });

  it('ignores malformed local storage values', () => {
    expect(parseServiceTokens('not-a-request-token')).toEqual([]);
    expect(parseServiceTokens(JSON.stringify([token('01'), 'bad']))).toEqual([token('01')]);
  });
});

it('locks only the request type currently submitting', () => {
  const busy = new Set<ServiceKind>(['bill']);
  expect(isServiceActionDisabled('bill', busy, false)).toBe(true);
  expect(isServiceActionDisabled('water', busy, false)).toBe(false);
  expect(isServiceActionDisabled('waiter', busy, true)).toBe(true);
});

it('keeps every supported active request kind, including bill requests, in the staff queue', () => {
  const active = Object.keys(actions).map((kind, index) => ({
    id: `request-${index}`, kind, status: 'pending', table_key: '1', created_at: '2026-11-30T12:00:00Z',
    accepted_at: null, completed_at: null, accepted_by: null,
  }));
  const rows = supportedServiceRequests([...active,
    { ...active[0], id: 'bad-kind', kind: 'unknown' },
    { ...active[0], id: 'bad-status', status: 'unknown' },
  ]);

  expect(rows.map(row => actions[row.kind])).toEqual([
    'Call waiter', 'Ask for the bill', 'Ask for water', 'Ask for assistance',
  ]);
});

it('refreshes the service queue after focus, reconnect, or tab visibility changes', () => {
  const windowTarget = new EventTarget();
  const documentTarget = new EventTarget();
  const refresh = vi.fn();
  const stop = listenForQueueWake(windowTarget, documentTarget, refresh);
  windowTarget.dispatchEvent(new Event('focus'));
  windowTarget.dispatchEvent(new Event('online'));
  documentTarget.dispatchEvent(new Event('visibilitychange'));
  expect(refresh).toHaveBeenCalledTimes(3);
  stop();
  windowTarget.dispatchEvent(new Event('focus'));
  expect(refresh).toHaveBeenCalledTimes(3);
});

it('uses transparent waiting-time bands for reminders and escalations', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');
  expect(requestAgeMinutes('2026-11-30T11:57:00Z', now)).toBe(3);
  expect(requestUrgency('2026-11-30T11:56:00Z', now)).toBe('normal');
  expect(requestUrgency('2026-11-30T11:55:00Z', now)).toBe('reminder');
  expect(requestUrgency('2026-11-30T11:50:00Z', now)).toBe('overdue');
  expect(requestUrgency('2026-11-30T11:45:00Z', now)).toBe('critical');
});

describe('pending customer service attempts', () => {
  it('keeps only recognized kinds and valid attempt tokens', () => {
    const token = '00000000-0000-4000-8000-000000000001';
    expect(parsePendingServiceTokens(JSON.stringify({ water: token, assistance: 'corrupt', ignored: token })))
      .toEqual({ water: token });
  });
  it.each([null, '{', '[1,2]', '"text"'])('handles invalid stored pending requests: %s', raw => {
    expect(parsePendingServiceTokens(raw)).toEqual({});
  });
});

describe('staff service alert attention count', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');
  const row = (status: ServiceRequest['status'], escalation_level?: ServiceRequest['escalation_level']): ServiceRequest => ({
    id: status, kind: 'water', status, table_key: '2', created_at: '2026-11-30T11:50:00Z',
    accepted_at: null, completed_at: null, accepted_by: null, escalation_level,
  });

  it('counts an overdue pending request once and separately counts an overdue accepted request', () => {
    expect(countServiceRequestsNeedingAttention([row('pending', 'critical')], now)).toBe(1);
    expect(countServiceRequestsNeedingAttention([
      row('pending', 'critical'), row('accepted'), row('accepted', 'reminder'),
      row('completed', 'critical'), row('expired', 'overdue'),
    ], now)).toBe(2);
  });

  it('treats completed and expired rows as closed regardless of urgency', () => {
    expect(['pending', 'accepted', 'completed', 'expired']
      .map(status => isOpenServiceRequest(row(status as ServiceRequest['status'], 'critical'))))
      .toEqual([true, true, false, false]);
  });
});
