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
