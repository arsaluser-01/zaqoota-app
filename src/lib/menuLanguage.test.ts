import { describe, expect, it } from 'vitest';
import type { PublicMenuResponse } from '../types/menu';
import { hasUrduMenuText, localizeMenu, menuTextAttributes } from './menuLanguage';

const menu: PublicMenuResponse = {
  restaurant: { name: 'Test Kitchen', logo_path: null, currency: 'PKR' },
  categories: [{ id: 'cat', name: 'Mains', name_ur: 'کھانے' }],
  items: [{
    id: 'dish', category_id: 'cat', name: 'Rice', description: 'With vegetables',
    name_ur: ' چاول ', description_ur: '   ', price: 450, poster_path: null,
    glb_path: '/dish.glb', usdz_path: null,
    order_options: [{ id: 'size', name: 'Portion', name_ur: 'حصہ', kind: 'size', required: true, min_select: 1, max_select: 1, is_available: true,
      choices: [{ id: 'half', name: 'Half', name_ur: 'آدھا', is_available: true, price_override: 250 }] }],
  }],
};

describe('public menu language', () => {
  it('uses translated text without changing identity, prices, media, or the source menu', () => {
    const urdu = localizeMenu(menu, 'ur');
    expect(urdu.categories[0]).toMatchObject({ id: 'cat', name: 'کھانے' });
    expect(urdu.items[0]).toMatchObject({
      id: 'dish', category_id: 'cat', name: 'چاول', description: 'With vegetables',
      price: 450, glb_path: '/dish.glb',
      order_options: [{ id: 'size', name: 'حصہ', name_ur: 'حصہ', kind: 'size', required: true, min_select: 1, max_select: 1, is_available: true,
        choices: [{ id: 'half', name: 'آدھا', name_ur: 'آدھا', is_available: true, price_override: 250 }] }],
    });
    expect(menu.items[0].name).toBe('Rice');
    expect(localizeMenu(menu, 'original')).toBe(menu);
  });

  it('marks only rendered Urdu translations as Urdu and right to left', () => {
    const localized = localizeMenu(menu, 'ur');
    const { name, name_ur, description, description_ur } = localized.items[0];
    expect(menuTextAttributes(name, name_ur)).toEqual({ dir: 'rtl', lang: 'ur' });
    expect(menuTextAttributes(description, description_ur)).toEqual({ dir: 'auto' });
    expect(menuTextAttributes(menu.items[0].name, name_ur)).toEqual({ dir: 'auto' });
    expect(menuTextAttributes('Lassi', 'Lassi')).toEqual({ dir: 'auto' });
    expect(menuTextAttributes(undefined, undefined)).toEqual({ dir: 'auto' });
  });

  it('hides the language selector for missing or blank translations', () => {
    expect(hasUrduMenuText(menu)).toBe(true);
    expect(hasUrduMenuText({
      ...menu, categories: [{ id: 'cat', name: 'Mains' }],
      items: [{ ...menu.items[0], name_ur: null, description_ur: ' ', order_options: [] }],
    })).toBe(false);
  });
});
