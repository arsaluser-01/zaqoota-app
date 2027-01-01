import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { validateNewPassword } from './recovery';

it('asks for 10 characters and matching entries', () => {
  expect(validateNewPassword('123456', '123456')).toMatch(/at least 10/);
  expect(validateNewPassword('long-enough-1', 'long-enough-2')).toMatch(/do not match/);
  expect(validateNewPassword('long-enough-1', 'long-enough-1')).toBeNull();
});

it('sends security headers with the website files', () => {
  const rules = readFileSync(new URL('../../public/.htaccess', import.meta.url), 'utf8');
  const policy = rules.match(/Content-Security-Policy "([^"]+)"/)![1];
  expect(policy).toContain("default-src 'self'");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).not.toMatch(/'unsafe-eval'|script-src[^;]*'unsafe-inline'/);
  expect(rules).toContain('X-Content-Type-Options "nosniff"');
});
