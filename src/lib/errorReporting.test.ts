import { expect, it } from 'vitest';
import { buildReport, isExpectedFailure, reportingEndpoint, scrub } from './errorReporting';

it('stays off without a valid secure address', () => {
  expect(reportingEndpoint(undefined)).toBeNull();
  expect(reportingEndpoint('http://key@host.test/1')).toBeNull();
  expect(reportingEndpoint('https://host.test/1')).toBeNull();
  expect(reportingEndpoint('https://key@o1.ingest.test/42')).toBe('https://o1.ingest.test/api/42/envelope/?sentry_version=7&sentry_key=key');
});

it('removes personal and visit details', () => {
  const text = scrub('Bad guest@mail.test 0300 1234567 at https://a.test/m/grill?t=4 id 0b5cfb0e-1111-4222-8333-944455556666 name "Ali"');
  expect(text).not.toMatch(/mail\.test|1234567|grill|0b5cfb0e|Ali/);
});

it('reports the app area but never the restaurant or table address', () => {
  const error = new TypeError('x is undefined');
  error.stack = 'TypeError: x is undefined\n at render (https://app.test/assets/index-a1.js:2:30)';
  const report = buildReport(error, '/m/grill001/item/9');
  expect(report).toMatchObject({ area: 'm', name: 'TypeError', frames: [{ filename: '/assets/index-a1.js', lineno: 2, colno: 30 }] });
  expect(JSON.stringify(report)).not.toContain('grill001');
});

it('ignores everyday network trouble but keeps a missing app file', () => {
  expect(isExpectedFailure(new TypeError('Failed to fetch'))).toBe(true);
  expect(isExpectedFailure(new TypeError('Failed to fetch dynamically imported module: /assets/a.js'))).toBe(false);
  expect(isExpectedFailure(new Error('boom'))).toBe(false);
});
