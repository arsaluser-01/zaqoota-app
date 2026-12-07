import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import AdminRestaurantReadiness from './AdminRestaurantReadiness';

describe('restaurant support snapshot', () => {
  it('keeps publication, access, and configured AR separate', () => {
    const html = renderToStaticMarkup(<AdminRestaurantReadiness members={2} published menuAccess={false} arAccess={true} dishes={[
      { is_available: true, is_archived: false, ar_enabled: true },
      { is_available: true, is_archived: true, ar_enabled: true },
      { is_available: false, is_archived: false, ar_enabled: true },
      { is_available: true, is_archived: false, ar_enabled: false },
    ]} />);
    expect(html).toMatch(/Menu publication<\/dt><dd[^>]+>Published/);
    expect(html).toMatch(/Menu entitlement<\/dt><dd[^>]+>Off/);
    expect(html).toMatch(/Available menu items<\/dt><dd[^>]+>2/);
    expect(html).toMatch(/Available items with AR switched on<\/dt><dd[^>]+>1/);
    expect(html).toMatch(/Restaurant memberships<\/dt><dd[^>]+>2/);
  });
  it('distinguishes a genuine empty catalog from missing data', () => {
    const empty = renderToStaticMarkup(<AdminRestaurantReadiness members={0} published={false} menuAccess={false} arAccess={false} dishes={[]} />);
    expect(empty).toMatch(/Available menu items<\/dt><dd[^>]+>0/);
    expect(empty).toMatch(/Available items with AR switched on<\/dt><dd[^>]+>0/);
    const unavailable = renderToStaticMarkup(<AdminRestaurantReadiness members={null} published={null} menuAccess={null} arAccess={null} dishes={null} />);
    expect(unavailable.match(/Unavailable/g)).toHaveLength(6);
  });
  it('does not assume an omitted AR switch is off', () => {
    const html = renderToStaticMarkup(<AdminRestaurantReadiness members={1} published menuAccess arAccess dishes={[{ is_available: true, is_archived: false }]} />);
    expect(html).toMatch(/Available menu items<\/dt><dd[^>]+>1/);
    expect(html).toMatch(/Available items with AR switched on<\/dt><dd[^>]+>Unavailable/);
  });
});
