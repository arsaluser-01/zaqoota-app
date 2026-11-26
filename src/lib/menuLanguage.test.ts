import { describe, expect, it } from 'vitest';
import type { PublicMenuResponse } from '../types/menu';
import { hasUrduMenuText, localizeMenu } from './menuLanguage';

const menu: PublicMenuResponse = {
  restaurant: { name: 'Test Kitchen', logo_path: null, currency: 'PKR' },
  categories: [{ id: 'cat', name: 'Mains', name_ur: 'کھانے' }],
  items: [{
    id: 'dish', category_id: 'cat', name: 'Rice', description: 'With vegetables',
    name_ur: ' چاول ', description_ur: '   ', price: 450, poster_path: null,
    glb_path: '/dish.glb', usdz_path: null,
  }],
};

describe('public menu language', () => {
  it('uses translated text without changing identity, prices, media, or the source menu', () => {
    const urdu = localizeMenu(menu, 'ur');
    expect(urdu.categories[0]).toMatchObject({ id: 'cat', name: 'کھانے' });
    expect(urdu.items[0]).toMatchObject({
      id: 'dish', category_id: 'cat', name: 'چاول', description: 'With vegetables',
      price: 450, glb_path: '/dish.glb',
    });
    expect(menu.items[0].name).toBe('Rice');
    expect(localizeMenu(menu, 'original')).toBe(menu);
  });

  it('hides the language selector for missing or blank translations', () => {
    expect(hasUrduMenuText(menu)).toBe(true);
    expect(hasUrduMenuText({
      ...menu, categories: [{ id: 'cat', name: 'Mains' }],
      items: [{ ...menu.items[0], name_ur: null, description_ur: ' ' }],
    })).toBe(false);
  });
});
