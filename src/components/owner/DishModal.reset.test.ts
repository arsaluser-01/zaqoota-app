import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('does not reset an open dish form when the menu reloads', () => {
  const source = readFileSync(new URL('./DishModal.tsx', import.meta.url), 'utf8');
  const resets = source.match(/setModelUploadSuccess\(null\);[\s\S]*?\}, \[([^\]]*)\]\);/)?.[1].split(', ');
  expect(resets).toEqual(['initialItem', 'defaultCategoryId', 'isOpen', 'restaurantId']);
});
