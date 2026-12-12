export const guestPalettes = [
  { id: 'olive', name: 'Olive & Ivory', urdu: 'زیتونی اور آئیوری' },
  { id: 'lantern', name: 'Lantern Green', urdu: 'لالٹین سبز' },
  { id: 'clay', name: 'Ember Clay', urdu: 'انگارہ اور مٹی' },
  { id: 'blue', name: 'Coastal Ink', urdu: 'ساحلی نیلا' },
  { id: 'plum', name: 'Plum Night', urdu: 'جامنی رات' },
] as const;

export type GuestPalette = typeof guestPalettes[number]['id'];
const key = 'foodlantern:guest-palette';

export function parseGuestPalette(value: string | null): GuestPalette {
  return guestPalettes.find(palette => palette.id === value)?.id ?? 'olive';
}

export function readGuestPalette(): GuestPalette {
  try { return parseGuestPalette(window.localStorage.getItem(key)); }
  catch { return 'olive'; }
}

export function storeGuestPalette(palette: GuestPalette): void {
  try { window.localStorage.setItem(key, palette); }
  catch { /* The preference still works in this tab without storage. */ }
}
