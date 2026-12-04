import { expect, test } from 'vitest';
import { parseRoute } from './routes';

test('valid QR links preserve the restaurant and table context', () => {
  expect(parseRoute('/m/test%20restaurant', '?t=4')).toEqual({ type: 'menu', code: 'test restaurant', tableId: '4' });
  expect(parseRoute('/m/demo', '?table=6').tableId).toBe('6');
});
test('valid dish and account deep links preserve their context', () => {
  expect(parseRoute('/m/demo/item/dish%201', '?t=7')).toEqual({ type: 'dish', code: 'demo', itemId: 'dish 1', tableId: '7' });
  expect(parseRoute('/account/', '?restaurant=demo&t=7')).toEqual({ type: 'customer-account', code: 'demo', tableId: '7' });
});
test('valid staff and loyalty links keep their routes', () => {
  expect(parseRoute('/staff/', '').type).toBe('staff');
  expect(parseRoute('/loyalty/staff/demo/', '')).toEqual({ type: 'loyalty-staff', code: 'demo', tableId: null });
});
test.each(['/m/test%', '/m/demo/item/dish%', '/loyalty/staff/demo%/'])('returns to the scanner for a damaged route: %s', path => {
  expect(parseRoute(path, '?t=4')).toEqual({ type: 'home', code: '', tableId: null });
});
