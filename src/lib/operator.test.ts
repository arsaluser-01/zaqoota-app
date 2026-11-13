import { describe, it, expect, vi } from 'vitest';
import { readOperatorAccess, operatorReport, operatorMoney } from './operator';
describe('operator API boundary', () => {
  it('preserves an expired-session code for safe reauthentication without losing the URL', async () => {
    await expect(
      readOperatorAccess({
        rpc: vi
          .fn()
          .mockResolvedValue({ error: { code: 'PGRST301', status: 401 } }),
      }),
    ).rejects.toMatchObject({ code: 'PGRST301', status: 401 });
  });
  it.each([
    null,
    {},
    { operator: false, allowed: true },
    { operator: 'true', allowed: true },
  ])(
    'does not expose operator views to an ordinary or malformed result',
    async (data) => {
      expect(
        await readOperatorAccess({
          rpc: vi.fn().mockResolvedValue({ data, error: null }),
        }),
      ).toBe('denied');
    },
  );
  it('requires server confirmation of both membership and MFA', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: { operator: true, allowed: false } })
      .mockResolvedValueOnce({ data: { operator: true, allowed: true } });
    expect(await readOperatorAccess({ rpc })).toBe('mfa');
    expect(await readOperatorAccess({ rpc })).toBe('allowed');
  });
  it('fails closed when access verification cannot reach the backend', async () => {
    await expect(
      readOperatorAccess({
        rpc: vi.fn().mockResolvedValue({ error: { message: 'internal' } }),
      }),
    ).rejects.toThrow('could not be verified');
  });
  it('does not mask a server authorization failure as empty restaurant data', async () => {
    await expect(
      operatorReport(
        {
          rpc: vi.fn().mockResolvedValue({
            data: [],
            error: { code: '42501', message: 'private diagnostic' },
          }),
        },
        'get_operator_restaurants',
      ),
    ).rejects.toMatchObject({
      code: '42501',
      message: 'Operator access requires a fresh MFA sign-in.',
    });
  });
  it('formats integer paisa package prices without changing historical values', () => {
    expect(operatorMoney(12345)).toContain('123.45');
    expect(operatorMoney(199000)).toContain('1,990');
    expect(operatorMoney(299000)).toContain('2,990');
    expect(operatorMoney(449000)).toContain('4,490');
  });
});
