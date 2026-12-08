import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import AdminCatalogReview from './AdminCatalogReview';

it('associates Catalog Review search with its current applied scope', () => {
  const html = renderToStaticMarkup(<AdminCatalogReview restaurant="synthetic" client={null} onAccessLost={() => {}} />);
  const appliedId = html.match(/<input [^>]*aria-describedby="([^"]+-applied)"/)?.[1];
  expect(appliedId).toBeTruthy();
  expect(html).toMatch(new RegExp(`<p id="${appliedId}"[^>]*>Applied search: none</p>`));
  expect(html).not.toContain('Your edit is not applied');
});
