import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MenuItemCard } from './MenuItemCard';
import { MenuItemGridCard } from './MenuItemGridCard';
import type { MenuItem } from '../types/menu';

vi.mock('./DishCardPhoto', () => ({ DishCardPhoto: () => <span aria-hidden="true" /> }));
vi.mock('./MenuOffers', () => ({ DisplayOfferPrice: () => <span>100</span>, OfferBadge: () => null }));

const name = 'مسالے دار مزیدار چکن تکہ ایک خاص اور طویل نام';
const item: MenuItem = { id: 'sample', category_id: 'mains', name, name_ur:name, description:'', price:100,
  poster_path:null, glb_path:'test.glb', usdz_path:null };
const shared = { item, currency: 'PKR', onClick: vi.fn(), onToggleFavorite: vi.fn(), isFavorite: true };

describe('dish title and favorite layout', () => {
  it('keeps the list favorite in its own action row instead of overlaying RTL text', () => {
    const html = renderToStaticMarkup(<div dir="rtl"><MenuItemCard {...shared} /></div>);
    const titleRow = html.match(/<div [^>]*data-dish-title-row[^>]*>(.*?)<\/div>/)?.[1];
    expect(titleRow).toContain(name);
    expect(titleRow).not.toContain('aria-pressed');
    const actions = html.match(/<div [^>]*data-dish-actions[^>]*>(.*?)<\/div>/)?.[1];
    expect(actions).toContain('aria-pressed="true"');
    expect(actions).toContain('h-11 w-11 shrink-0');
    expect(titleRow).toContain('min-w-0 flex-1');
    expect(titleRow).not.toContain('absolute');
  });

  it('separates the favorite and 3D badge along logical sides of grid photos', () => {
    const html = renderToStaticMarkup(<MenuItemGridCard {...shared} />);
    expect(html).toContain('end-2 top-2');
    expect(html).toContain('top-1.5 start-1.5');
    expect(html.match(/aria-pressed/g)).toHaveLength(1);
  });

  it('does not add a placeholder action when saving favorites is unavailable', () => {
    const html = renderToStaticMarkup(<MenuItemCard {...shared} onToggleFavorite={undefined} />);
    expect(html).not.toContain('aria-pressed');
    expect(html).toContain(name);
  });
});
