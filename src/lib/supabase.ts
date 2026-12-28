import { invokePublicMedia } from './publicMedia';
import { recordMenuEvent, recordEngagementEvent, type EngagementEvent } from './eventTracking';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  PublicMenuResponse,
  LogEventType,
  MenuFetchResult,
  MenuItemPhoto,
} from '../types/menu';
import { DEMO_MENU } from './mockMenu';
import { readRecoveryRedirect } from './recovery';
import { getAuthCallbackRouting } from './authCallbackRouting';
import { fetchWithDeadline, REQUEST_TIMEOUT_CODE } from './requestDeadline';

export const initialRecoveryRedirect = readRecoveryRedirect(window.location);

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
const authCallbackRouting = getAuthCallbackRouting(window.location.pathname);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: { detectSessionInUrl: authCallbackRouting.sharedDetectSessionInUrl },
      global: { fetch: fetchWithDeadline },
    })
  : null;

// Customer identity is isolated from the shared owner/staff session. Guests
// keep using the public client; customer links can never replace a staff login.
export const customerSupabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: { storageKey: 'zaqoota.customer.auth', persistSession: true, autoRefreshToken: true,
        detectSessionInUrl: authCallbackRouting.customerDetectSessionInUrl },
      global: { fetch: fetchWithDeadline },
    })
  : null;

/**
 * Builds the restaurant logo URL from the 'branding' bucket
 * or respects an already-specified bucket path / absolute URL.
 */
export function getLogoUrl(logoPath: string | null | undefined): string | null {
  if (!logoPath || logoPath.trim() === '') return null;
  if (logoPath.startsWith('http://') || logoPath.startsWith('https://')) {
    return logoPath;
  }
  const base = supabaseUrl?.replace(/\/+$/, '') || '';
  if (!base) return null;
  const cleanPath = logoPath.replace(/^\/+/, '');
  if (
    cleanPath.startsWith('branding/') ||
    cleanPath.startsWith('posters/') ||
    cleanPath.startsWith('item-photos/') ||
    cleanPath.startsWith('menu-assets/')
  ) {
    return `${base}/storage/v1/object/public/${cleanPath}`;
  }
  return `${base}/storage/v1/object/public/branding/${cleanPath}`;
}

/**
 * Builds the restaurant hero banner/cover image URL from the 'branding' bucket
 * or respects an already-specified bucket path / absolute URL.
 */
export function getCoverUrl(coverPath: string | null | undefined): string | null {
  if (!coverPath || coverPath.trim() === '') return null;
  if (
    coverPath.startsWith('http://') ||
    coverPath.startsWith('https://') ||
    coverPath.startsWith('blob:') ||
    coverPath.startsWith('data:')
  ) {
    return coverPath;
  }
  const base = supabaseUrl?.replace(/\/+$/, '') || '';
  if (!base) return null;
  const cleanPath = coverPath.replace(/^\/+/, '');
  if (
    cleanPath.startsWith('branding/') ||
    cleanPath.startsWith('posters/') ||
    cleanPath.startsWith('menu-assets/')
  ) {
    return `${base}/storage/v1/object/public/${cleanPath}`;
  }
  return `${base}/storage/v1/object/public/branding/${cleanPath}`;
}

/**
 * Builds the promotion banner/card image URL.
 */
export function getPromotionImageUrl(imagePath: string | null | undefined): string | null {
  if (!imagePath || imagePath.trim() === '') return null;
  if (
    imagePath.startsWith('http://') ||
    imagePath.startsWith('https://') ||
    imagePath.startsWith('blob:') ||
    imagePath.startsWith('data:')
  ) {
    return imagePath;
  }
  const base = supabaseUrl?.replace(/\/+$/, '') || '';
  if (!base) return null;
  const cleanPath = imagePath.replace(/^\/+/, '');
  if (
    cleanPath.startsWith('branding/') ||
    cleanPath.startsWith('posters/') ||
    cleanPath.startsWith('menu-assets/')
  ) {
    return `${base}/storage/v1/object/public/${cleanPath}`;
  }
  return `${base}/storage/v1/object/public/branding/${cleanPath}`;
}

/**
 * Builds the cover/poster photo URL strictly from the public 'posters' bucket.
 * Cover photos must always live in the public 'posters' bucket.
 * Returns as-is if already a full URL or blob URL.
 */
export function getPosterUrl(posterPath: string | null | undefined): string | null {
  if (!posterPath || posterPath.trim() === '') return null;
  if (
    posterPath.startsWith('http://') ||
    posterPath.startsWith('https://') ||
    posterPath.startsWith('blob:') ||
    posterPath.startsWith('data:')
  ) {
    return posterPath;
  }
  const base = supabaseUrl?.replace(/\/+$/, '') || '';
  if (!base) return null;
  const cleanPath = posterPath.replace(/^\/+/, '').replace(/^posters\//, '');
  return `${base}/storage/v1/object/public/posters/${cleanPath}`;
}

/**
 * Builds the gallery photo URL for the 'item-photos' bucket.
 * If storagePath is already a complete URL (e.g., signed URL from createSignedUrl or blob URL),
 * returns it as-is.
 * NOTE: If the 'item-photos' bucket is private in Supabase, the public URL endpoint
 * will return 404 until the bucket is updated to public or an authenticated signed URL is used.
 */
export function getItemPhotoUrl(storagePath: string | null | undefined): string | null {
  if (!storagePath || storagePath.trim() === '') return null;
  if (
    storagePath.startsWith('http://') ||
    storagePath.startsWith('https://') ||
    storagePath.startsWith('blob:') ||
    storagePath.startsWith('data:')
  ) {
    return storagePath;
  }
  const base = supabaseUrl?.replace(/\/+$/, '') || '';
  if (!base) return null;
  const cleanPath = storagePath.replace(/^\/+/, '');
  if (cleanPath.startsWith('item-photos/')) {
    return `${base}/storage/v1/object/public/${cleanPath}`;
  }
  if (cleanPath.startsWith('posters/')) {
    return `${base}/storage/v1/object/public/${cleanPath}`;
  }
  return `${base}/storage/v1/object/public/item-photos/${cleanPath}`;
}

/**
 * Generates an authenticated signed URL for a photo in the private 'item-photos' bucket.
 * Uses the authenticated user's session to generate a secure time-limited URL for display.
 */
export async function createItemPhotoSignedUrl(
  storagePath: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  if (!supabase || !storagePath) return null;
  if (
    storagePath.startsWith('http://') ||
    storagePath.startsWith('https://') ||
    storagePath.startsWith('blob:') ||
    storagePath.startsWith('data:')
  ) {
    return storagePath;
  }

  try {
    const cleanPath = storagePath.replace(/^item-photos\//, '').replace(/^\/+/, '');
    const { data, error } = await supabase.storage
      .from('item-photos')
      .createSignedUrl(cleanPath, expiresInSeconds);

    if (error || !data?.signedUrl) {
      return null;
    }
    return data.signedUrl;
  } catch {
    return null;
  }
}

/**
 * Builds the 3D model GLB URL.
 * Rule: VITE_SUPABASE_URL + /storage/v1/object/public/models/ + glb_path
 */
export function getGlbUrl(glbPath: string | null | undefined): string | null {
  if (!glbPath || glbPath.trim() === '') return null;
  if (glbPath.startsWith('http://') || glbPath.startsWith('https://')) {
    return glbPath;
  }
  const base = supabaseUrl?.replace(/\/+$/, '') || '';
  if (!base) return null;
  return `${base}/storage/v1/object/public/models/${glbPath.replace(/^\/+/, '')}`;
}

/**
 * Builds the USDZ model URL for iOS Quick Look.
 * Rule: VITE_SUPABASE_URL + /storage/v1/object/public/models/ + usdz_path
 */
export function getUsdzUrl(usdzPath: string | null | undefined): string | null {
  if (!usdzPath || usdzPath.trim() === '') return null;
  if (usdzPath.startsWith('http://') || usdzPath.startsWith('https://')) {
    return usdzPath;
  }
  const base = supabaseUrl?.replace(/\/+$/, '') || '';
  if (!base) return null;
  return `${base}/storage/v1/object/public/models/${usdzPath.replace(/^\/+/, '')}`;
}

/** Owner-only inspection uses Storage SELECT policies, never a public URL. */
export async function createOwnerModelSignedUrl(path: string): Promise<string | null> {
  if (!supabase || !path || path.includes('..') || /[:\\?#]/.test(path)) return null;
  try {
    const { data, error } = await supabase.storage.from('models').createSignedUrl(path.replace(/^models\//, ''), 900);
    return error ? null : data?.signedUrl ?? null;
  } catch { return null; }
}

/**
 * Fetches the public menu with optional translations.
 * Explicitly separates:
 * - Demo mode (/m/demo only)
 * - 'not_found' (code does not exist)
 * - 'missing_config' (VITE_SUPABASE_* missing)
 * - 'network_error' (offline/connectivity)
 * - 'server_error' (RPC execution or permission issues)
 */
export async function fetchPublicMenu(code: string): Promise<MenuFetchResult> {
  // 1. Explicit demo mode: ONLY '/m/demo' loads sample data
  if (code.toLowerCase() === 'demo') {
    return { data: DEMO_MENU, error: null, errorType: null };
  }

  // 2. All other codes must use real Supabase. Verify configuration:
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: null,
      error: 'Supabase credentials are not configured in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
      errorType: 'missing_config',
    };
  }

  // Check client connectivity if known
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      data: null,
      error: 'You appear to be offline.',
      errorType: 'network_error',
    };
  }

  try {
    const withPlacements = await supabase.rpc('foodlantern_public_menu_with_placements', { p_code: code });
    const translated = withPlacements.error?.code === 'PGRST202'
      ? await supabase.rpc('get_multilingual_menu', { p_code: code })
      : withPlacements;
    const { data, error } = translated.error?.code === 'PGRST202'
      ? await supabase.rpc('get_public_menu', { p_code: code })
      : translated;

    if (error) {
      const msg = (error.message || '').toLowerCase();

      // Network errors
      if (
        error.code === REQUEST_TIMEOUT_CODE ||
        error.name === 'AbortError' || msg.includes('abort') ||
        msg.includes('fetch') ||
        msg.includes('network') ||
        msg.includes('failed to fetch') ||
        msg.includes('connection refused')
      ) {
        return {
          data: null,
          error: 'Network error communicating with the menu service.',
          errorType: 'network_error',
        };
      }

      // Not found indicators
      if (
        msg.includes('not found') ||
        msg.includes('no restaurant') ||
        msg.includes('does not exist') ||
        error.code === 'PGRST116'
      ) {
        return {
          data: null,
          error: 'Menu not found.',
          errorType: 'not_found',
        };
      }

      // Permission / RPC error
      return {
        data: null,
        error: 'Unable to load menu right now.',
        errorType: 'server_error',
      };
    }

    if (!data || !data.restaurant) {
      return {
        data: null,
        error: 'Menu not found.',
        errorType: 'not_found',
      };
    }

    return {
      data: data as PublicMenuResponse,
      error: null,
      errorType: null,
    };
  } catch (err: any) {
    const msg = (err?.message || '').toLowerCase();
    if (
      msg.includes('fetch') ||
      msg.includes('network') ||
      (typeof navigator !== 'undefined' && !navigator.onLine)
    ) {
      return {
        data: null,
        error: 'Network error communicating with the menu service.',
        errorType: 'network_error',
      };
    }

    return {
      data: null,
      error: 'Unable to load menu right now.',
      errorType: 'server_error',
    };
  }
}

/**
 * Logs through the deployed text-table-context log_menu_event RPC.
 * Requirement: Ignore errors silently.
 */
export async function logEvent(
  code: string,
  event: LogEventType,
  table: string | null,
  item: string | number | null = null
): Promise<void> {
  return recordMenuEvent(supabase, code, event, table, item);
}

export async function logEngagement(code:string,event:EngagementEvent,subject:string|number):Promise<void>{
  return recordEngagementEvent(supabase,code,event,subject);
}
/**
 * Fetches gallery photos from 'item_photos' table for a given dish.
 */
export async function fetchDishPublicPhotos(
  itemId: string | number
): Promise<MenuItemPhoto[]> {
  if (!supabase || itemId === 'demo' || String(itemId).startsWith('dish-')) {
    return [];
  }
  try {
    const { data, error } = await supabase
      .from('item_photos')
      .select('id, storage_path, sort_order')
      .eq('item_id', itemId)
      .order('sort_order', { ascending: true });

    if (error || !data) return [];

    // Check if current user has an active session (e.g. restaurant owner or admin)
    // If so, attempt to generate signed URLs so private items load reliably
    const { data: sessionData } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
    const hasSession = Boolean(sessionData?.session);

    const photos: MenuItemPhoto[] = await Promise.all(
      data.map(async (p: any) => {
        let photoUrl: string | null = null;
        if (hasSession) {
          photoUrl = await createItemPhotoSignedUrl(p.storage_path).catch(() => null);
        }
        return {
          id: p.id,
          storage_path: p.storage_path,
          sort_order: p.sort_order,
          url: photoUrl || undefined,
        };
      })
    );

    return photos;
  } catch {
    return [];
  }
}

/**
 * Fetches authorized temporary signed URLs for additional gallery photos
 * from the secure 'public-gallery-urls' Edge Function.
 * Payload: { p_code: string, item_id: string }
 * Response: { photos: [{ id: string, sort_order: number, url: string }] }
 */
export async function fetchPublicGalleryPhotos(
  pCode: string,
  itemId: string | number
): Promise<{ photos: MenuItemPhoto[]; error: string | null }> {
  if (!pCode || !itemId || pCode.toLowerCase() === 'demo' || String(itemId).startsWith('dish-')) {
    return { photos: [], error: null };
  }

  if (!isSupabaseConfigured || !supabase) {
    return { photos: [], error: 'Supabase client is not configured.' };
  }

  try {
    const { data, error } = await invokePublicMedia(supabase, 'public-gallery-urls', pCode, String(itemId));
    if (error || !Array.isArray(data?.photos)) return { photos: [], error: 'Gallery temporarily unavailable. Please try again.' };
    const photos: MenuItemPhoto[] = data.photos.filter((p: any) => p && p.url).map((p: any) => ({ id: p.id, storage_path: p.storage_path || '', sort_order: p.sort_order, url: p.url }));
    photos.sort((a,b) => (a.sort_order ?? 0)-(b.sort_order ?? 0));
    return { photos, error: null };
  } catch { return { photos: [], error: 'Gallery temporarily unavailable. Please try again.' }; }
}
