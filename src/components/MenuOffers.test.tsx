import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BundleContents, DisplayOfferPrice, bundleArtwork, MenuOffers } from './MenuOffers';
import type { OfferSnapshot } from '../lib/offers';
import type { MenuItem } from '../types/menu';

vi.mock('../lib/supabase', () => ({ getPosterUrl: (path: string | null) => path ? `/test-media/${path}` : null }));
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

describe('linked offer imagery', () => {
  const current = { ...snapshot, bundles: [{
    id: 'bundle', title: 'Platter for two', badge: null, price: 950, original: 1250, separate: 1200, poster_path: null,
    contents: [{id:'dish',name:'Tandoori platter',quantity:1},{id:'disabled',name:'Other',quantity:1}],
  }] };
  it('uses the linked dish poster, without duplicating or displaying hidden dish images', () => {
    const html = renderToStaticMarkup(<MenuOffers snapshot={current} dishes={[
      {...dish, poster_path:'tandoor.webp'}, {...dish,id:'disabled',poster_path:'hidden.webp',is_available:false},
    ]} {...actions} />);
    expect(html).toContain('/test-media/tandoor.webp');
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain('hidden.webp');
    expect(html).toContain('Platter for two');
  });
  it('renders a neutral placeholder if neither approved artwork source is present', () => {
    const html = renderToStaticMarkup(<MenuOffers snapshot={current} dishes={[dish]} {...actions} />);
    expect(html).toContain('data-photo-placeholder');
    expect(html).not.toContain('src="/test-media/');
  });
  it('limits distinct current component posters, excluding missing and archived dishes', () => {
    const ids = ['dish','archived','second','dup','third','fourth','missing'];
    const item = {...current.bundles[0],contents:ids.map(id=>({id,name:id,quantity:1}))};
    const names = ['one','archive','two','one','three','four'];
    const by = new Map(ids.slice(0,-1).map((id,i)=>[id,{...dish,id,is_archived:id==='archived',poster_path:names[i]}]));
    expect(bundleArtwork(item,by)).toEqual(['one','two','three']);
    expect(bundleArtwork({...item,poster_path:'authored.webp'},new Map())).toEqual(['authored.webp']);
  });
});

describe('offers in the full menu', () => {
  const active: OfferSnapshot = { ...snapshot, discounts: [
    { id: 'lunch', dish_id: 'dish', title: 'Lunch price', amount: 150, original: 900, price: 750 },
  ] };
  const inMenu = { layout: 'grid' as const, renderDish: (item: MenuItem) =>
    <article key={item.id} data-standard-dish-card="">{item.name}</article> };
  it('uses the same responsive grid and passes verified discounts to the regular dish-card renderer', () => {
    const html = renderToStaticMarkup(<MenuOffers snapshot={active} dishes={[dish, {...dish, id: 'expired'}]} inMenu={inMenu} {...actions} />);
    expect(html).toContain('id="menu-inline-offers-heading"');
    expect(html).toContain('grid-cols-2');
    expect(html.match(/data-standard-dish-card/g)).toHaveLength(1);
    expect(html).toContain('Tandoori platter');
  });
  it('does not show an empty heading or stale deal in the full menu', () => {
    for (const current of [null, snapshot, active]) {
      const items = current === active ? [{...dish, is_available: false}] : [dish];
      expect(renderToStaticMarkup(<MenuOffers snapshot={current} dishes={items} inMenu={inMenu} {...actions} />)).toBe('');
    }
  });
});

it('makes the current offer price stronger and renders bundle quantities separately from names', () => {
  const html = renderToStaticMarkup(<DisplayOfferPrice price={750} offer={dish.offer} prominent />);
  expect(html).toMatch(/<del[^>]*>.*900.*<\/del>.*font-extrabold[^>]*>.*750/);
  const bundle = renderToStaticMarkup(<BundleContents contents={[{name:'Chicken Biryani',quantity:1},{name:'Fermented Lemonade',quantity:2}]} showHeading />);
  expect(bundle).toContain('Included in this offer');
  expect(bundle).toContain('Chicken Biryani');
  expect(bundle).toContain('Fermented Lemonade');
  expect(bundle).toContain('2 included');
  expect(bundle).not.toContain('×');
});

it('keeps the first photo large, caps the collage at three, and still lists all five dishes', () => {
  const more = Array.from({length:5},(_,i)=>({...dish,id:`item-${i}`,name:`Dish ${i}`,poster_path:`dish-${i}.webp`}));
  const bundle = {id:'five',title:'Share platter',price:800,original:1000,separate:1000,poster_path:null,
    contents:more.map(item=>({id:String(item.id),name:item.name,quantity:2}))};
  const html=renderToStaticMarkup(<MenuOffers snapshot={{...snapshot,bundles:[bundle]}} dishes={more} {...actions}/>);
  expect(html.match(/src="\/test-media\//g)).toHaveLength(3);
  expect(html).toContain('data-photo-count="3"');
  expect(html).toContain('row-span-2');
  expect(html).toMatch(/<details[^>]*><summary[^>]*>.*Included in this offer.*<bdi[^>]*>5<\/bdi>/);
  expect(html).not.toContain('<details open');
  expect(html).toContain('Dish 4');
  expect(html).not.toContain('dish-4.webp');
});

it('counts a dish without a photo without adding an empty tile', () => {
  const items=[{...dish,poster_path:'hero.webp'},{...dish,id:'missing',name:'No-photo side'}];
  const bundle={id:'two',title:'Plate with side',price:70,original:100,separate:100,poster_path:null,
    contents:items.map(item=>({id:String(item.id),name:item.name,quantity:1}))};
  const html=renderToStaticMarkup(<MenuOffers snapshot={{...snapshot,bundles:[bundle]}} dishes={items} {...actions}/>);
  expect(html).toContain('data-photo-count="1"');
  expect(html).toMatch(/<summary[^>]*>.*Included in this offer.*<bdi[^>]*>2<\/bdi>/);
  expect(html).not.toContain('data-photo-placeholder');
  expect(html).toContain('No-photo side');
});
