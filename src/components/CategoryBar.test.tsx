import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CategoryBar } from './CategoryBar';

describe('CategoryBar favorites filter', () => {
  it('shows a count and exposes the selected favorites state accessibly', () => {
    const html = renderToStaticMarkup(<CategoryBar categories={[{ id: 'c', name: 'Menu' }]} activeCategoryId="" onSelectCategory={() => {}}
      favoriteCount={2} favoritesSelected onSelectFavorites={vi.fn()} />);
    expect(html).toContain('Favorites (2)');
    expect(html).toContain('aria-current="page"');
  });
});
