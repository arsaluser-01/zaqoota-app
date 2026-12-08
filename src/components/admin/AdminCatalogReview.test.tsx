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

it('renders one persistent named focus target inside the catalog disclosure', () => {
  const html = renderToStaticMarkup(<AdminCatalogReview restaurant="synthetic" client={null} onAccessLost={() => {}} />);
  expect(html).toMatch(/id="catalog-review-results" hidden="">.*role="region" aria-label="Catalog results" tabindex="-1"/);
  expect(html.match(/aria-label="Catalog results"/g)).toHaveLength(1);
  expect(html).toContain('Loading published catalog');
});
