import { describe, expect, it } from 'vitest';
import { readingCategory, menuReadingLine, menuOffersReadingId, type MenuReadingSection } from './useMenuCategoryNavigation';
describe('reading position for the menu category rail', () => {
 const sections=[{id:'starter',top:12},{id:'main',top:98},{id:'drinks',top:200}];
 it('only highlights headings at or above the sticky reading line', () => {
   expect(readingCategory(sections,97)).toBe('starter');
   expect(readingCategory(sections,98)).toBe('main');
   expect(readingCategory(sections,260)).toBe('drinks');
 });
 it('keeps the first category before scrolling and doesn’t select absent sections', () => {
   expect(readingCategory(sections,-5)).toBe('starter');
   expect(readingCategory([],98)).toBeUndefined();
 });
});

it('keeps All active before the first visible heading when requested', () => {
  expect(readingCategory([{ id: 'starters', top: 200 }], 100, '')).toBe('');
  expect(readingCategory([{ id: 'starters', top: 100 }], 100, '')).toBe('starters');
});

it('tracks Offers as its own reading section between All and the first venue category', () => {
  const sections: { id: MenuReadingSection; top: number }[] = [{ id: menuOffersReadingId, top: 180 }, { id: 'starters', top: 500 }];
  expect(readingCategory(sections, 150, '')).toBe('');
  expect(readingCategory(sections, 220, '')).toBe(menuOffersReadingId);
  expect(readingCategory(sections, 520, '')).toBe('starters');
});

it('moves the reading line down the screen so the last short category is reached', () => {
  expect(menuReadingLine(80, 880, 0, 1500)).toBe(80);
  expect(menuReadingLine(80, 880, 600, 1500)).toBe(280);
  expect(menuReadingLine(80, 880, 1500, 1500)).toBe(880);
  // A page that cannot scroll, or barely scrolls, still starts at the top.
  expect(menuReadingLine(80, 880, 0, 0)).toBe(80);
  expect(menuReadingLine(80, 880, 0, 40)).toBe(80);
  for (let y = 1; y <= 1500; y++) expect(menuReadingLine(80, 880, y, 1500)).toBeGreaterThanOrEqual(menuReadingLine(80, 880, y - 1, 1500));
});
