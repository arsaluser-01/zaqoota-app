import { supabase } from './supabase';
import type { RecommendationPlan } from './recommendations';
import type { RouteInfo } from './routes';

export function shouldLoadMenuRecommendations(
  { code, type }: Pick<RouteInfo, 'code' | 'type'>, loadedMenuCode: string, cartOpen: boolean, resolvedCode?: string,
): boolean {
  if (!code || code.toLowerCase() === 'demo' || loadedMenuCode !== code || resolvedCode === code) return false;
  return type === 'dish' || (type === 'menu' && cartOpen);
}

export async function fetchMenuRecommendations(code: string): Promise<RecommendationPlan | null | undefined> {
  if (!supabase || code.toLowerCase() === 'demo') return null;
  try {
    const { data, error } = await supabase.rpc('get_menu_recommendations', { p_code: code });
    // A confirmed null means there is no published plan. Leave failures unresolved
    // so reopening the cart or dish can retry without polling the server.
    if (error) return undefined;
    if (data === null) return null;
    return data && Array.isArray(data.links) && Array.isArray(data.featured) ? data : undefined;
  } catch {
    return undefined;
  }
}
