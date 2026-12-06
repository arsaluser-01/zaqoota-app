import { supabase } from './supabase';
import type { RecommendationPlan, Target } from './recommendations';
import type { RouteInfo } from './routes';

export function shouldLoadMenuRecommendations(
  { code, type }: Pick<RouteInfo, 'code' | 'type'>, loadedMenuCode: string, cartOpen: boolean, resolvedCode?: string,
): boolean {
  if (!code || code.toLowerCase() === 'demo' || loadedMenuCode !== code || resolvedCode === code) return false;
  return type === 'dish' || (type === 'menu' && cartOpen);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
function isTarget(value: unknown): value is Target {
  return record(value) && (value.kind === 'dish' || value.kind === 'category') && isId(value.id);
}
function isRecommendationPlan(value: unknown): value is RecommendationPlan {
  return record(value) &&
    Array.isArray(value.links) && value.links.every(link => record(link) && isTarget(link.from) && isTarget(link.to)) &&
    Array.isArray(value.featured) && value.featured.every(isTarget) &&
    (value.allowed === undefined || value.allowed === null || (Array.isArray(value.allowed) && value.allowed.every(isId)));
}

export async function fetchMenuRecommendations(code: string): Promise<RecommendationPlan | null | undefined> {
  if (!supabase || code.toLowerCase() === 'demo') return null;
  try {
    const { data, error } = await supabase.rpc('get_menu_recommendations', { p_code: code });
    // A confirmed null means there is no published plan. Leave failures unresolved
    // so reopening the cart or dish can retry without polling the server.
    if (error) return undefined;
    if (data === null) return null;
    return isRecommendationPlan(data) ? data : undefined;
  } catch {
    return undefined;
  }
}
