import { describe, expect, it } from 'vitest';
import { allowArDiagnostics, safeArErrorName } from './arDiagnostics';
describe('AR diagnostics boundary', () => {
  it('does not include arbitrary error names or messages', () => {
    expect(safeArErrorName({ name: 'private-value', message: 'secret' })).toBe('OtherError');
    expect(safeArErrorName({ name: 'NotAllowedError' })).toBe('NotAllowedError');
    expect(safeArErrorName(undefined)).toBe('OtherError');
  });
  it('requires explicit opt-in even in development and isolated staging', () => {
    expect(allowArDiagnostics(true, undefined, '')).toBe(false);
    expect(allowArDiagnostics(false, 'https://xhmjsqpegnmexqasjuvr.supabase.co', '')).toBe(false);
    expect(allowArDiagnostics(true, undefined, '?arDebug=1')).toBe(true);
    expect(allowArDiagnostics(false, 'https://xhmjsqpegnmexqasjuvr.supabase.co', '?arDebug=1')).toBe(true);
  });
  it('cannot be enabled against production or a lookalike backend', () => {
    for (const url of ['https://abgyyzuhsupcsvroxpfs.supabase.co', undefined, 'https://xhmjsqpegnmexqasjuvr.supabase.co.evil.test']) {
      expect(allowArDiagnostics(false, url, '?arDebug=1')).toBe(false);
    }
  });
});
