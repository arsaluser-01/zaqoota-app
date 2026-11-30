import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MenuItemCard } from './MenuItemCard';
import { MenuItemGridCard } from './MenuItemGridCard';
vi.mock('../lib/supabase', () => ({ getPosterUrl: () => null }));
const item = { id: 'dish', category_id: 'category', name: 'Long dish name with a large family portion', price: 12500, description: '', poster_path: null, glb_path: null, usdz_path: null };
for (const Card of [MenuItemCard, MenuItemGridCard]) describe(Card.name, () => {
  it('exposes a separate accessible favorite toggle when enabled', () => {
    const html = renderToStaticMarkup(<Card item={item} currency="PKR" onClick={() => {}} isFavorite onToggleFavorite={() => {}} />);
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('Remove '+item.name+' from favorites');
  });
  for (const quantity of [0, 1, 12]) it('keeps native details and quantity buttons as siblings at quantity ' + quantity, () => {
    const html = renderToStaticMarkup(<Card item={item} currency="PKR" quantity={quantity} onClick={() => {}} onAddToCart={() => {}} onUpdateQuantity={() => {}} onToggleFavorite={() => {}} />);
    expect(html).toContain('<article');
    expect(html).not.toContain('role="button"');
    expect(html).toContain('View details for '+item.name);
    expect(html).toContain(item.name);
    expect(html).toContain('12,500');
    let insideButton = false;
    for (const token of html.matchAll(/<button\b|<\/button>/g)) {
      if (token[0] === '</button>') insideButton = false;
      else { expect(insideButton).toBe(false); insideButton = true; }
    }
    expect(html).toContain(quantity ? 'Increase '+item.name+' quantity' : 'Add '+item.name+' to order preview');
    expect(html).toContain('Save '+item.name+' to favorites');
  });
});
