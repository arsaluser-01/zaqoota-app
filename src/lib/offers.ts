import type { MenuItem } from '../types/menu';

export type DishDiscount = { id: string; dish_id: string; title: string; kind?: 'percent' | 'fixed'; amount?: number; original: number; price: number };
export type BundleOffer = {
  id: string; title: string; badge?: string | null; original: number; separate: number; price: number; poster_path: string | null;
  contents: { id?: string; name: string; quantity: number }[];
};
export type OfferSnapshot = {
  as_of: string; refresh_at: string | null; discounts: DishDiscount[]; bundles: BundleOffer[];
};
export type OfferKind = 'percent' | 'fixed' | 'bundle';
export type OfferForm = {
  title: string; badge: string; kind: OfferKind; amount: string; timezone: string; start_local: string; end_local: string;
  daily_from: string; daily_until: string; enabled: boolean; components: { id: string; quantity: number }[];
};
export type OwnerOffer = Omit<OfferForm, 'amount'> & { id: string; amount: number; archived: boolean; status: string };

export function toMinor(amount: number) {
  const scaled = amount * 100;
  return Math.round(scaled + Math.abs(scaled) * Number.EPSILON);
}

export function estimateOfferPrice(originalMinor: number, kind: OfferKind, amount: number) {
  const value = toMinor(amount);
  if (!Number.isFinite(amount) || value <= 0 || (kind === 'percent' && value > 10000) ||
    (kind === 'fixed' && value > originalMinor)) return null;
  const price = kind === 'percent' ? Math.round(originalMinor * (10000 - value) / 10000)
    : kind === 'fixed' ? originalMinor - value : value;
  return price < originalMinor ? price : null;
}

export function pricedDishes(items: MenuItem[], snapshot: OfferSnapshot | null) {
  const discounts = new Map(snapshot?.discounts.map(deal => [deal.dish_id, deal]));
  return items.filter(item => !item.is_archived && item.is_available !== false).map(item => {
    const currentPrice = toMinor(item.price) / 100;
    const discount = discounts.get(String(item.id));
    if (!discount || currentPrice !== discount.original || discount.price < 0 || discount.price >= discount.original) {
      return currentPrice === item.price ? item : { ...item, price: currentPrice };
    }
    return { ...item, price: discount.price, offer: { original: discount.original, title: discount.title, kind: discount.kind, amount: discount.amount } };
  });
}

export function bundleCartItem(bundle: BundleOffer): MenuItem {
  return {
    id: 'bundle:' + bundle.id, category_id: '', name: bundle.title, description: '',
    price: bundle.price, poster_path: bundle.poster_path, glb_path: null, usdz_path: null,
    offer: { original: bundle.separate, title: bundle.title, contents: bundle.contents },
  };
}

export function snapshotDelay(snapshot: OfferSnapshot | null) {
  return snapshot?.refresh_at ? Date.parse(snapshot.refresh_at) - Date.parse(snapshot.as_of) : null;
}

export function offerSavings(againstMinor: number, priceMinor: number) {
  if (!Number.isSafeInteger(againstMinor) || !Number.isSafeInteger(priceMinor) || priceMinor < 0 || priceMinor >= againstMinor) return null;
  const minor = againstMinor - priceMinor;
  // Round down to avoid advertising more than the actual saving.
  return { minor, percent: Math.floor((minor / againstMinor) * 1000) / 10 };
}

type QuoteDish = Pick<MenuItem, 'id' | 'name' | 'price' | 'is_archived' | 'is_available'>;

export function quoteOfferComponents(parts: OfferForm['components'], dishes: QuoteDish[], discounts: DishDiscount[] = []) {
  const byId = new Map(dishes.map(dish => [String(dish.id), dish]));
  const byDiscount = new Map(discounts.map(discount => [discount.dish_id, discount]));
  let regular = 0, separate = 0;
  let missing = false;
  const unavailable: string[] = [];
  for (const part of parts) {
    const dish = byId.get(part.id);
    if (!dish || dish.is_archived || !Number.isInteger(part.quantity) || part.quantity < 1 || part.quantity > 20) {
      missing = true;
      continue;
    }
    if (dish.is_available === false) unavailable.push(dish.name);
    const price = toMinor(dish.price);
    const deal = byDiscount.get(part.id);
    const separatePrice = deal && toMinor(deal.original) === price ? toMinor(deal.price) : price;
    regular += price * part.quantity;
    separate += separatePrice * part.quantity;
  }
  return { regular, separate, missing, unavailable };
}
