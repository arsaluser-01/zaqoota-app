import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Category } from '../types/menu';
import { CategoryBar } from './CategoryBar';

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
