import { describe, it, expect, test } from 'vitest';
import { pageTitle, parseRoute } from './routes';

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
  expect(parseRoute(path, '?t=4')).toEqual({ type: 'home', code: '', tableId: null, invalidLink: true });
});

describe('complete route matching', () => {
  it.each(['/admin','/staff','/account','/pilot-model-preview','/login','/signup','/owner','/reset-password','/loyalty/staff/demo','/m/demo','/m/demo/item/dish'])('allows one trailing slash on %s', path => {
    const expected = parseRoute(path, '?t=4');
    expect(expected.type).not.toBe('home');
    expect(parseRoute(path + '/', '?t=4')).toEqual(expected);
  });
  it.each(['/m/demo/extra','/m/demo/item','/m/demo/item/','/m/demo/item/dish/extra','/m/demo//','/m/demo/item/dish//','/m//item/dish','/loyalty/staff/demo/extra','/login/extra','/unknown','//'])('rejects malformed path %s without carrying the table', path => {
    expect(parseRoute(path, '?t=4')).toEqual({ type: 'home', code: '', tableId: null, invalidLink: true });
  });
  it('keeps valid table links and both table query spellings', () => {
    expect(parseRoute('/m/demo', '?t=4&table=4').tableId).toBe('4');
    expect(parseRoute('/m/demo/item/half%20portion', '?table=3')).toMatchObject({ itemId: 'half portion', tableId: '3' });
  });
});

test('the normal scanner entry is not treated as broken', () => {
  expect(parseRoute('/', '')).toEqual({ type: 'home', code: '', tableId: null });
});

describe('unambiguous table QR routes', () => {
  it.each([
    ['/m/cafe', '?t=2&table=3'],
    ['/m/cafe/item/tea', '?t=2&t=3'],
    ['/account', '?restaurant=cafe&table=2&table=3'],
    ['/m/cafe', '?t=&t=2&table=3'],
  ])('does not choose a table from %s%s', (path, query) => {
    expect(parseRoute(path, query)).toEqual({ type:'home', code:'', tableId:null, invalidLink:true, invalidTable:true });
  });
  it('preserves repeated consistent table labels and URL encoding', () => {
    expect(parseRoute('/m/cafe', '?t=Patio+2+%26+Bar&table=Patio%202%20%26%20Bar').tableId).toBe('Patio 2 & Bar');
    expect(parseRoute('/m/cafe', '?t=&table=2').tableId).toBe('2');
    expect(parseRoute('/m/cafe', '').tableId).toBeNull();
  });
});

it('opens the privacy page', () => {
  expect(parseRoute('/privacy', '')).toMatchObject({ type: 'privacy' });
});

it('names the browser tab after the restaurant or page', () => {
  expect(pageTitle('menu', 'Karachi Grill')).toBe('Karachi Grill · Daavaro');
  expect(pageTitle('menu')).toBe('Daavaro');
  expect(pageTitle('owner', 'Karachi Grill')).toBe('Owner portal · Daavaro');
});
