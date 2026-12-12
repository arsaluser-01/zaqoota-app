import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { MenuQuantityControls } from './MenuQuantityControls';
import { MenuLanguageProvider, getMenuCopy } from '../lib/menuCopy';
import type { MenuItem } from '../types/menu';

const item: MenuItem = { id: 'biryani', category_id: 'rice', name: 'Biryani', price: 650, description: '', poster_path: null, glb_path: null, usdz_path: null };
const onAdd = vi.fn();
const onUpdate = vi.fn();

it('uses one icon-only touch target with a localized accessible name', () => {
  for (const language of ['original', 'ur'] as const) {
    const html = renderToStaticMarkup(<MenuLanguageProvider language={language}>
      <MenuQuantityControls item={item} quantity={0} onAdd={onAdd} onUpdate={onUpdate} />
    </MenuLanguageProvider>);
    expect(html).toContain('aria-label="' + getMenuCopy(language)('Add {dish} to order preview', { dish: item.name }) + '"');
    expect(html).toMatch(/<button[^>]*size-11[^>]*><span[^>]*size-8[^>]*><svg[^>]*aria-hidden="true"[^>]*>[\s\S]*<\/svg><\/span><\/button>/);
  }
});

it('keeps separately labeled decrease and increase buttons when a dish is in the preview', () => {
  const html = renderToStaticMarkup(<MenuQuantityControls item={item} quantity={1} onAdd={onAdd} onUpdate={onUpdate} />);
  expect(html).toContain('aria-label="Decrease Biryani quantity"');
  expect(html).toContain('aria-label="Increase Biryani quantity"');
  expect(html).not.toContain('Add Biryani to order preview');
});
