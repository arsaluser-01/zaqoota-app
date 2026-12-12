import { describe, expect, it } from 'vitest';
import { guestPalettes, parseGuestPalette } from './guestPalette';

describe('guest menu palette', () => {
  it('offers exactly five distinct locally named palettes', () => {
    expect(guestPalettes.map(p => p.id)).toEqual(['olive', 'lantern', 'clay', 'blue', 'plum']);
    for (const palette of guestPalettes) {
      expect(parseGuestPalette(palette.id)).toBe(palette.id);
      expect(palette.urdu).toMatch(/[\u0600-\u06ff]/);
    }
  });

  it('uses olive for an absent, old or malformed preference', () => {
    for (const invalid of [null, '', 'dark', 'BLUE', 'blue ', '__proto__']) {
      expect(parseGuestPalette(invalid)).toBe('olive');
    }
  });
});
