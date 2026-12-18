import { customerSupabase } from './supabase';

const favoriteWriteQueues = new Map<string, Promise<void>>();

export type CustomerOrderHistoryEntry = {
  id: string;
  batch_no: number;
  status: 'submitted' | 'confirmed' | 'served';
  created_at: string;
  currency: string | null;
  estimated_total: number;
  lines: { menu_item_id: string | null; offer_id: string | null; name: string; quantity: number; unit_price: number; components: unknown[] }[];
};

export function buildCustomerAuthRedirect(origin: string, restaurantCode: string, table: string | null): string {
  const destination = new URL(`/m/${encodeURIComponent(restaurantCode || 'demo')}`, origin);
  if (!restaurantCode) destination.searchParams.set('customer_return', 'account');
  if (restaurantCode && table) destination.searchParams.set('t', table);
  destination.searchParams.set('customer_auth', '1');
  return destination.href;
}

export async function requestCustomerSignInLink(email: string, redirectTo: string) {
  if (!customerSupabase) throw new Error('Customer accounts are unavailable.');
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Enter a valid email address.');
  const destination = new URL(redirectTo, window.location.origin);
  if (destination.origin !== window.location.origin) throw new Error('The return address is not allowed.');
  const { error } = await customerSupabase.auth.signInWithOtp({
    email: cleanEmail,
    options: { emailRedirectTo: destination.href, shouldCreateUser: true },
  });
  if (error) throw new Error(error.message || 'Could not send the sign-in link.');
}

export async function readCustomerFavorites(restaurantCode: string, expectedUserId?: string): Promise<string[] | null> {
  if (!customerSupabase) return null;
  const { data: { session }, error: sessionError } = await customerSupabase.auth.getSession();
  if (sessionError) throw new Error(sessionError.message);
  if (!session || (expectedUserId && session.user.id !== expectedUserId)) return null;
  const query = customerSupabase.from('customer_favorites').select('menu_item_id').eq('restaurant_code', restaurantCode);
  const { data, error } = await (expectedUserId ? query.eq('user_id', expectedUserId) : query);
  if (error) throw new Error(error.message);
  return [...new Set((data ?? []).map(row => String(row.menu_item_id)))];
}

export async function writeCustomerFavorite(restaurantCode: string, dishId: string | number, saved: boolean, expectedUserId?: string) {
  const client = customerSupabase;
  if (!client) throw new Error('Customer accounts are unavailable.');
  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (sessionError || !session || (expectedUserId && session.user.id !== expectedUserId)) throw new Error('Sign in to sync favorites across devices.');
  const key = `${session.user.id}:${restaurantCode}:${String(dishId)}`;
  const prior = favoriteWriteQueues.get(key) ?? Promise.resolve();
  const write = prior.catch(() => undefined).then(async () => {
    const query = client.from('customer_favorites');
    const result = saved
      ? await query.insert({ user_id: session.user.id, restaurant_code: restaurantCode, menu_item_id: String(dishId) })
      : await query.delete().eq('user_id', session.user.id).eq('restaurant_code', restaurantCode).eq('menu_item_id', String(dishId));
    if (result.error && !(saved && result.error.code === '23505')) throw new Error(result.error.message);
  });
  favoriteWriteQueues.set(key, write);
  try { await write; }
  finally { if (favoriteWriteQueues.get(key) === write) favoriteWriteQueues.delete(key); }
}

export async function readCustomerOrderHistory(restaurantCode: string, expectedUserId?: string): Promise<CustomerOrderHistoryEntry[]> {
  if (!customerSupabase) return [];
  const { data: { session }, error: sessionError } = await customerSupabase.auth.getSession();
  if (sessionError) throw new Error(sessionError.message);
  if (expectedUserId && session?.user.id !== expectedUserId) throw new Error('The customer session changed.');
  if (!session) return [];
  const { data, error } = await customerSupabase.rpc('customer_order_history', { p_code: restaurantCode, p_limit: 20 });
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) throw new Error('Order history was not available.');
  return data as CustomerOrderHistoryEntry[];
}
