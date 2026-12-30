import { readLoyaltyCardCredential } from './loyaltyCardAccess';
import { orderAccessToken } from './tableOrderAccess';
import type { GuestBill } from '../components/service/CustomerVisitBill';
import { customerSupabase, supabase } from './supabase';
import type { CartItem } from '../types/cart';
import { tableOrderLimitNotice } from './tableOrderLimits';

export type TableOrderLineInput = { id: string; quantity: number; selections?: { group_id: string; choice_ids: string[] }[]; preparation_note?: string };
export type TableOrderLine = {
  id: string;
  menu_item_id: string | null;
  offer_id: string | null;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  currency: string;
  components: { id: string; name: string; name_ur?: string; size_choice_id?: string; quantity: number }[];
  preparation_note?: string | null;
};
export type TableOrderBatch = {
  id: string;
  session_id: string;
  batch_no: number;
  table_key: string;
  status: 'submitted' | 'confirmed' | 'served' | 'cancelled';
  created_at: string;
  confirmed_at: string | null;
  served_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  submitted_by?: string | null;
  submitted_by_name?: string | null;
  currency: string;
  estimated_total: number;
  lines: TableOrderLine[];
};
export type CustomerTableOrder = {
  session_id: string;
  table_key: string;
  session_status: 'open' | 'closed';
  opened_at: string;
  currency: string;
  estimated_total: number;
  batches: TableOrderBatch[];
};

const memoryKeys = new Map<string, Record<string, string>>();
const contextKey = (code: string, table: string) => `${encodeURIComponent(code)}:${encodeURIComponent(table)}`;
const uuid = () => {
  if (!globalThis.crypto?.randomUUID) throw new Error('Secure order tokens are unavailable in this browser.');
  return globalThis.crypto.randomUUID();
};

function loadOrderKeys(context: string): Record<string, string> {
  const inMemory = memoryKeys.get(context);
  if (inMemory) return inMemory;
  let storedKeys: Record<string, string> = {};
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(`zaqoota.order.keys:${context}`) || '{}');
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      storedKeys = Object.fromEntries(Object.entries(stored)
        .filter(([, value]) => typeof value === 'string' && value.length > 0).slice(-10));
    }
  } catch { /* A tab can keep trying safely when browser storage is unavailable. */ }
  memoryKeys.set(context, storedKeys);
  return storedKeys;
}

function persistOrderKeys(context: string, entries: Record<string, string>) {
  memoryKeys.set(context, entries);
  try { sessionStorage.setItem(`zaqoota.order.keys:${context}`, JSON.stringify(entries)); }
  catch { /* Keep the live tab's keys authoritative when its storage cannot be written. */ }
}

function idempotencyKey(code: string, table: string, lines: TableOrderLineInput[]) {
  const context = contextKey(code, table);
  const fingerprint = JSON.stringify(lines);
  const entries = loadOrderKeys(context);
  if (entries[fingerprint]) return entries[fingerprint];
  const key = uuid();
  const next = { ...entries, [fingerprint]: key };
  persistOrderKeys(context, Object.fromEntries(Object.entries(next).slice(-10)));
  return key;
}

export function toTableOrderLines(items: Pick<CartItem, 'id' | 'quantity' | 'sourceId' | 'optionSelections' | 'preparationNote'>[]): TableOrderLineInput[] {
  return items.map(item => ({
    id: String(item.sourceId ?? item.id).replace(/^bundle:/, ''),
    quantity: item.quantity,
    ...(item.preparationNote?.trim() ? { preparation_note: item.preparationNote.trim() } : {}),
    ...(item.optionSelections && Object.values(item.optionSelections).some(ids => ids.length)
      ? { selections: Object.keys(item.optionSelections).sort().filter(groupId => item.optionSelections![groupId].length)
        .map(group_id => ({ group_id, choice_ids: [...item.optionSelections![group_id]].sort() })) }
      : {}),
  }));
}

export async function connectTableOrderSession(code: string, table: string, signal?: AbortSignal) {
  if (!supabase) throw new Error('Table ordering is unavailable.');
  const request = supabase.rpc('connect_table_order_session', {
    p_code: code, p_table: table, p_access_token: orderAccessToken(code, table),
  });
  const { data, error } = await (signal ? request.abortSignal(signal) : request);
  if (error) throw new Error('Could not connect to this table.');
  return data as { status: 'ready' | 'in_use' | 'unavailable'; session_id?: string; table_key?: string };
}

export async function getCustomerTableOrder(code: string, table: string, signal?: AbortSignal): Promise<CustomerTableOrder | null> {
  if (!supabase) return null;
  const request = supabase.rpc('get_customer_table_order', {
    p_code: code, p_table: table, p_access_token: orderAccessToken(code, table),
  });
  const { data, error } = await (signal ? request.abortSignal(signal) : request);
  if (error) throw new Error('Could not refresh your table order.');
  return data as CustomerTableOrder | null;
}

export async function getGuestVisitBill(code: string, table: string, request: boolean, signal: AbortSignal): Promise<GuestBill> {
  if (!supabase) return { status: 'unavailable' };
  const { data, error } = await supabase.rpc('foodlantern_guest_bill', {
    p_code: code, p_table: table, p_access_token: orderAccessToken(code, table), p_request: request,
  }).abortSignal(signal);
  if (error?.code === 'PGRST202') return { status: 'unavailable' }; // app-before-migration safety
  if (error) throw new Error('Could not check your bill.');
  return data as GuestBill;
}

export const orderUnconfirmedMessage = 'We could not confirm your order. It may already be with the restaurant. Tap “Check my order”. It will not be sent twice.';

/** No clear answer: the order may or may not exist. Sending the same selection again is safe. */
export class OrderUnconfirmedError extends Error {
  constructor() { super(orderUnconfirmedMessage); }
}

/** One dish whose price differs from what the guest saw. Index is its place in the sent selection. */
export type OrderPriceChange = { index: number; name: string; previous: number; current: number };

function readPriceChanges(value: unknown, items: SubmittedItem[], expected: number[]): OrderPriceChange[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(entry => {
    const index = Number(entry?.position) - 1;
    const current = entry?.unit_price;
    return items[index] && typeof current === 'number' && Number.isFinite(current) && current >= 0
      ? [{ index, name: items[index].name, previous: expected[index], current }] : [];
  });
}

type SubmittedItem = Pick<CartItem, 'id' | 'name' | 'price' | 'quantity' | 'sourceId' | 'optionSelections'>;

export async function submitTableOrder(
  code: string,
  table: string,
  items: SubmittedItem[],
  { deferAttemptRelease = false, acceptedPrices = [] }: {
    deferAttemptRelease?: boolean;
    /** Prices the restaurant reported and the guest then agreed to. */
    acceptedPrices?: Pick<OrderPriceChange, 'index' | 'current'>[];
  } = {},
) {
  const notice = tableOrderLimitNotice(items);
  if (notice) throw new Error(notice);
  if (!supabase) throw new Error('Table ordering is unavailable.');
  const lines = toTableOrderLines(items);
  // The key ignores prices, so checking a lost order still finds it after a price change.
  const key = idempotencyKey(code, table, lines);
  const expected = items.map((item, index) => acceptedPrices.find(price => price.index === index)?.current ?? item.price);
  const customerSession = customerSupabase ? await currentCustomerSession(customerSupabase) : null;
  const client = customerSession && customerSupabase ? customerSupabase : supabase;
  const orderRpc = customerSession ? 'customer_submit_table_order' : 'submit_table_order';
  const request = {
    p_code: code, p_table: table, p_access_token: orderAccessToken(code, table),
    p_idempotency_key: key, p_lines: lines.map((line, index) => ({ ...line, expected_unit_price: expected[index] })),
  };
  const credential = readLoyaltyCardCredential(code);
  let response = credential
    ? await client!.rpc(`foodlantern_${orderRpc}_with_loyalty`, { ...request, p_loyalty_credential: credential })
    : await client!.rpc(orderRpc, request);
  // A missing RPC cannot have submitted anything. All other errors preserve
  // the same attempt for a deliberate retry, never a second automatic submit.
  if (credential && response.error?.code === 'PGRST202') response = await client!.rpc(orderRpc, request);
  const { data, error } = response;
  // Lost connection (0), time limit (504) and server faults leave the result unknown.
  if (error && (response.status === 0 || response.status >= 500)) throw new OrderUnconfirmedError();
  if (error) throw new Error('The restaurant could not accept this order yet. Refresh prices and try again.');
  const result = data as { status?: unknown; replayed?: unknown; changes?: unknown; batch?: Partial<TableOrderBatch> } | null;
  if (result?.status === 'price_changed') {
    const changes = readPriceChanges(result.changes, items, expected);
    if (!changes.length) throw new Error('The restaurant could not accept this order yet. Refresh prices and try again.');
    return { status: 'price_changed', changes } as const;
  }
  if (result?.status === 'unavailable') return { status: 'unavailable' } as const;
  if (result?.status === 'limited') return { status: 'limited' } as const;
  const batch = result?.batch;
  if (result?.status !== 'submitted' || typeof batch?.id !== 'string' || !batch.id.trim() ||
      typeof batch.batch_no !== 'number' || !Number.isSafeInteger(batch.batch_no) || batch.batch_no < 1 ||
      (batch.status !== 'submitted' && batch.status !== 'confirmed' && batch.status !== 'served' && batch.status !== 'cancelled')) {
    // It may have reached the restaurant. Reuse this attempt's key on retry.
    throw new Error('The restaurant did not confirm receipt. Your selection was kept. Try again to check the same order.');
  }
  // The drawer may have unmounted since sending. Keep the key until that draft
  // handles this receipt, so its exact retry cannot accidentally start a new batch.
  const releaseAttempt = () => clearIdempotencyKey(code, table, lines, key);
  if (!deferAttemptRelease) releaseAttempt();
  return {
    status: 'submitted', replayed: result.replayed === true, batch: batch as TableOrderBatch,
    ...(deferAttemptRelease ? { releaseAttempt } : {}),
  } as const;
}

/** Runs before anything is sent, so a stuck sign-in check can safely say the order was not sent. */
async function currentCustomerSession(client: NonNullable<typeof customerSupabase>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Your order was not sent. Check your connection and try again.')), 8_000);
  });
  try { return (await Promise.race([client.auth.getSession(), expired])).data.session; }
  finally { clearTimeout(timer); }
}

function clearIdempotencyKey(code: string, table: string, lines: TableOrderLineInput[], expectedKey?: string) {
  const fingerprint = JSON.stringify(lines);
  const context = contextKey(code, table);
  const entries = { ...loadOrderKeys(context) };
  if (expectedKey !== undefined && entries[fingerprint] !== expectedKey) return;
  delete entries[fingerprint];
  persistOrderKeys(context, entries);
}

export type StaffTableOrderResult = {
  status: 'submitted' | 'unavailable' | 'limited';
  replayed?: boolean;
  batch?: TableOrderBatch;
};

export async function submitStaffTableOrder(
  restaurant: string,
  table: string,
  items: Pick<CartItem, 'id' | 'quantity' | 'sourceId' | 'optionSelections' | 'preparationNote'>[],
): Promise<{ data: StaffTableOrderResult | null; errorCode?: string }> {
  if (!supabase) return { data: null, errorCode: 'UNAVAILABLE' };
  const context = `staff:${restaurant}`;
  const lines = toTableOrderLines(items);
  const key = idempotencyKey(context, table, lines);
  const accessToken = orderAccessToken(context, table);
  const { data, error } = await supabase.rpc('submit_staff_table_order', {
    p_restaurant: restaurant,
    p_table: table,
    p_access_token: accessToken,
    p_idempotency_key: key,
    p_lines: lines,
  });
  if (error) return { data: null, errorCode: error.code || 'REQUEST_FAILED' };
  const result = data as StaffTableOrderResult | null;
  if (result?.status === 'submitted' && result.batch?.id) clearIdempotencyKey(context, table, lines);
  return { data: result };
}
