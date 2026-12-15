import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Category } from '../types/menu';
import { CategoryBar } from './CategoryBar';
import { menuOffersReadingId } from '../lib/useMenuCategoryNavigation';

const categories = [{ id: 'meals', name: 'Meals' }] as Category[];
const select = () => {};

it('announces the current menu section but not a category behind offers or search', () => {
  expect(renderToStaticMarkup(<CategoryBar categories={categories} activeCategoryId="meals" onSelectCategory={select} />))
    .toContain('data-category-id="meals" aria-current="location"');
  expect(renderToStaticMarkup(<CategoryBar categories={categories} activeCategoryId="meals" onSelectCategory={select} searchQuery="tea" />))
    .not.toContain('aria-current="location"');
  expect(renderToStaticMarkup(<CategoryBar categories={categories} activeCategoryId="meals" onSelectCategory={select} hasOffers offersSelected onSelectOffers={select} />))
    .toContain('aria-current="page"');
});

it('includes a readable focus outline for both themes and a reduced-motion scroll class', () => {
  const html = renderToStaticMarkup(<CategoryBar categories={categories} activeCategoryId="meals" onSelectCategory={select} />);
  expect(html).toContain('focus-visible:outline-[#735524]');
  expect(html).toContain('dark:focus-visible:outline-[#EBCB81]');
  expect(html).toContain('motion-reduce:scroll-auto');
});

it('places All, Favorites, and Offers before venue categories in one rail', () => {
  const html = renderToStaticMarkup(<CategoryBar categories={categories} activeCategoryId="" onSelectAll={select}
    onSelectCategory={select} onSelectFavorites={select} hasOffers onSelectOffers={select} />);
  const rail = html.slice(html.indexOf('id="menu-category-list"'));
  expect(rail).toMatch(/aria-current="location"[^>]*>All</);
  expect(rail).toMatch(/>All<.*>Favorites<.*>Offers<.*>Meals</);
});

it('distinguishes scrolling through Offers from opening the Offers-only view', () => {
  const props = { categories, activeCategoryId: menuOffersReadingId, onSelectAll: select, onSelectCategory: select, hasOffers: true, onSelectOffers: select } as const;
  const scrolling = renderToStaticMarkup(<CategoryBar {...props} />);
  expect(scrolling).toMatch(/aria-current="location"[^>]*>Offers</);
  expect(renderToStaticMarkup(<CategoryBar {...props} offersSelected />)).toMatch(/aria-current="page"[^>]*>Offers</);
  expect(renderToStaticMarkup(<CategoryBar {...props} searchQuery="tea" />)).not.toContain('aria-current="location"');
});

it('places the optional table-action mount next to search and before category navigation', () => {
  const props = { categories, activeCategoryId: '', onSelectCategory: select, onSearchChange: select };
  expect(renderToStaticMarkup(<CategoryBar {...props} />)).not.toContain('fl-search-table-actions');
  const table = renderToStaticMarkup(<CategoryBar {...props} tableActionsRef={() => {}} />);
  expect(table).toMatch(/type="search"[\s\S]*fl-search-table-actions[\s\S]*id="menu-category-nav"/);
});
