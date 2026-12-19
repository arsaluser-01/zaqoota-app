import type { CartItem } from '../types/cart';
import type { MenuItem } from '../types/menu';
import { toMinor } from './offers';
import { cartLineKey, dishDiscountRule, resolveDishOptionPrice } from './dishOptions';

type TableBatchReceipt = { scope: string; session_id: string; id: string; batch_no: number };

/** Use the receipt only until the same batch has a live status in the cart. */
export function unlistedTableBatchNumber(
  receipt: TableBatchReceipt | null,
  scope: string,
  order: { session_id: string; batches: readonly { id: string }[] } | null,
): number | null {
  if (!receipt || receipt.scope !== scope) return null;
  if (order?.session_id === receipt.session_id && order.batches.some(batch => batch.id === receipt.id)) return null;
  return receipt.batch_no;
}

const STORAGE_PREFIX = 'zaqoota_local_cart_';
const TABLE_STORAGE_PREFIX = 'zaqoota_local_table_cart_';

/** Preserve restaurant-only drafts under their original key; never guess which table owns one. */
export function localCartScope(restaurantCode: string, tableId: string | null = null): string {
  const table = tableId?.trim();
  return table ? `${TABLE_STORAGE_PREFIX}${JSON.stringify([restaurantCode, table])}`
    : `${STORAGE_PREFIX}${restaurantCode}`;
}

function cartOrderConfiguration(item: CartItem): string {
  return JSON.stringify([
    String(item.sourceId ?? item.id),
    item.preparationNote?.trim() ?? '',
    Object.entries(item.optionSelections ?? {}).filter(([, choices]) => choices.length > 0)
      .sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
      .map(([group, choices]) => [group, [...choices].sort()]),
  ]);
}

function partitionAcknowledgedCartItems(current: readonly CartItem[], submitted: readonly CartItem[]) {
  const accepted = new Map<string, number>();
  for (const item of submitted) {
    const key = cartOrderConfiguration(item);
    accepted.set(key, (accepted.get(key) ?? 0) + item.quantity);
  }
  const sent: CartItem[] = [];
  const remaining = current.flatMap(item => {
    const key = cartOrderConfiguration(item);
    const used = Math.min(item.quantity, accepted.get(key) ?? 0);
    if (!used) return [item];
    accepted.set(key, (accepted.get(key) ?? 0) - used);
    sent.push(item.quantity === used ? item : { ...item, quantity: used });
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
  return { sent, remaining };
}

/** Track the submitted quantities still present; additions cannot raise this ceiling. */
export function remainingSubmittedCartItems(current: readonly CartItem[], submitted: readonly CartItem[]): CartItem[] {
  return partitionAcknowledgedCartItems(current, submitted).sent;
}

/** Remove acknowledged quantities, not later additions or a different preparation. */
export function removeAcknowledgedCartItems(current: CartItem[], submitted: readonly CartItem[]): CartItem[] {
  const { sent, remaining } = partitionAcknowledgedCartItems(current, submitted);
  return sent.length ? remaining : current;
}

/** Only items returned by the current public menu remain selectable. */
export function reconcileLocalCart(saved: CartItem[], menuItems: MenuItem[], currency: string): { items: CartItem[]; changed: boolean } {
  const current = new Map(menuItems.map(item => [String(item.id), item]));
  const items: CartItem[] = [];
  let changed = false;
  let count = 0;
  let totalMinor = 0;
  for (const previous of saved) {
    const item = current.get(String(previous.sourceId ?? previous.id));
    if (!item || item.is_archived || item.is_available === false || !Number.isSafeInteger(previous.quantity) || previous.quantity <= 0 ||
      !isPrice(item.price)) {
      changed = true;
      continue;
    }
    let price = item.price;
    let offer = item.offer;
    let selectedOptions = undefined;
    let name = item.name;
    const groups = item.order_options ?? [];
    const selections = previous.optionSelections ?? {};
    if (groups.length || Object.keys(selections).length) {
      try {
        // A newly required option must be validated even for a previously plain line.
        const resolved = resolveDishOptionPrice(item.offer?.original ?? item.price, groups, selections, dishDiscountRule(item.offer, item.price));
        price = resolved.unitPrice;
        offer = item.offer ? { ...item.offer, original: resolved.originalUnitPrice } : undefined;
        selectedOptions = resolved.selectedOptions;
        if (selectedOptions.length) name = `${item.name} · ${selectedOptions.map(option => option.choice_name).join(', ')}`;
      } catch {
        changed = true;
        continue;
      }
    }
    const nextCount = count + previous.quantity;
    const nextTotal = totalMinor + toMinor(price) * previous.quantity;
    if (!Number.isSafeInteger(nextCount) || !Number.isSafeInteger(nextTotal)) {
      changed = true;
      continue;
    }
    count = nextCount;
    totalMinor = nextTotal;

    const lineKey = previous.optionSelections ? cartLineKey(item.id, previous.optionSelections) : String(item.id);
    const next = { id: item.id, sourceId: item.id, lineKey, name, price, currency,
      poster_path: item.poster_path, quantity: previous.quantity, optionSelections: previous.optionSelections,
      selectedOptions, ...(offer ? { offer } : {}),
      ...(previous.preparationNote !== undefined ? { preparationNote: previous.preparationNote } : {}) };
    if (String(previous.id) !== String(next.id) || previous.name !== next.name || previous.price !== next.price ||
      (previous.lineKey ?? String(previous.id)) !== next.lineKey ||
      JSON.stringify(previous.optionSelections) !== JSON.stringify(next.optionSelections) ||
      previous.currency !== next.currency || previous.poster_path !== next.poster_path ||
      JSON.stringify(previous.offer) !== JSON.stringify(next.offer)) changed = true;
    items.push(next);
  }
  return { items, changed };
}

/** A replacement bundle cannot carry individual dish choices or instructions. */
export function isLooseBundleItem(item: Pick<CartItem, 'optionSelections' | 'preparationNote'>): boolean {
  return !item.preparationNote?.trim() && !Object.values(item.optionSelections ?? {}).some(ids => ids.length);
}

/** Replace any matching loose bundle ingredients with an explicitly chosen bundle. */
export function applyBundleUpgrade(cart: CartItem[], bundle: MenuItem, currency: string): CartItem[] | null {
  const partsById = new Map<string, { id: string; quantity: number }>();
  for (const part of bundle.offer?.contents ?? []) {
    if (!part.id || !Number.isSafeInteger(part.quantity) || part.quantity <= 0) continue;
    const id = String(part.id);
    const existing = partsById.get(id);
    partsById.set(id, { id, quantity: (existing?.quantity ?? 0) + part.quantity });
  }
  const parts = [...partsById.values()];
  const matching = parts.flatMap(part => {
    const index = cart.findIndex(line => String(line.id) === part.id && isLooseBundleItem(line));
    return index >= 0 ? [{ part, item: cart[index], index }] : [];
  });
  if (!parts.length || matching.length !== parts.length) return null;

  const quantity = Math.min(...matching.map(({ part, item }) => Math.floor(item.quantity / part.quantity)));
  if (!Number.isSafeInteger(quantity) || quantity < 1) return null;

  const consumed = new Map(matching.map(({ part, index }) => [index, part.quantity * quantity]));
  const next = cart.flatMap((item, index) => {
    const remaining = item.quantity - (consumed.get(index) ?? 0);
    return remaining > 0 ? [{ ...item, quantity: remaining }] : [];
  });
  const bundleId = String(bundle.id);
  const existing = next.find(item => (item.lineKey ?? String(item.id)) === bundleId);
  if (existing) return next.map(item => String(item.id) === bundleId
    ? { ...item, lineKey: bundleId, quantity: item.quantity + quantity, price: bundle.price, name: bundle.name, offer: bundle.offer }
    : item);
  return [...next, {
    id: bundle.id, lineKey: bundleId, name: bundle.name, price: bundle.price, currency,
    poster_path: bundle.poster_path, quantity, ...(bundle.offer ? { offer: bundle.offer } : {}),
  }];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isCartId(value: unknown): value is CartItem['id'] {
  return isNonEmptyString(value) || (typeof value === 'number' && Number.isSafeInteger(value));
}

function isQuantity(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isPrice(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && Number.isSafeInteger(toMinor(value));
}

function isSavedOffer(value: unknown): boolean {
  if (!isRecord(value) || typeof value.title !== 'string' || !isPrice(value.original)) return false;
  if (value.kind !== undefined && value.kind !== 'percent' && value.kind !== 'fixed') return false;
  if (value.amount !== undefined && !isPrice(value.amount)) return false;
  return value.contents === undefined || (Array.isArray(value.contents) && value.contents.every(part =>
    isRecord(part) && (part.id === undefined || isNonEmptyString(part.id)) &&
    typeof part.name === 'string' && isQuantity(part.quantity)));
}

function isSavedSelection(value: unknown): boolean {
  return isRecord(value) && Object.entries(value).every(([group, choices]) =>
    isNonEmptyString(group) && Array.isArray(choices) && choices.every(isNonEmptyString) &&
    new Set(choices).size === choices.length);
}

function isSavedSelectedOption(value: unknown): boolean {
  return isRecord(value) && isNonEmptyString(value.group_id) && isNonEmptyString(value.choice_id) &&
    typeof value.group_name === 'string' && typeof value.choice_name === 'string' &&
    isPrice(value.price_adjustment) && (value.price_override == null || isPrice(value.price_override));
}

/** Shape validation only. The current menu remains authoritative for item, option and offer validity. */
function isSavedCartItem(value: unknown): value is CartItem {
  return isRecord(value) && isCartId(value.id) && typeof value.name === 'string' &&
    isNonEmptyString(value.currency) && (value.poster_path === null || typeof value.poster_path === 'string') &&
    isQuantity(value.quantity) && isPrice(value.price) &&
    (value.sourceId === undefined || isCartId(value.sourceId)) &&
    (value.lineKey === undefined || isNonEmptyString(value.lineKey)) &&
    (value.preparationNote === undefined || typeof value.preparationNote === 'string') &&
    (value.optionSelections === undefined || isSavedSelection(value.optionSelections)) &&
    (value.selectedOptions === undefined ||
      (Array.isArray(value.selectedOptions) && value.selectedOptions.every(isSavedSelectedOption))) &&
    (value.offer === undefined || isSavedOffer(value.offer));
}

export function getLocalCart(restaurantCode: string, tableId: string | null = null): CartItem[] {
  if (typeof window === 'undefined' || !restaurantCode) return [];
  try {
    const raw = localStorage.getItem(localCartScope(restaurantCode, tableId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    // Keep storage order, but do not hydrate rows that would overflow a numeric estimate.
    let count = 0;
    let totalMinor = 0;
    return parsed.filter((item): item is CartItem => {
      if (!isSavedCartItem(item)) return false;
      const nextCount = count + item.quantity;
      const nextTotal = totalMinor + toMinor(item.price) * item.quantity;
      if (!Number.isSafeInteger(nextCount) || !Number.isSafeInteger(nextTotal)) return false;
      count = nextCount;
      totalMinor = nextTotal;
      return true;
    });
  } catch {
    return [];
  }
}

export function saveLocalCart(restaurantCode: string, items: CartItem[], tableId: string | null = null): void {
  if (typeof window === 'undefined' || !restaurantCode) return;
  try {
    localStorage.setItem(localCartScope(restaurantCode, tableId), JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalCart(restaurantCode: string, tableId: string | null = null): void {
  if (typeof window === 'undefined' || !restaurantCode) return;
  try {
    localStorage.removeItem(localCartScope(restaurantCode, tableId));
  } catch {
    // Ignore storage quota errors
  }
}

export function calculateCartTotals(items: CartItem[]): { totalCount: number; totalAmount: number } {
  let totalCount = 0;
  let totalMinor = 0;

  for (const item of items) {
    const qty = Math.max(0, item.quantity || 0);
    totalCount += qty;
    totalMinor += qty * (Number.isFinite(item.price) ? toMinor(item.price) : 0);
  }

  return { totalCount, totalAmount: totalMinor / 100 };
}
