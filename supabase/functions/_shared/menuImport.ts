export const menuImportLimits = { pages: 4, text: 12000, jpeg: 384000, dimension: 1024, items: 80, output: 6000 };
export type ImportPage = { text: string } | { jpeg: string };
export type ExtractedDish = {
  category: string | null; name: string; description: string | null; price: number | null;
  currency: string | null; dietary: string | null; warning: string | null;
};

const nullableString = { type: ['string', 'null'] };
export const extractionSchema = {
  type: 'object', additionalProperties: false, required: ['items'],
  properties: {
    items: {
      type: 'array', items: {
        type: 'object', additionalProperties: false,
        required: ['category', 'name', 'description', 'price', 'currency', 'dietary', 'warning'],
        properties: {
          category: nullableString, name: { type: 'string' }, description: nullableString,
          price: { type: ['number', 'null'] }, currency: nullableString, dietary: nullableString, warning: nullableString,
        },
      },
    },
  },
};

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid structured data');
  return value as Record<string, unknown>;
}
function optional(value: unknown, max: number): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > max) throw new Error('Invalid extracted text');
  return value.trim() || null;
}
export function parseExtraction(value: unknown): ExtractedDish[] {
  const root = record(value);
  if (Object.keys(root).length !== 1 || !Array.isArray(root.items) || root.items.length > menuImportLimits.items) {
    throw new Error('Invalid extraction size');
  }
  return root.items.map(value => {
    const row = record(value);
    const name = optional(row.name, 120);
    const price = row.price;
    if (Object.keys(row).length !== 7 || !name || (price !== null &&
      (typeof price !== 'number' || !Number.isFinite(price) || price < 0 || price > 10000000 ||
      Math.abs(price * 100 - Math.round(price * 100)) > 0.000001))) throw new Error('Invalid extracted dish');
    return { name, price, category: optional(row.category, 100), description: optional(row.description, 1000),
      currency: optional(row.currency, 12), dietary: optional(row.dietary, 240), warning: optional(row.warning, 320) };
  });
}

function validateJpeg(encoded: string) {
  if (encoded.length > Math.ceil(menuImportLimits.jpeg / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new Error('Invalid JPEG');
  }
  const data = atob(encoded);
  const byte = (offset: number) => data.charCodeAt(offset);
  const readShort = (offset: number) => byte(offset) * 256 + byte(offset + 1);
  if (data.length > menuImportLimits.jpeg || readShort(0) !== 0xffd8 || readShort(data.length - 2) !== 0xffd9) {
    throw new Error('Invalid JPEG');
  }
  for (let pos = 2; pos + 8 < data.length && byte(pos) === 255;) {
    if (byte(pos + 1) === 255) { pos++; continue; }
    const marker = byte(pos + 1);
    const size = readShort(pos + 2);
    if (marker === 0xda || size < 2 || pos + 2 + size > data.length) break;
    if (marker === 0xc0 || marker === 0xc2) {
      const height = readShort(pos + 5), width = readShort(pos + 7);
      if (size >= 8 && Math.min(width, height) > 0 && Math.max(width, height) <= menuImportLimits.dimension) return;
      break;
    }
    pos += size + 2;
  }
  throw new Error('Invalid JPEG dimensions');
}

export function parsePages(value: unknown): ImportPage[] {
  if (!Array.isArray(value) || !value.length || value.length > menuImportLimits.pages) throw new Error('Invalid page count');
  let totalText = 0;
  return value.map(value => {
    const page = record(value);
    if (Object.keys(page).length !== 1) throw new Error('Invalid page');
    if (typeof page.text === 'string' && page.text.trim()) {
      totalText += page.text.length;
      if (totalText > menuImportLimits.text) throw new Error('Menu contains too much text');
      return { text: page.text.trim() };
    }
    if (typeof page.jpeg === 'string') {
      validateJpeg(page.jpeg);
      return { jpeg: page.jpeg };
    }
    throw new Error('Invalid page type');
  });
}

export function normalizedDishName(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function matchingDishNames(rows: { name: string }[], existing: { name: string }[]) {
  const counts = new Map<string, number>();
  for (const row of [...existing, ...rows]) {
    const key = normalizedDishName(row.name);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, count]) => count > 1).map(([name]) => name));
}
