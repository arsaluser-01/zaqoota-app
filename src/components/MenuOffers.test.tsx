import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MenuOffers } from './MenuOffers';
import type { OfferSnapshot } from '../lib/offers';
import type { MenuItem } from '../types/menu';

vi.mock('../lib/supabase', () => ({ getPosterUrl: () => null }));
const dish: MenuItem = { id: 'dish', category_id: 'food', name: 'Tandoori platter', price: 750, description: '', poster_path: null, glb_path: null, usdz_path: null, offer: { original: 900, title: 'Lunch price' } };
const snapshot: OfferSnapshot = { as_of: '2026-12-04T12:00:00Z', refresh_at: null, discounts: [], bundles: [] };
const actions = { quantities: {}, onAdd: () => {}, onUpdate: () => {} };

describe('customer verified offers', () => {
  it('does not display stale priced dishes when the current offer response cannot be verified', () => {
    const html = renderToStaticMarkup(<MenuOffers snapshot={null} dishes={[dish]} {...actions} />);
    expect(html).toContain('Current offers could not be verified');
    expect(html).not.toContain('Lunch price');
  });
  it('shows explicit empty state and correct Urdu text direction', () => {
    const html = renderToStaticMarkup(<MenuOffers snapshot={snapshot} dishes={[]} language="ur" {...actions} />);
    expect(html).toContain('lang="ur"');
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('اس وقت کوئی آفر دستیاب نہیں ہے۔');
  });
  it('shows current priced dishes and excludes anything the restaurant disabled', () => {
    const current = { ...snapshot, discounts: [{
      id: 'lunch', dish_id: 'dish', title: 'Lunch price', kind: 'fixed' as const, amount: 150, original: 900, price: 750,
    }, { id: 'hidden-promo', dish_id: 'hidden', title: 'Hidden deal', kind: 'fixed' as const, amount: 150, original: 900, price: 750 }] };
    const html = renderToStaticMarkup(<MenuOffers snapshot={current} dishes={[
      dish, { ...dish, id: 'stale', name: 'Stale dish' }, { ...dish, id: 'hidden', name: 'Hidden dish', is_available: false },
    ]} {...actions} />);
    expect(html).toContain('Lunch price');
    expect(html).toContain('1 available');
    expect(html).not.toContain('Hidden dish');
    expect(html).not.toContain('Stale dish');
  });
});
