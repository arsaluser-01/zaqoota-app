import { describe, expect, it } from 'vitest';
import { parseServiceTokens, serializeServiceTokens } from './service';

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
