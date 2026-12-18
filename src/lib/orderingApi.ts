import { supabase } from './supabase';
import { defaultOrdering, getActiveOrdering, type OrderingSettings } from './whatsappOrder';

export async function fetchPublicOrdering(code: string, options: { throwOnError?: boolean; signal?: AbortSignal } = {}) {
  if (!supabase || code.toLowerCase() === 'demo') return null;
  const query = supabase.rpc('get_public_whatsapp_ordering', { p_code: code });
  const { data, error } = await (options.signal ? query.abortSignal(options.signal) : query);
  if (error) {
    if (options.throwOnError) throw new Error('Could not load order options. Your selection is still here.');
    return null;
  }
  return getActiveOrdering(data);
}

export async function fetchOwnerOrdering(restaurantId: string): Promise<OrderingSettings> {
  if (!supabase) throw new Error('Ordering settings are unavailable.');
  const { data, error } = await supabase.rpc('get_owner_whatsapp_ordering', { p_restaurant: restaurantId });
  if (error) throw new Error('Could not load ordering settings.');
  return data ?? defaultOrdering;
}

export async function saveOwnerOrdering(restaurantId: string, settings: OrderingSettings) {
  if (!supabase) throw new Error('Ordering settings are unavailable.');
  const { error } = await supabase.rpc('set_owner_whatsapp_ordering', {
    p_restaurant: restaurantId, p_enabled: settings.enabled, p_phone: settings.phone, p_modes: settings.modes,
  });
  if (error) throw new Error('Could not save ordering settings.');
}
