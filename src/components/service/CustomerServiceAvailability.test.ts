import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = readFileSync(new URL('./CustomerService.tsx', import.meta.url), 'utf8');
const availability = source.slice(source.indexOf('const checkAvailability ='), source.indexOf('const refreshWater ='));

it('bounds the table availability read and cancels it when the table changes', () => {
  expect(availability).toContain("client.rpc('service_available', { p_code: code, p_table: table }).abortSignal(request.signal)");
  expect(availability).toContain('setTimeout(() => request.abort(), 10000)');
  expect(availability).toContain('controller?.abort()');
  expect(availability).toContain('if (!active) return');
  expect(availability).not.toContain('service_submit');
});

it('reuses the single-flight availability check from the retry button', () => {
  expect(availability).toContain('if (!active || loading) return');
  expect(availability).toContain('retryAvailability.current = checkAvailability');
  expect(source).toContain('onClick={() => void retryAvailability.current?.()}');
  expect(source).toContain('Retry table service');
});
