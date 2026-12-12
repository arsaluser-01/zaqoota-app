import type { MenuItem, OfferPresentation } from '../types/menu';

export type DishDiscount = { id: string; dish_id: string; title: string; kind?: 'percent' | 'fixed'; amount?: number; original: number; price: number };
export type BundleOffer = {
  id: string; title: string; badge?: string | null; original: number; separate: number; price: number; poster_path: string | null;
  contents: NonNullable<OfferPresentation['contents']>;
};
export type OfferSnapshot = {
  as_of: string; refresh_at: string | null; discounts: DishDiscount[]; bundles: BundleOffer[];
};
export type OfferKind = 'percent' | 'fixed' | 'bundle';
export type OfferForm = {
  title: string; badge: string; kind: OfferKind; amount: string; timezone: string; start_local: string; end_local: string;
  daily_from: string; daily_until: string; enabled: boolean; components: { id: string; quantity: number; size_choice_id?: string }[];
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

type QuoteDish = Pick<MenuItem, 'id' | 'name' | 'price' | 'is_archived' | 'is_available' | 'order_options'>;

export function bundleSizeChoices(dish?: Pick<QuoteDish, 'order_options'>) {
  const group = dish?.order_options?.find(group => group.kind === 'size' && group.is_available);
  return group ? group.choices.filter(choice => choice.is_available) : null;
}

export function bundleComponentName(dish: QuoteDish, part: OfferForm['components'][number]) {
  const choice = bundleSizeChoices(dish)?.find(choice => choice.id === part.size_choice_id);
  return choice ? `${dish.name} (${choice.name})` : dish.name;
}

export function quoteOfferComponents(parts: OfferForm['components'], dishes: QuoteDish[], discounts: DishDiscount[] = [], forBundle = false) {
  const byId = new Map(dishes.map(dish => [String(dish.id), dish]));
  const byDiscount = new Map(discounts.map(discount => [discount.dish_id, discount]));
  let regular = 0, separate = 0;
  let missing = false;
  const unavailable: string[] = [];
  const missingSizes: string[] = [];
  const requiredExtras: string[] = [];
  for (const part of parts) {
    const dish = byId.get(part.id);
    if (!dish || dish.is_archived || !Number.isInteger(part.quantity) || part.quantity < 1 || part.quantity > 20) {
      missing = true;
      continue;
    }
    if (dish.is_available === false) unavailable.push(dish.name);
    const sizes = forBundle ? bundleSizeChoices(dish) : null;
    const size = sizes?.find(choice => choice.id === part.size_choice_id);
    if (forBundle && ((sizes !== null && (!size || size.price_override == null || !Number.isFinite(size.price_override))) ||
        (sizes === null && part.size_choice_id))) missingSizes.push(dish.name);
    if (forBundle && dish.order_options?.some(group => group.kind === 'modifier' && group.is_available && group.required)) {
      requiredExtras.push(dish.name);
    }
    const price = toMinor(size?.price_override ?? dish.price);
    const deal = byDiscount.get(part.id);
    let separatePrice = price;
    if (deal && toMinor(deal.original) === toMinor(dish.price)) {
      if (!size) separatePrice = toMinor(deal.price);
      else if (deal.kind === 'percent' && deal.amount !== undefined) {
        separatePrice = Math.round(price * (10000 - toMinor(deal.amount)) / 10000);
      } else if (deal.kind === 'fixed' && deal.amount !== undefined) {
        separatePrice = Math.max(0, price - toMinor(deal.amount));
      }
    }
    regular += price * part.quantity;
    separate += separatePrice * part.quantity;
  }
  return { regular, separate, missing, unavailable, missingSizes, requiredExtras };
}
