import { restaurantIdValid } from './adminNavigation';
import { operatorReport, withOperatorCheckTimeout } from './operator';

const arStates = ['off','unlinked','approved'] as const;
export const catalogPageSize = 25;
type Row = {
  id: string; name: string; name_ur: string | null; description: string | null; description_ur: string | null;
  price: number; has_poster: boolean; photo_count: number; ar: typeof arStates[number];
};
export type CatalogReport = { published: boolean; total: number; public_code: string; currency: string; rows: Row[] };
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const nullableText = (v: unknown): v is string | null => v === null || typeof v === 'string';

export function parseCatalogReview(data: unknown, restaurant: string, offset: number): CatalogReport {
  const incomplete = () => Error('The catalog review returned incomplete data.');
  if (!object(data) || typeof data.restaurant_id !== 'string' || data.restaurant_id.toLowerCase() !== restaurant.toLowerCase() ||
    typeof data.published !== 'boolean' || !count(data.total) || !Array.isArray(data.rows) ||
    data.rows.length !== Math.min(catalogPageSize, Math.max(0, data.total - offset))) throw incomplete();
  if (!data.published) {
    if (data.total !== 0) throw incomplete();
    return { published:false, total:0, rows:[], public_code:'', currency:'' };
  }
  if (typeof data.public_code !== 'string' || !data.public_code.trim() || !nullableText(data.currency)) throw incomplete();
  const seen = new Set<string>();
  const rows = data.rows.map((v: unknown): Row => {
    if (!object(v) || typeof v.id !== 'string' || !restaurantIdValid(v.id) || seen.has(v.id.toLowerCase()) ||
      typeof v.name !== 'string' || !v.name.trim() || !nullableText(v.name_ur) || !nullableText(v.description) ||
      !nullableText(v.description_ur) || typeof v.price !== 'number' || !Number.isFinite(v.price) || v.price < 0 ||
      typeof v.has_poster !== 'boolean' || !count(v.photo_count) ||
      !(arStates as readonly unknown[]).includes(v.ar)) throw incomplete();
    seen.add(v.id.toLowerCase());
    return {id:v.id, name:v.name, name_ur:v.name_ur, description:v.description, description_ur:v.description_ur,
      price:v.price, has_poster:v.has_poster, photo_count:v.photo_count, ar:v.ar as Row['ar']};
  });
  return { published:true, total:data.total, rows, public_code:data.public_code, currency:data.currency ?? '' };
}

export async function readCatalogReview(client: Parameters<typeof operatorReport>[0], restaurant: string, search: string, offset: number) {
  return parseCatalogReview(await withOperatorCheckTimeout(() => operatorReport(client, 'get_operator_catalog_review', {
    p_restaurant:restaurant, p_search:search, p_offset:offset,
  })),restaurant,offset);
}
