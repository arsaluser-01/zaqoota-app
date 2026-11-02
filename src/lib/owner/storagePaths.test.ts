import { describe, expect, it } from 'vitest';
import { createAssetPath, normalizeStoragePath } from './storagePaths';

describe('storage paths', () => {
  it('creates distinct restaurant/item-scoped paths', () => {
    const a = createAssetPath('restaurant-a', 'dish-a', 'GLB', 'Dinner dish');
    expect(a).toMatch(/^restaurant-a\/dish-a\/Dinner_dish_[\da-f-]+\.glb$/);
    expect(createAssetPath('restaurant-a', 'dish-a', 'glb', 'Dinner dish')).not.toBe(a);
  });
  it('supports branding assets without an item segment', () => {
    expect(createAssetPath('restaurant-a', null, 'png', 'logo')).toMatch(/^restaurant-a\/logo_[\da-f-]+\.png$/);
  });
  it.each(['../other', 'a/b', '', 'a\\b'])('rejects invalid tenant/item segments: %s', (segment) => {
    expect(() => createAssetPath(segment, 'dish-a', 'jpg')).toThrow();
    expect(() => createAssetPath('restaurant-a', segment, 'jpg')).toThrow();
  });
  it('normalizes leading slash and bucket prefixes in the correct order', () => {
    expect(normalizeStoragePath('/item-photos/restaurant-a/dish-a/a.jpg', 'item-photos'))
      .toBe('restaurant-a/dish-a/a.jpg');
  });
  it.each(['../other/a.jpg', 'a//b.jpg', 'https://example.com/a.jpg', 'a.jpg?token=secret', 'posters/a/b.jpg'])
    ('rejects unsafe paths and cross-bucket references: %s', (path) => {
      expect(() => normalizeStoragePath(path, 'item-photos')).toThrow();
    });
});
