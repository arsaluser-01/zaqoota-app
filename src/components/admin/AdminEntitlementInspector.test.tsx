import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import AdminEntitlementInspector from './AdminEntitlementInspector';

it('provides a named package disclosure and a non-submit close without write controls', () => {
  const html = renderToStaticMarkup(<AdminEntitlementInspector
    effective={{ status: 'expired', dish_limit: 4, ar_limit: 0 }}
    subscription={null} dishes={[]}
    plans={[{ id: 'published', name: 'Menu', version: 2, dish_limit: 12, ar_limit: 0 }]} />);
  expect(html).toMatch(/<details[^>]*><summary/);
  expect(html).not.toMatch(/<details[^>]*\bopen=""/);
  expect(html).toContain('Package impact preview');
  expect(html).toContain('Show preview');
  expect(html).toMatch(/<button type="button"[^>]+>Close preview<\/button>/);
  expect(html).not.toContain('<form');
});
