import { describe, expect, it } from 'vitest';
import {
  optionalLimit,
  parsePaisa,
  operatorRequest,
  submitOperatorRequest,
} from './operatorBilling';
describe('operator financial commands', () => {
  it('parses paisa exactly and rejects rounding, exponent, negative or zero money', () => {
    expect(parsePaisa('1990.01')).toBe(199001);
    for (const x of ['0', '-1', '1.001', '1e3', 'Infinity', '10000000.01'])
      expect(() => parsePaisa(x)).toThrow();
  });
  it('preserves zero overrides and rejects fractional limits', () => {
    expect(optionalLimit('')).toBeNull();
    expect(optionalLimit('0')).toBe(0);
    expect(() => optionalLimit('5.2')).toThrow();
  });
  it('retries the identical payment request without treating recording as verification', async () => {
    const request = operatorRequest('operator_record_payment', { p_amount: 199000 });
    const sent: any[] = [];
    const client = {
      rpc: async (name: string, args: any) => {
        sent.push({ name, args });
        return sent.length === 1
          ? { data: null, error: { code: 'NETWORK' } }
          : { data: { verified: false }, error: null };
      },
    };
    await expect(submitOperatorRequest(client, request)).rejects.toThrow('Retry this same request');
    expect(await submitOperatorRequest(client, request)).toEqual({ verified: false });
    expect(sent[0]).toEqual(sent[1]);
    expect(sent[0].name).toBe('operator_record_payment');
  });
  it('requires fresh MFA on server rejection', async () => {
    await expect(
      submitOperatorRequest(
        { rpc: async () => ({ data: null, error: { code: '42501' } }) },
        operatorRequest('operator_verify_payment', {}),
      ),
    ).rejects.toThrow('MFA');
  });
});
