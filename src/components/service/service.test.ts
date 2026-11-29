import { describe, expect, it } from 'vitest';
import { isServiceActionDisabled, parseServiceTokens, serializeServiceTokens, type ServiceKind } from './service';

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
