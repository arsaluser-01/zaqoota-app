import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { getMenuCopy, MenuLanguageProvider } from './menuCopy';
import { MenuVisitShortcuts } from '../components/MenuVisitShortcuts';
import { DishFavoriteButton } from '../components/DishFavoriteButton';

describe('customer menu interface in Urdu', () => {
  it('localizes menu controls without modifying restaurant names or dish data', () => {
    expect(getMenuCopy('ur')('Search dishes')).toBe('کھانے تلاش کریں');
    expect(getMenuCopy('ur')('Chicken Biryani')).toBe('Chicken Biryani');
    expect(getMenuCopy('ur')('Table {table}', {table: '12'})).toBe('میز 12');
    expect(getMenuCopy('original')('Table {table}', {table: '12'})).toBe('Table 12');
    expect(getMenuCopy('ur')('constructor')).toBe('constructor');
  });

  it('scopes Urdu to the guest menu and keeps English available', () => {
    const content = <><MenuVisitShortcuts rewards feedback /><DishFavoriteButton name="Biryani" pressed={false} onToggle={()=>{}} /></>;
    const urdu = renderToStaticMarkup(<MenuLanguageProvider language="ur">{content}</MenuLanguageProvider>);
    const english = renderToStaticMarkup(content);
    expect(urdu).toContain('انعامات');
    expect(urdu).toContain('رائے دیں');
    expect(urdu).toContain('Biryani پسندیدہ فہرست میں محفوظ کریں');
    expect(english).toContain('Save Biryani to favorites');
    expect(english).toContain('Rewards');
    expect(english).toContain('Feedback');
  });
});
