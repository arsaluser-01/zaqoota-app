import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DishDetails } from './DishDetails';

const { delivery } = vi.hoisted(() => ({ delivery: vi.fn() }));
vi.mock('../lib/useModelDelivery', () => ({ useModelDelivery: delivery }));
vi.mock('../lib/supabase', () => ({
  getPosterUrl: () => 'https://example.test/cover.jpg',
  logEvent: vi.fn(), fetchPublicGalleryPhotos: vi.fn(),
}));
vi.mock('../lib/theme', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }) }));
const item = { id: 'dish-1', category_id: 'category', name: 'Burger', description: 'Details remain usable',
  price: 450, poster_path: 'cover.jpg', glb_path: 'dish.glb', usdz_path: null };

describe('opened-dish automatic preparation', () => {
  beforeEach(() => delivery.mockReturnValue({ urls: null, loading: true, error: null, refresh: vi.fn(), isFresh: () => false }));
  it('requests only the opened model and keeps photos/details available while AR is disabled', () => {
    const html = renderToStaticMarkup(<DishDetails item={item} code="restaurant" tableId={null} onClose={() => {}} />);
    expect(delivery.mock.calls[0].slice(0, 6)).toEqual(['restaurant', 'dish-1', true, 'dish.glb', null, expect.any(Function)]);
    expect(html).toContain('cover.jpg');
    expect(html).toContain('Details remain usable');
    expect(html).toContain('View in 3D');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Preparing 3D…/);
    expect(html).not.toContain('Prepare 3D / AR');
  });
  it('does not request a model for a photo-only dish', () => {
    renderToStaticMarkup(<DishDetails item={{ ...item, glb_path: null }} code="restaurant" tableId={null} onClose={() => {}} />);
    expect(delivery.mock.calls[0][2]).toBe(false);
  });
});
