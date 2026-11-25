import { fetchPublicMenu, supabase } from './supabase';
import { pricedDishes, type OfferSnapshot } from './offers';

export async function fetchPricedMenu(code: string) {
  const [menu, offers] = await Promise.all([
    fetchPublicMenu(code),
    supabase && code.toLowerCase() !== 'demo'
      ? supabase.rpc('get_menu_offers', { p_code: code })
      : Promise.resolve({ data: null, error: null }),
  ]);
  const snapshot: OfferSnapshot | null = offers.data && Array.isArray(offers.data.discounts) &&
    Array.isArray(offers.data.bundles) ? offers.data : null;
  return { ...menu, data: menu.data && { ...menu.data, items: pricedDishes(menu.data.items, snapshot) }, snapshot };
}
