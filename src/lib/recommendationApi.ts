import { supabase } from './supabase';
import type { RecommendationPlan } from './recommendations';

export async function fetchMenuRecommendations(code: string): Promise<RecommendationPlan | null> {
  if (!supabase || code.toLowerCase() === 'demo') return null;
  try {
    const { data, error } = await supabase.rpc('get_menu_recommendations', { p_code: code });
    return !error && data && Array.isArray(data.links) && Array.isArray(data.featured) ? data : null;
  } catch {
    return null;
  }
}
