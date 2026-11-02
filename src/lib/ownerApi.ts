import { reuseSuccessfulUpload } from './owner/uploadRecovery';
import { supabase, getPosterUrl } from './supabase';
import {
  OwnerRestaurant,
  RestaurantMembership,
  OwnerCategory,
  OwnerMenuItem,
  OwnerItemPhoto,
  OwnerDishModel,
  DishFormData,
  OwnerPromotion,
} from '../types/owner';

/**
 * Fetches the restaurants assigned to the logged-in user through restaurant_members.
 * Uses existing RLS policies. No mock fallback.
 */
export async function fetchOwnerMemberships(): Promise<{
  data: { membership: RestaurantMembership; restaurant: OwnerRestaurant }[];
  error: string | null;
}> {
  if (!supabase) {
    return { data: [], error: 'Supabase client is not configured.' };
  }

  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return { data: [], error: 'User is not authenticated.' };
    }

    // Attempt join with restaurants table
    const { data: joinData, error: joinError } = await supabase
      .from('restaurant_members')
      .select(`
        restaurant_id,
        user_id,
        role,
        restaurants (
          id,
          name,
          public_code,
          currency,
          logo_path,
          is_published,
          slogan,
          cover_path,
          branding_mode
        )
      `)
      .eq('user_id', user.id);

    if (!joinError && joinData) {
      const results: { membership: RestaurantMembership; restaurant: OwnerRestaurant }[] = [];
      for (const item of joinData as any[]) {
        if (item.restaurants) {
          results.push({
            membership: {
              restaurant_id: item.restaurant_id,
              user_id: item.user_id,
              role: item.role,
            },
            restaurant: item.restaurants as OwnerRestaurant,
          });
        }
      }
      return { data: results, error: null };
    }

    // Fallback if direct foreign key embed is not permitted in PostgREST schema cache
    const { data: memberList, error: memberError } = await supabase
      .from('restaurant_members')
      .select('restaurant_id, user_id, role')
      .eq('user_id', user.id);

    if (memberError) {
      return { data: [], error: memberError.message };
    }

    if (!memberList || memberList.length === 0) {
      return { data: [], error: null };
    }

    const restaurantIds = memberList.map((m: any) => m.restaurant_id);
    const { data: restaurantsData, error: restError } = await supabase
      .from('restaurants')
      .select('id, name, public_code, currency, logo_path, is_published, slogan, cover_path, branding_mode')
      .in('id', restaurantIds);

    if (restError) {
      return { data: [], error: restError.message };
    }

    const restMap = new Map<string, OwnerRestaurant>();
    for (const r of (restaurantsData as OwnerRestaurant[]) || []) {
      restMap.set(r.id, r);
    }

    const results: { membership: RestaurantMembership; restaurant: OwnerRestaurant }[] = [];
    for (const m of memberList as any[]) {
      const rest = restMap.get(m.restaurant_id);
      if (rest) {
        results.push({
          membership: m,
          restaurant: rest,
        });
      }
    }

    return { data: results, error: null };
  } catch (err: any) {
    return { data: [], error: err?.message || 'Failed to fetch restaurant memberships.' };
  }
}

/**
 * Fetches categories for a given restaurant, ordered by sort_order.
 */
export async function fetchOwnerCategories(
  restaurantId: string
): Promise<{ data: OwnerCategory[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase client not configured.' };

  try {
    const { data, error } = await supabase
      .from('categories')
      .select('id, restaurant_id, name, sort_order')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true });

    if (error) {
      return { data: [], error: error.message };
    }

    return { data: (data as OwnerCategory[]) || [], error: null };
  } catch (err: any) {
    return { data: [], error: err?.message || 'Failed to fetch categories.' };
  }
}

/**
 * Creates a new category for a restaurant.
 */
export async function createCategory(
  restaurantId: string,
  name: string,
  nextSortOrder: number
): Promise<{ data: OwnerCategory | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase client not configured.' };

  const cleanName = name.trim();
  if (!cleanName) return { data: null, error: 'Category name is required.' };

  try {
    const { data, error } = await supabase
      .from('categories')
      .insert({
        restaurant_id: restaurantId,
        name: cleanName,
        sort_order: nextSortOrder,
      })
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data: data as OwnerCategory, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to create category.' };
  }
}

/**
 * Renames an existing category.
 */
export async function updateCategory(
  categoryId: string | number,
  restaurantId: string,
  name: string
): Promise<{ data: OwnerCategory | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase client not configured.' };

  const cleanName = name.trim();
  if (!cleanName) return { data: null, error: 'Category name is required.' };

  try {
    const { data, error } = await supabase
      .from('categories')
      .update({ name: cleanName })
      .eq('id', categoryId)
      .eq('restaurant_id', restaurantId)
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data: data as OwnerCategory, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to rename category.' };
  }
}

/**
 * Deletes an existing category.
 */
export async function deleteCategory(
  categoryId: string | number,
  restaurantId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase client not configured.' };

  try {
    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', categoryId)
      .eq('restaurant_id', restaurantId);

    if (error) return { error: error.message };
    return { error: null };
  } catch (err: any) {
    return { error: err?.message || 'Failed to delete category.' };
  }
}

/**
 * Fetches menu_items for a given restaurant, ordered by sort_order.
 * Uses table 'menu_items'.
 */
export async function fetchOwnerMenuItems(
  restaurantId: string
): Promise<{ data: OwnerMenuItem[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase client not configured.' };

  try {
    const { data, error } = await supabase
      .from('menu_items')
      .select(
        'id, restaurant_id, category_id, name, description, price, is_available, sort_order, poster_path, model_status, active_model_id, ingredients, portion_size, preparation_time_minutes, is_archived'
      )
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true });

    if (error) {
      return { data: [], error: error.message };
    }

    return { data: (data as OwnerMenuItem[]) || [], error: null };
  } catch (err: any) {
    return { data: [], error: err?.message || 'Failed to fetch menu items.' };
  }
}

/**
 * Fetches a single dish from menu_items by id and restaurant_id.
 * Used to reload authoritative database state after saves.
 */
export async function fetchOwnerMenuItemById(
  restaurantId: string,
  itemId: string | number
): Promise<{ data: OwnerMenuItem | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase client not configured.' };

  try {
    const { data, error } = await supabase
      .from('menu_items')
      .select(
        'id, restaurant_id, category_id, name, description, price, is_available, sort_order, poster_path, model_status, active_model_id, ingredients, portion_size, preparation_time_minutes, is_archived'
      )
      .eq('restaurant_id', restaurantId)
      .eq('id', itemId)
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as OwnerMenuItem, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to fetch menu item.' };
  }
}

/**
 * Toggles dish availability (is_available column).
 */
export async function toggleDishAvailability(
  itemId: string | number,
  newAvailable: boolean,
  restaurantId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase client not configured.' };

  try {
    const { error } = await supabase
      .from('menu_items')
      .update({ is_available: newAvailable })
      .eq('id', itemId)
      .eq('restaurant_id', restaurantId);

    if (error) return { error: error.message };
    return { error: null };
  } catch (err: any) {
    return { error: err?.message || 'Failed to update availability.' };
  }
}

/**
 * Normalizes user-inputted ingredients into a clean string array.
 * Splits on commas or newlines, trims each item, and drops blank items.
 * Empty or falsy input returns [].
 */
export function normalizeIngredients(raw: string | string[] | null | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter((item) => item.length > 0);
  }
  if (typeof raw !== 'string') return [];
  return raw
    .split(/[,\n\r]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/**
 * Converts an existing ingredient array (or string) into a newline-separated string
 * suitable for the DishModal textarea.
 */
export function formatIngredientsForInput(ingredients: string[] | string | null | undefined): string {
  if (!ingredients) return '';
  if (Array.isArray(ingredients)) {
    return ingredients
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter((item) => item.length > 0)
      .join('\n');
  }
  if (typeof ingredients === 'string') {
    return ingredients.trim();
  }
  return '';
}

/**
 * Creates a new dish in menu_items.
 */
export async function createMenuItem(
  restaurantId: string,
  dishData: DishFormData,
  nextSortOrder: number
): Promise<{ data: OwnerMenuItem | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase client not configured.' };

  try {
    const ingredientsPayload: string[] = Array.isArray(dishData.ingredients)
      ? normalizeIngredients(dishData.ingredients)
      : (typeof (dishData as any).ingredients === 'string'
          ? normalizeIngredients((dishData as any).ingredients)
          : []);

    const { data, error } = await supabase
      .from('menu_items')
      .insert({
        restaurant_id: restaurantId,
        category_id: dishData.category_id,
        name: dishData.name.trim(),
        description: dishData.description.trim() || null,
        price: dishData.price,
        ingredients: ingredientsPayload,
        portion_size: dishData.portion_size?.trim() || null,
        preparation_time_minutes:
          typeof dishData.preparation_time_minutes === 'number' && dishData.preparation_time_minutes > 0
            ? dishData.preparation_time_minutes
            : null,
        is_archived: Boolean(dishData.is_archived),
        is_available: true,
        sort_order: nextSortOrder,
      })
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data: data as OwnerMenuItem, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to create menu item.' };
  }
}

/**
 * Updates an existing dish in menu_items.
 */
export async function updateMenuItem(
  itemId: string | number,
  restaurantId: string,
  dishData: DishFormData,
  posterPath?: string | null
): Promise<{ data: OwnerMenuItem | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase client not configured.' };

  try {
    const updatePayload: Record<string, any> = {
      category_id: dishData.category_id,
      name: dishData.name.trim(),
      description: dishData.description.trim() || null,
      price: dishData.price,
      portion_size: dishData.portion_size !== undefined ? (dishData.portion_size.trim() || null) : undefined,
      preparation_time_minutes:
        typeof dishData.preparation_time_minutes === 'number'
          ? (dishData.preparation_time_minutes > 0 ? dishData.preparation_time_minutes : null)
          : dishData.preparation_time_minutes === null
          ? null
          : undefined,
    };

    if (dishData.ingredients !== undefined) {
      updatePayload.ingredients = Array.isArray(dishData.ingredients)
        ? normalizeIngredients(dishData.ingredients)
        : (typeof (dishData as any).ingredients === 'string'
            ? normalizeIngredients((dishData as any).ingredients)
            : []);
    }

    if (dishData.is_archived !== undefined) {
      updatePayload.is_archived = Boolean(dishData.is_archived);
    }

    if (posterPath !== undefined) {
      updatePayload.poster_path = posterPath;
    }

    // Filter out undefined keys
    Object.keys(updatePayload).forEach((key) => {
      if (updatePayload[key] === undefined) {
        delete updatePayload[key];
      }
    });

    const { data, error } = await supabase
      .from('menu_items')
      .update(updatePayload)
      .eq('id', itemId)
      .eq('restaurant_id', restaurantId)
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data: data as OwnerMenuItem, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to update menu item.' };
  }
}

/**
 * Toggles dish archive status (is_archived column).
 */
export async function toggleDishArchived(
  itemId: string | number,
  isArchived: boolean,
  restaurantId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase client not configured.' };

  try {
    const { error } = await supabase
      .from('menu_items')
      .update({ is_archived: isArchived })
      .eq('id', itemId)
      .eq('restaurant_id', restaurantId);

    if (error) return { error: error.message };
    return { error: null };
  } catch (err: any) {
    return { error: err?.message || 'Failed to update archive status.' };
  }
}

/**
 * Updates restaurant branding attributes (slogan, cover_path, logo_path, branding_mode).
 */
export async function updateRestaurantBranding(
  restaurantId: string,
  updates: {
    name?: string;
    slogan?: string | null;
    cover_path?: string | null;
    logo_path?: string | null;
    branding_mode?: 'restaurant_first' | 'zaqoota_first' | string | null;
  }
): Promise<{ data: OwnerRestaurant | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase client not configured.' };

  try {
    const { data, error } = await supabase
      .from('restaurants')
      .update(updates)
      .eq('id', restaurantId)
      .select('id, name, public_code, currency, logo_path, is_published, slogan, cover_path, branding_mode')
      .single();

    if (error) return { data: null, error: error.message };
    return { data: data as OwnerRestaurant, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to update restaurant branding.' };
  }
}

/**
 * Fetches owner promotions from 'promotions' table for a given restaurant.
 */
export async function fetchOwnerPromotions(
  restaurantId: string
): Promise<{ data: OwnerPromotion[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase client not configured.' };

  try {
    const { data, error } = await supabase
      .from('promotions')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('sort_order', { ascending: true });

    if (error) {
      return { data: [], error: error.message };
    }
    return { data: (data as OwnerPromotion[]) || [], error: null };
  } catch (err: any) {
    return { data: [], error: err?.message || 'Failed to fetch promotions.' };
  }
}

/**
 * Creates a new promotion in 'promotions' table.
 */
export async function createOwnerPromotion(
  restaurantId: string,
  title: string,
  subtitle: string | null = null,
  imagePath: string | null = null,
  sortOrder: number = 0
): Promise<{ data: OwnerPromotion | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase client not configured.' };

  try {
    const { data, error } = await supabase
      .from('promotions')
      .insert({
        restaurant_id: restaurantId,
        title: title.trim(),
        subtitle: subtitle?.trim() || null,
        image_path: imagePath || null,
        is_active: true,
        sort_order: sortOrder,
      })
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data: data as OwnerPromotion, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to create promotion.' };
  }
}

/**
 * Updates an existing promotion in 'promotions' table.
 */
export async function updateOwnerPromotion(
  promotionId: string,
  restaurantId: string,
  updates: Partial<Pick<OwnerPromotion, 'title' | 'subtitle' | 'image_path' | 'is_active' | 'sort_order'>>
): Promise<{ data: OwnerPromotion | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase client not configured.' };

  try {
    const { data, error } = await supabase
      .from('promotions')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', promotionId)
      .eq('restaurant_id', restaurantId)
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data: data as OwnerPromotion, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to update promotion.' };
  }
}

/**
 * Toggles a promotion's active state.
 */
export async function togglePromotionActive(
  promotionId: string,
  restaurantId: string,
  isActive: boolean
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase client not configured.' };

  try {
    const { error } = await supabase
      .from('promotions')
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .eq('id', promotionId)
      .eq('restaurant_id', restaurantId);

    if (error) return { error: error.message };
    return { error: null };
  } catch (err: any) {
    return { error: err?.message || 'Failed to toggle promotion active status.' };
  }
}

/**
 * Deletes a promotion.
 */
export async function deleteOwnerPromotion(
  promotionId: string,
  restaurantId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase client not configured.' };

  try {
    const { error } = await supabase
      .from('promotions')
      .delete()
      .eq('id', promotionId)
      .eq('restaurant_id', restaurantId);

    if (error) return { error: error.message };
    return { error: null };
  } catch (err: any) {
    return { error: err?.message || 'Failed to delete promotion.' };
  }
}

/** Compatibility aliases for OwnerBranding and OwnerPromotions */
export async function uploadBrandingCover(
  restaurantId: string,
  file: File
): Promise<{ coverPath?: string; error?: string }> {
  const { storagePath, error } = await uploadBrandingImage(restaurantId, file, 'cover');
  return { coverPath: storagePath || undefined, error: error || undefined };
}

export async function uploadPromotionImage(
  restaurantId: string,
  file: File
): Promise<{ imagePath?: string; error?: string }> {
  const { storagePath, error } = await uploadBrandingImage(restaurantId, file, 'promo');
  return { imagePath: storagePath || undefined, error: error || undefined };
}

export async function createPromotion(
  restaurantId: string,
  promoData: {
    title: string;
    subtitle?: string | null;
    menu_item_id?: string | number | null;
    is_active?: boolean;
    image_path?: string | null;
  },
  nextSortOrder: number = 0
): Promise<{ data: OwnerPromotion | null; error: string | null }> {
  return createOwnerPromotion(
    restaurantId,
    promoData.title,
    promoData.subtitle || null,
    promoData.image_path || null,
    nextSortOrder
  );
}

export async function updatePromotion(
  promotionId: string | number,
  restaurantId: string,
  updates: Partial<OwnerPromotion>
): Promise<{ data: OwnerPromotion | null; error: string | null }> {
  return updateOwnerPromotion(String(promotionId), restaurantId, updates);
}

export async function deletePromotion(
  promotionId: string | number,
  restaurantId: string
): Promise<{ error: string | null }> {
  return deleteOwnerPromotion(String(promotionId), restaurantId);
}

export async function updatePromotionsOrder(
  restaurantId: string,
  payload: { id: string | number; sort_order: number }[]
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase client not configured.' };
  try {
    for (const item of payload) {
      const { error } = await supabase
        .from('promotions')
        .update({ sort_order: item.sort_order })
        .eq('id', item.id)
        .eq('restaurant_id', restaurantId);

      if (error) return { error: error.message };
    }
    return { error: null };
  } catch (err: any) {
    return { error: err?.message || 'Failed to update order.' };
  }
}

/**
 * Uploads a branding asset (logo, cover, or promo banner) to the public 'branding' bucket.
 */
export async function uploadBrandingImage(
  restaurantId: string,
  file: File,
  prefix: 'logo' | 'cover' | 'promo'
): Promise<{ storagePath: string | null; error: string | null }> {
  if (!supabase) return { storagePath: null, error: 'Supabase client not configured.' };

  try {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const storagePath = `${restaurantId}/${prefix}_${Date.now()}_${cleanFileName}.${ext}`;

    const { error } = await supabase.storage
      .from('branding')
      .upload(storagePath, file, {
        upsert: true,
        contentType: file.type,
      });

    if (error) return { storagePath: null, error: error.message };
    return { storagePath, error: null };
  } catch (err: any) {
    return { storagePath: null, error: err?.message || 'Failed to upload branding image.' };
  }
}

/**
 * Generates a clean URL slug from a restaurant name.
 */
export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

/**
 * Calls public.create_restaurant(p_name text, p_slug text) RPC.
 * Creates the restaurant and links the authenticated caller as owner in restaurant_members.
 * Returns the newly created restaurant UUID.
 */
export async function createRestaurant(
  name: string,
  slug: string
): Promise<{ data: string | null; error: string | null; isDuplicateSlug: boolean }> {
  if (!supabase) {
    return { data: null, error: 'Supabase client is not configured.', isDuplicateSlug: false };
  }

  const cleanName = name.trim();
  const cleanSlug = slug.trim().toLowerCase();

  if (!cleanName) {
    return { data: null, error: 'Restaurant name is required.', isDuplicateSlug: false };
  }
  if (!cleanSlug) {
    return { data: null, error: 'Restaurant slug is required.', isDuplicateSlug: false };
  }

  try {
    const { data, error } = await supabase.rpc('create_restaurant', {
      p_name: cleanName,
      p_slug: cleanSlug,
    });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (
        msg.includes('unique') ||
        msg.includes('duplicate') ||
        msg.includes('already exists') ||
        error.code === '23505'
      ) {
        return {
          data: null,
          error: 'This restaurant slug is already taken. Please choose a different one.',
          isDuplicateSlug: true,
        };
      }
      return {
        data: null,
        error: 'Unable to create restaurant at this time. Please check your connection and try again.',
        isDuplicateSlug: false,
      };
    }

    return { data: data as string, error: null, isDuplicateSlug: false };
  } catch (err: any) {
    const msg = (err?.message || '').toLowerCase();
    if (msg.includes('unique') || msg.includes('duplicate') || msg.includes('already exists')) {
      return {
        data: null,
        error: 'This restaurant slug is already taken. Please choose a different one.',
        isDuplicateSlug: true,
      };
    }
    return {
      data: null,
      error: 'Unable to create restaurant at this time. Please try again.',
      isDuplicateSlug: false,
    };
  }
}

/**
 * Updates restaurant publication status (is_published).
 * Uses authenticated owner's existing RLS permissions on restaurants table.
 */
export async function updateRestaurantPublication(
  restaurantId: string,
  isPublished: boolean
): Promise<{ data: OwnerRestaurant | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase client is not configured.' };

  try {
    const { data, error } = await supabase
      .from('restaurants')
      .update({ is_published: isPublished })
      .eq('id', restaurantId)
      .select('id, name, public_code, currency, logo_path, is_published')
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as OwnerRestaurant, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to update publication status.' };
  }
}

export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface PhotoValidationResult {
  valid: boolean;
  error?: string;
  extension?: 'jpg' | 'png' | 'webp';
  mimeType?: string;
}

/**
 * Validates photo file type (JPG, PNG, WebP) and size (<= 5 MB).
 */
export function validatePhotoFile(file: File): PhotoValidationResult {
  if (!file) {
    return { valid: false, error: 'No file selected.' };
  }

  // Size validation: max 5 MB
  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    const sizeInMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `Photo exceeds the 5 MB maximum size limit (${sizeInMb} MB selected). Please choose a smaller image.`,
    };
  }

  // File extension extraction
  const rawExt = (file.name.split('.').pop() || '').toLowerCase();
  let normalizedExt: 'jpg' | 'png' | 'webp' | null = null;
  if (rawExt === 'jpg' || rawExt === 'jpeg') {
    normalizedExt = 'jpg';
  } else if (rawExt === 'png') {
    normalizedExt = 'png';
  } else if (rawExt === 'webp') {
    normalizedExt = 'webp';
  }

  // MIME type check
  const mime = (file.type || '').toLowerCase();
  const validMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

  if (!normalizedExt && !validMimes.includes(mime)) {
    return {
      valid: false,
      error: 'Invalid file format. Only JPG, PNG, and WebP images are allowed.',
    };
  }

  if (!normalizedExt) {
    if (mime.includes('png')) normalizedExt = 'png';
    else if (mime.includes('webp')) normalizedExt = 'webp';
    else normalizedExt = 'jpg';
  }

  const mimeType = normalizedExt === 'jpg' ? 'image/jpeg' : `image/${normalizedExt}`;

  return {
    valid: true,
    extension: normalizedExt,
    mimeType,
  };
}

/**
 * Uploads a dish photo to the 'posters' bucket using the required storage path:
 * `${restaurant_id}/${item_id}/${unique_filename}.${extension}`
 * Returns relative path only (e.g. "uuid/item-id/12345-abc.webp").
 */
export async function uploadDishPhoto(
  restaurantId: string,
  itemId: string | number,
  file: File
): Promise<{ posterPath: string | null; error: string | null }> {
  return reuseSuccessfulUpload(file, `posters/${restaurantId}/${itemId}`, () => uploadDishPhotoOnce(restaurantId, itemId, file));
}

async function uploadDishPhotoOnce(
  restaurantId: string,
  itemId: string | number,
  file: File
): Promise<{ posterPath: string | null; error: string | null }> {
  if (!supabase) return { posterPath: null, error: 'Supabase client is not configured.' };

  const validation = validatePhotoFile(file);
  if (!validation.valid || !validation.extension) {
    return { posterPath: null, error: validation.error || 'Invalid photo file.' };
  }

  try {
    const ext = validation.extension;
    const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const relativePath = `${restaurantId}/${itemId}/${uniqueId}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('posters')
      .upload(relativePath, file, {
        contentType: validation.mimeType || file.type,
        upsert: true,
        cacheControl: '3600',
      });

    if (uploadError) {
      return { posterPath: null, error: uploadError.message };
    }

    return { posterPath: relativePath, error: null };
  } catch (err: any) {
    return { posterPath: null, error: err?.message || 'Failed to upload photo.' };
  }
}

/**
 * Updates menu_items.poster_path with the relative storage path.
 */
export async function updateDishPosterPath(
  itemId: string | number,
  restaurantId: string,
  posterPath: string | null
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase client is not configured.' };

  try {
    const { error } = await supabase
      .from('menu_items')
      .update({ poster_path: posterPath })
      .eq('id', itemId)
      .eq('restaurant_id', restaurantId);

    if (error) return { error: error.message };
    return { error: null };
  } catch (err: any) {
    return { error: err?.message || 'Failed to update dish photo reference.' };
  }
}

/**
 * Promotes a photo from the private 'item-photos' bucket to the public 'posters' bucket.
 * Downloads/fetches the image bytes from 'item-photos' and uploads them to 'posters'
 * under `${restaurantId}/${itemId}/${uniqueId}.${ext}`.
 * Preserves the original file in 'item-photos' without deleting it.
 */
export async function copyGalleryPhotoToPosters(
  restaurantId: string,
  itemId: string | number,
  galleryStoragePath: string
): Promise<{ posterPath: string | null; error: string | null }> {
  if (!supabase) return { posterPath: null, error: 'Supabase client is not configured.' };

  const cleanPath = galleryStoragePath.replace(/^item-photos\//, '').replace(/^\/+/, '');
  if (!cleanPath) {
    return { posterPath: null, error: 'Invalid gallery storage path.' };
  }

  try {
    // 1. Retrieve the file bytes from item-photos (download or signed-url fetch)
    let fileBlob: Blob | null = null;
    let mimeType = 'image/webp';

    const { data: blobData, error: downloadError } = await supabase.storage
      .from('item-photos')
      .download(cleanPath);

    if (!downloadError && blobData) {
      fileBlob = blobData;
      if (blobData.type) mimeType = blobData.type;
    } else {
      // Fallback: create signed URL and fetch blob
      const { data: signData, error: signError } = await supabase.storage
        .from('item-photos')
        .createSignedUrl(cleanPath, 60);

      if (signError || !signData?.signedUrl) {
        return {
          posterPath: null,
          error: `Could not access gallery photo: ${downloadError?.message || signError?.message || 'Storage read denied'}`,
        };
      }

      const res = await fetch(signData.signedUrl);
      if (!res.ok) {
        return {
          posterPath: null,
          error: `Failed to download gallery photo (HTTP ${res.status}).`,
        };
      }
      fileBlob = await res.blob();
      const ct = res.headers.get('content-type');
      if (ct) mimeType = ct;
    }

    if (!fileBlob || fileBlob.size === 0) {
      return { posterPath: null, error: 'Downloaded gallery photo is empty.' };
    }

    // 2. Determine extension
    let ext = 'webp';
    if (cleanPath.includes('.')) {
      ext = cleanPath.split('.').pop() || 'webp';
    } else if (mimeType.includes('png')) {
      ext = 'png';
    } else if (mimeType.includes('jpeg') || mimeType.includes('jpg')) {
      ext = 'jpg';
    }

    // 3. Upload to public 'posters' bucket under restaurant_id/item_id/unique.ext
    const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const targetPosterPath = `${restaurantId}/${itemId}/${uniqueId}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('posters')
      .upload(targetPosterPath, fileBlob, {
        contentType: mimeType,
        upsert: true,
        cacheControl: '3600',
      });

    if (uploadError) {
      return {
        posterPath: null,
        error: `Failed to upload promoted cover to posters bucket: ${uploadError.message}`,
      };
    }

    return { posterPath: targetPosterPath, error: null };
  } catch (err: any) {
    return {
      posterPath: null,
      error: err?.message || 'Failed to copy gallery photo to posters bucket.',
    };
  }
}

/**
 * Preserves a previous cover photo by copying it from the public 'posters' bucket
 * into the private 'item-photos' bucket under `${restaurantId}/${itemId}/${uniqueId}.${ext}`.
 * Preserves the original file in 'posters' without deleting it.
 */
export async function copyPosterToGalleryPhotos(
  restaurantId: string,
  itemId: string | number,
  posterStoragePath: string
): Promise<{ storagePath: string | null; error: string | null }> {
  if (!supabase) return { storagePath: null, error: 'Supabase client is not configured.' };

  const cleanPath = posterStoragePath.replace(/^posters\//, '').replace(/^\/+/, '');
  if (!cleanPath) {
    return { storagePath: null, error: 'Invalid poster storage path.' };
  }

  try {
    let fileBlob: Blob | null = null;
    let mimeType = 'image/webp';

    // 1. Download bytes from posters bucket
    const { data: blobData, error: downloadError } = await supabase.storage
      .from('posters')
      .download(cleanPath);

    if (!downloadError && blobData) {
      fileBlob = blobData;
      if (blobData.type) mimeType = blobData.type;
    } else {
      // Fallback: public fetch using getPosterUrl
      const publicUrl = getPosterUrl(cleanPath);
      if (!publicUrl) {
        return {
          storagePath: null,
          error: `Could not access cover photo in posters bucket: ${downloadError?.message || 'Download failed'}`,
        };
      }
      const res = await fetch(publicUrl);
      if (!res.ok) {
        return {
          storagePath: null,
          error: `Failed to fetch cover photo from posters (HTTP ${res.status}).`,
        };
      }
      fileBlob = await res.blob();
      const ct = res.headers.get('content-type');
      if (ct) mimeType = ct;
    }

    if (!fileBlob || fileBlob.size === 0) {
      return { storagePath: null, error: 'Downloaded cover photo is empty.' };
    }

    // 2. Determine file extension
    let ext = 'webp';
    if (cleanPath.includes('.')) {
      ext = cleanPath.split('.').pop() || 'webp';
    } else if (mimeType.includes('png')) {
      ext = 'png';
    } else if (mimeType.includes('jpeg') || mimeType.includes('jpg')) {
      ext = 'jpg';
    }

    // 3. Upload to private 'item-photos' bucket under restaurant_id/item_id/unique.ext
    const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const targetGalleryPath = `${restaurantId}/${itemId}/${uniqueId}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('item-photos')
      .upload(targetGalleryPath, fileBlob, {
        contentType: mimeType,
        upsert: true,
        cacheControl: '3600',
      });

    if (uploadError) {
      return {
        storagePath: null,
        error: `Failed to upload demoted cover to item-photos bucket: ${uploadError.message}`,
      };
    }

    return { storagePath: targetGalleryPath, error: null };
  } catch (err: any) {
    return {
      storagePath: null,
      error: err?.message || 'Failed to copy cover photo to item-photos bucket.',
    };
  }
}

export interface ReconcileDishPhotosParams {
  restaurantId: string;
  itemId: string | number;
  newPosterPath: string;
  promotedGalleryId?: string | null;
  demotedStoragePath?: string | null;
  galleryOrders: { id: string; sort_order: number }[];
}

export interface ReconcileDishPhotosResult {
  data: {
    success: boolean;
    new_poster_path: string;
    new_gallery_id?: string;
  } | null;
  error: string | null;
  isRpcMissing?: boolean;
}

/**
 * Invokes the transactional Supabase RPC 'reconcile_dish_photos' if available on the backend.
 * Checks whether the RPC exists; if not, returns isRpcMissing: true so the client
 * halts safely before performing risky non-atomic database writes.
 */
export async function reconcileDishPhotosRpc(
  params: ReconcileDishPhotosParams
): Promise<ReconcileDishPhotosResult> {
  if (!supabase) {
    return { data: null, error: 'Supabase client is not configured.', isRpcMissing: false };
  }

  try {
    const { data, error } = await supabase.rpc('reconcile_dish_photos', {
      p_restaurant_id: params.restaurantId,
      p_item_id: String(params.itemId),
      p_new_poster_path: params.newPosterPath,
      p_promoted_gallery_id: params.promotedGalleryId ? String(params.promotedGalleryId) : null,
      p_demoted_storage_path: params.demotedStoragePath || null,
      p_gallery_orders: params.galleryOrders || [],
    });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      const code = error.code;
      // PGRST202 or function does not exist indicator
      const isMissing =
        code === 'PGRST202' ||
        msg.includes('could not find the function') ||
        msg.includes('function public.reconcile_dish_photos') ||
        msg.includes('does not exist');

      return {
        data: null,
        error: error.message,
        isRpcMissing: isMissing,
      };
    }

    let parsedData = data as { success: boolean; new_poster_path: string; new_gallery_id?: string } | null;
    if (typeof data === 'string') {
      try {
        parsedData = JSON.parse(data);
      } catch {
        // keep as is
      }
    }

    return {
      data: parsedData,
      error: null,
      isRpcMissing: false,
    };
  } catch (err: any) {
    const msg = (err?.message || '').toLowerCase();
    const isMissing =
      msg.includes('could not find the function') ||
      msg.includes('reconcile_dish_photos') ||
      msg.includes('does not exist');

    return {
      data: null,
      error: err?.message || 'Failed to execute photo reconciliation.',
      isRpcMissing: isMissing,
    };
  }
}

/**
 * Uploads an additional dish photo to the 'item-photos' bucket and creates a record in 'item_photos' table.
 * Storage path: `${restaurant_id}/${item_id}/${unique_filename}.${extension}`
 */
export async function uploadGalleryPhoto(
  restaurantId: string,
  itemId: string | number,
  file: File,
  sortOrder: number = 0
): Promise<{ data: OwnerItemPhoto | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase client is not configured.' };

  const validation = validatePhotoFile(file);
  if (!validation.valid || !validation.extension) {
    return { data: null, error: validation.error || 'Invalid photo file.' };
  }

  try {
    const uploaded = await reuseSuccessfulUpload(file, `item-photos/${restaurantId}/${itemId}`, async () => {
      const ext = validation.extension;
      const relativePath = `${restaurantId}/${itemId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase!.storage.from('item-photos').upload(relativePath, file, {
        contentType: validation.mimeType || file.type, upsert: false, cacheControl: '3600',
      });
      return { path: error ? null : relativePath, error: error?.message || null };
    });
    if (uploaded.error || !uploaded.path) return { data: null, error: uploaded.error || 'Upload failed.' };
    const relativePath = uploaded.path;
    // A previous insert may have committed even if its response was lost.
    const existing = await supabase.from('item_photos').select('id, restaurant_id, item_id, storage_path, sort_order')
      .eq('restaurant_id', restaurantId).eq('item_id', itemId).eq('storage_path', relativePath).maybeSingle();
    if (existing.error) return { data: null, error: existing.error.message };
    if (existing.data) return { data: existing.data as OwnerItemPhoto, error: null };

    // Insert record into item_photos table
    const { data: record, error: insertError } = await supabase
      .from('item_photos')
      .insert({
        restaurant_id: restaurantId,
        item_id: itemId,
        storage_path: relativePath,
        sort_order: sortOrder,
      })
      .select('id, restaurant_id, item_id, storage_path, sort_order')
      .single();

    if (insertError) {
      return {
        data: null,
        error: `Photo uploaded to storage, but inserting record into item_photos failed: ${insertError.message}`,
      };
    }

    // Generate signed URL for owner preview immediately
    let signedUrl: string | undefined = undefined;
    try {
      const { data: signData } = await supabase.storage
        .from('item-photos')
        .createSignedUrl(relativePath, 3600);
      if (signData?.signedUrl) {
        signedUrl = signData.signedUrl;
      }
    } catch {
      // Non-fatal signed URL creation failure
    }

    return {
      data: {
        ...(record as OwnerItemPhoto),
        signed_url: signedUrl,
      },
      error: null,
    };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to upload gallery photo.' };
  }
}

/**
 * Fetches all gallery photos for a dish from 'item_photos' table.
 * For private 'item-photos' bucket, generates signed URLs with 1-hour expiration
 * so authenticated owners can display previews without broken images.
 */
export async function fetchDishGalleryPhotos(
  restaurantId: string,
  itemId: string | number
): Promise<{ data: OwnerItemPhoto[]; error: string | null }> {
  const client = supabase;
  if (!client) return { data: [], error: 'Supabase client is not configured.' };

  try {
    const { data, error } = await client
      .from('item_photos')
      .select('id, restaurant_id, item_id, storage_path, sort_order')
      .eq('restaurant_id', restaurantId)
      .eq('item_id', itemId)
      .order('sort_order', { ascending: true });

    if (error) {
      return { data: [], error: error.message };
    }

    if (!data || data.length === 0) {
      return { data: [], error: null };
    }

    // Resolve signed URLs for each existing photo in private item-photos bucket
    const photosWithSignedUrls: OwnerItemPhoto[] = await Promise.all(
      (data as OwnerItemPhoto[]).map(async (item) => {
        const cleanPath = item.storage_path.replace(/^item-photos\//, '').replace(/^\/+/, '');
        try {
          const { data: signData, error: signError } = await client.storage
            .from('item-photos')
            .createSignedUrl(cleanPath, 3600);

          if (signData?.signedUrl) {
            return {
              ...item,
              signed_url: signData.signedUrl,
            };
          }
          return {
            ...item,
            load_error: signError?.message || 'Could not generate signed preview URL',
          };
        } catch (signErr: any) {
          return {
            ...item,
            load_error: signErr?.message || 'Failed to request signed URL',
          };
        }
      })
    );

    return { data: photosWithSignedUrls, error: null };
  } catch (err: any) {
    return { data: [], error: err?.message || 'Failed to fetch gallery photos.' };
  }
}

/**
 * Deletes a gallery photo record from 'item_photos' and cleans up storage object.
 */
export async function deleteDishGalleryPhoto(
  photoId: string,
  restaurantId: string,
  storagePath?: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase client is not configured.' };

  try {
    const { error: dbError } = await supabase
      .from('item_photos')
      .delete()
      .eq('id', photoId)
      .eq('restaurant_id', restaurantId);

    if (dbError) return { error: dbError.message };

    // Requirement 6: Never delete existing Storage files during this stage.
    // Preserves binary files in storage bucket to guarantee zero data loss.
    return { error: null };
  } catch (err: any) {
    return { error: err?.message || 'Failed to delete photo.' };
  }
}

/**
 * Updates sort_order for multiple photos in 'item_photos' table.
 */
export async function updateGalleryPhotosOrder(
  restaurantId: string,
  photoOrders: { id: string; sort_order: number }[]
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase client is not configured.' };
  if (!photoOrders || photoOrders.length === 0) return { error: null };

  try {
    for (const item of photoOrders) {
      const { error } = await supabase
        .from('item_photos')
        .update({ sort_order: item.sort_order })
        .eq('id', item.id)
        .eq('restaurant_id', restaurantId);

      if (error) {
        return { error: error.message };
      }
    }

    return { error: null };
  } catch (err: any) {
    return { error: err?.message || 'Failed to update photo order.' };
  }
}

// ==========================================
// STAGE 3A: MANUAL 3D MODEL UPLOADS & PUBLICATION
// ==========================================

export interface PublishDishModelParams {
  restaurantId: string;
  itemId: string | number;
  glbPath: string;
  usdzPath?: string | null;
}

export interface PublishDishModelResult {
  success: boolean;
  model_id?: string;
  glb_path?: string;
  usdz_path?: string | null;
}

/**
 * Fetches the active or most recent 3D model associated with a dish from the 'models' table.
 */
export async function fetchDishActiveModel(
  restaurantId: string,
  itemId: string | number,
  activeModelId?: string | null
): Promise<{ data: OwnerDishModel | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase client is not configured.' };

  try {
    if (activeModelId) {
      const { data, error } = await supabase
        .from('models')
        .select('id, restaurant_id, item_id, glb_path, usdz_path, review_status, version, created_at')
        .eq('restaurant_id', restaurantId)
        .eq('id', activeModelId)
        .maybeSingle();

      if (!error && data) {
        return { data: data as OwnerDishModel, error: null };
      }
    }

    // Fallback: search by item_id and restaurant_id
    const { data, error } = await supabase
      .from('models')
      .select('id, restaurant_id, item_id, glb_path, usdz_path, review_status, version, created_at')
      .eq('restaurant_id', restaurantId)
      .eq('item_id', itemId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: (data as OwnerDishModel) || null, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Failed to fetch dish 3D model.' };
  }
}

export interface ModelUploadDiagnostic {
  failedStep: 1 | 2 | 3 | null;
  operationName: string;
  bucket?: string;
  storagePath?: string;
  errorCode: string;
  errorMessage: string;
  errorName?: string;
  errorStatus?: number | string;
  authenticatedUserId?: string;
  authenticatedUserEmail?: string;
  isAuthenticated: boolean;
  membershipRole?: string | null;
  restaurantId: string;
  itemId: string | number;
  rawError?: any;
}

/**
 * Retrieves the current session user and their membership role for the target restaurant.
 * Never logs or exposes access/refresh tokens.
 */
export async function getOwnerAuthContext(restaurantId: string): Promise<{
  isAuthenticated: boolean;
  userId?: string;
  userEmail?: string;
  membershipRole?: string | null;
}> {
  if (!supabase) return { isAuthenticated: false };

  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return { isAuthenticated: false };
    }

    const { data: memberData } = await supabase
      .from('restaurant_members')
      .select('role')
      .eq('restaurant_id', restaurantId)
      .eq('user_id', user.id)
      .maybeSingle();

    return {
      isAuthenticated: true,
      userId: user.id,
      userEmail: user.email,
      membershipRole: memberData?.role || null,
    };
  } catch {
    return { isAuthenticated: false };
  }
}

/**
 * Uploads a 3D model file (GLB or USDZ) to the 'models' bucket.
 * Path format: restaurant_id/item_id/unique-filename.extension
 * Enforces 50 MB limit and extension validation.
 * Includes complete diagnostic logging for RLS and session verification.
 */
export async function uploadDishModelFile(
  restaurantId: string,
  itemId: string | number,
  file: File,
  extension: 'glb' | 'usdz'
): Promise<{
  path: string | null;
  error: string | null;
  diagnostic?: ModelUploadDiagnostic;
}> {
  const stepNumber = extension === 'glb' ? 1 : 2;
  const opName = `Operation ${stepNumber}: Uploading ${extension.toUpperCase()} to models Storage bucket`;

  return reuseSuccessfulUpload(file, `models/${restaurantId}/${itemId}/${extension}`, () => uploadDishModelFileOnce(restaurantId, itemId, file, extension));
}

async function uploadDishModelFileOnce(
  restaurantId: string,
  itemId: string | number,
  file: File,
  extension: 'glb' | 'usdz'
): Promise<{
  path: string | null;
  error: string | null;
  diagnostic?: ModelUploadDiagnostic;
}> {
  const stepNumber = extension === 'glb' ? 1 : 2;
  const opName = `Operation ${stepNumber}: Uploading ${extension.toUpperCase()} to models Storage bucket`;

  if (!supabase) {
    const diagnostic: ModelUploadDiagnostic = {
      failedStep: stepNumber,
      operationName: opName,
      bucket: 'models',
      errorCode: 'CLIENT_NOT_CONFIGURED',
      errorMessage: 'Supabase client is not configured.',
      isAuthenticated: false,
      restaurantId,
      itemId,
    };
    return { path: null, error: diagnostic.errorMessage, diagnostic };
  }

  const MAX_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB limit
  if (file.size > MAX_SIZE_BYTES) {
    return {
      path: null,
      error: `File "${file.name}" exceeds the 50 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }

  const fileExt = file.name.split('.').pop()?.toLowerCase();
  if (fileExt !== extension) {
    return {
      path: null,
      error: `Invalid file extension .${fileExt || ''}. Expected .${extension}`,
    };
  }

  // 1. Verify active authenticated session and restaurant membership role (without exposing tokens)
  const authCtx = await getOwnerAuthContext(restaurantId);

  const cleanBase = file.name
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 32);
  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const storagePath = `${restaurantId}/${itemId}/${cleanBase}_${uniqueSuffix}.${extension}`;
  const contentType = extension === 'glb' ? 'model/gltf-binary' : 'model/vnd.usdz+zip';

  console.log(`[3D Upload Diagnostic] Executing ${opName}:`, {
    operation: opName,
    step: stepNumber,
    bucket: 'models',
    storagePath,
    fileName: file.name,
    fileSize: file.size,
    contentType,
    isAuthenticated: authCtx.isAuthenticated,
    userId: authCtx.userId || 'none',
    userEmail: authCtx.userEmail || 'none',
    membershipRole: authCtx.membershipRole || 'none',
    restaurantId,
    itemId,
  });

  try {
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('models')
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType,
      });

    if (uploadError) {
      const statusCode = (uploadError as any).statusCode || (uploadError as any).status || (uploadError as any).code || '42501';
      const diagnostic: ModelUploadDiagnostic = {
        failedStep: stepNumber,
        operationName: opName,
        bucket: 'models',
        storagePath,
        errorCode: String(statusCode),
        errorMessage: uploadError.message,
        errorName: uploadError.name,
        errorStatus: (uploadError as any).status,
        isAuthenticated: authCtx.isAuthenticated,
        authenticatedUserId: authCtx.userId,
        authenticatedUserEmail: authCtx.userEmail,
        membershipRole: authCtx.membershipRole,
        restaurantId,
        itemId,
        rawError: uploadError,
      };

      console.error(`[3D Upload Diagnostic] FAILED at ${opName}:`, {
        errorCode: diagnostic.errorCode,
        errorMessage: diagnostic.errorMessage,
        bucket: diagnostic.bucket,
        storagePath: diagnostic.storagePath,
        isAuthenticated: diagnostic.isAuthenticated,
        userId: diagnostic.authenticatedUserId,
        membershipRole: diagnostic.membershipRole,
        rawError: uploadError,
      });

      return {
        path: null,
        error: uploadError.message,
        diagnostic,
      };
    }

    console.log(`[3D Upload Diagnostic] SUCCEEDED at ${opName}:`, {
      storagePath,
      uploadData,
    });

    return { path: storagePath, error: null };
  } catch (err: any) {
    const diagnostic: ModelUploadDiagnostic = {
      failedStep: stepNumber,
      operationName: opName,
      bucket: 'models',
      storagePath,
      errorCode: String(err?.statusCode || err?.code || 'UNKNOWN'),
      errorMessage: err?.message || `Failed to upload ${extension.toUpperCase()} file.`,
      errorName: err?.name,
      isAuthenticated: authCtx.isAuthenticated,
      authenticatedUserId: authCtx.userId,
      authenticatedUserEmail: authCtx.userEmail,
      membershipRole: authCtx.membershipRole,
      restaurantId,
      itemId,
      rawError: err,
    };

    console.error(`[3D Upload Diagnostic] Unexpected exception at ${opName}:`, diagnostic);

    return {
      path: null,
      error: err?.message || `Failed to upload ${extension.toUpperCase()} file.`,
      diagnostic,
    };
  }
}

/**
 * Calls the Supabase RPC public.publish_dish_model to activate a 3D model.
 * Exactly once after storage uploads succeed.
 * Includes complete diagnostic logging for RLS and session verification.
 */
export async function publishDishModelRpc(
  params: PublishDishModelParams
): Promise<{
  data: PublishDishModelResult | null;
  error: string | null;
  diagnostic?: ModelUploadDiagnostic;
}> {
  const opName = 'Operation 3: Calling publish_dish_model RPC';

  if (!supabase) {
    const diagnostic: ModelUploadDiagnostic = {
      failedStep: 3,
      operationName: opName,
      errorCode: 'CLIENT_NOT_CONFIGURED',
      errorMessage: 'Supabase client is not configured.',
      isAuthenticated: false,
      restaurantId: params.restaurantId,
      itemId: params.itemId,
    };
    return { data: null, error: diagnostic.errorMessage, diagnostic };
  }

  // 1. Verify active authenticated session and restaurant membership role (without exposing tokens)
  const authCtx = await getOwnerAuthContext(params.restaurantId);

  console.log(`[3D Publish Diagnostic] Executing ${opName}:`, {
    operation: opName,
    step: 3,
    p_restaurant_id: params.restaurantId,
    p_item_id: String(params.itemId),
    p_glb_path: params.glbPath,
    p_usdz_path: params.usdzPath || null,
    isAuthenticated: authCtx.isAuthenticated,
    userId: authCtx.userId || 'none',
    userEmail: authCtx.userEmail || 'none',
    membershipRole: authCtx.membershipRole || 'none',
  });

  try {
    const { data, error } = await supabase.rpc('publish_dish_model', {
      p_restaurant_id: params.restaurantId,
      p_item_id: String(params.itemId),
      p_glb_path: params.glbPath,
      p_usdz_path: params.usdzPath || null,
    });

    if (error) {
      const diagnostic: ModelUploadDiagnostic = {
        failedStep: 3,
        operationName: opName,
        storagePath: params.glbPath,
        errorCode: error.code || '42501',
        errorMessage: error.message,
        errorName: 'PostgrestError',
        isAuthenticated: authCtx.isAuthenticated,
        authenticatedUserId: authCtx.userId,
        authenticatedUserEmail: authCtx.userEmail,
        membershipRole: authCtx.membershipRole,
        restaurantId: params.restaurantId,
        itemId: params.itemId,
        rawError: error,
      };

      console.error(`[3D Publish Diagnostic] FAILED at ${opName}:`, {
        errorCode: diagnostic.errorCode,
        errorMessage: diagnostic.errorMessage,
        operation: opName,
        glbPath: params.glbPath,
        isAuthenticated: diagnostic.isAuthenticated,
        userId: diagnostic.authenticatedUserId,
        membershipRole: diagnostic.membershipRole,
        rawError: error,
      });

      return {
        data: null,
        error: error.message || 'Failed to publish 3D model.',
        diagnostic,
      };
    }

    console.log(`[3D Publish Diagnostic] SUCCEEDED at ${opName}:`, data);

    return { data: data as PublishDishModelResult, error: null };
  } catch (err: any) {
    const diagnostic: ModelUploadDiagnostic = {
      failedStep: 3,
      operationName: opName,
      storagePath: params.glbPath,
      errorCode: String(err?.code || 'UNKNOWN'),
      errorMessage: err?.message || 'Error executing publish_dish_model RPC.',
      errorName: err?.name,
      isAuthenticated: authCtx.isAuthenticated,
      authenticatedUserId: authCtx.userId,
      authenticatedUserEmail: authCtx.userEmail,
      membershipRole: authCtx.membershipRole,
      restaurantId: params.restaurantId,
      itemId: params.itemId,
      rawError: err,
    };

    console.error(`[3D Publish Diagnostic] Unexpected exception at ${opName}:`, diagnostic);

    return {
      data: null,
      error: err?.message || 'Error executing publish_dish_model RPC.',
      diagnostic,
    };
  }
}

/**
 * Orchestrates validating, uploading GLB (required), optional USDZ, and calling publish_dish_model.
 * Captures the exact failing operation (1: GLB upload, 2: USDZ upload, 3: publish_dish_model RPC)
 * and returns rich diagnostic metrics.
 */
const modelPublicationAttempts = new WeakMap<File, Set<string>>();

export async function uploadAndPublishDishModel(params: {
  restaurantId: string;
  itemId: string | number;
  glbFile: File;
  usdzFile?: File | null;
  onProgress?: (step: string) => void;
}): Promise<{
  success: boolean;
  result?: PublishDishModelResult;
  model?: OwnerDishModel | null;
  error?: string | null;
  diagnostic?: ModelUploadDiagnostic;
}> {
  const { restaurantId, itemId, glbFile, usdzFile, onProgress } = params;

  // 1. Validate files
  const MAX_SIZE = 50 * 1024 * 1024;
  if (!glbFile) {
    return { success: false, error: 'A GLB model file is required.' };
  }
  if (!/\.glb$/i.test(glbFile.name)) {
    return { success: false, error: 'GLB file must have a .glb extension.' };
  }
  if (glbFile.size > MAX_SIZE) {
    return {
      success: false,
      error: `GLB file exceeds 50 MB limit (${(glbFile.size / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }

  if (usdzFile) {
    if (!/\.usdz$/i.test(usdzFile.name)) {
      return { success: false, error: 'USDZ file must have a .usdz extension.' };
    }
    if (usdzFile.size > MAX_SIZE) {
      return {
        success: false,
        error: `USDZ file exceeds 50 MB limit (${(usdzFile.size / (1024 * 1024)).toFixed(1)} MB).`,
      };
    }
  }

  // 2. Upload GLB file (Operation 1: Uploading GLB to models Storage bucket)
  onProgress?.(`Uploading GLB file (${(glbFile.size / (1024 * 1024)).toFixed(1)} MB)...`);
  const glbUpload = await uploadDishModelFile(restaurantId, itemId, glbFile, 'glb');
  if (glbUpload.error || !glbUpload.path) {
    return {
      success: false,
      error: glbUpload.error || 'Failed to upload GLB model file.',
      diagnostic: glbUpload.diagnostic,
    };
  }

  // 3. Upload USDZ file if provided (Operation 2: Uploading USDZ to models Storage bucket)
  let usdzPath: string | null = null;
  if (usdzFile) {
    onProgress?.(`Uploading USDZ file (${(usdzFile.size / (1024 * 1024)).toFixed(1)} MB)...`);
    const usdzUpload = await uploadDishModelFile(restaurantId, itemId, usdzFile, 'usdz');
    if (usdzUpload.error || !usdzUpload.path) {
      return {
        success: false,
        error: usdzUpload.error || 'Failed to upload USDZ model file.',
        diagnostic: usdzUpload.diagnostic,
      };
    }
    usdzPath = usdzUpload.path;
  }

  const publicationKey = JSON.stringify([restaurantId, String(itemId), glbUpload.path, usdzPath]);
  let publicationAttempts = modelPublicationAttempts.get(glbFile);
  if (!publicationAttempts) { publicationAttempts = new Set(); modelPublicationAttempts.set(glbFile, publicationAttempts); }
  if (publicationAttempts.has(publicationKey)) {
    const dish = await fetchOwnerMenuItemById(restaurantId, itemId);
    if (dish.error) return { success: false, error: 'Could not verify the prior model publication. Retry when connectivity is restored.' };
    if (dish.data?.active_model_id) {
      const active = await fetchDishActiveModel(restaurantId, itemId, dish.data.active_model_id);
      if (active.error) return { success: false, error: active.error };
      if (active.data?.glb_path === glbUpload.path && active.data.usdz_path === usdzPath) {
        return { success: true, model: active.data, result: { success: true, model_id: active.data.id, glb_path: glbUpload.path, usdz_path: usdzPath } };
      }
    }
    return { success: false, error: 'The prior publication could not be confirmed. Check its backend status before submitting again.' };
  }
  publicationAttempts.add(publicationKey);

  // 4. Activate model by calling publish_dish_model RPC exactly once (Operation 3: Calling publish_dish_model)
  onProgress?.('Activating 3D model via Supabase RPC...');
  const rpcRes = await publishDishModelRpc({
    restaurantId,
    itemId,
    glbPath: glbUpload.path,
    usdzPath,
  });

  if (rpcRes.error || !rpcRes.data?.success) {
    if (/^(22|23|28|42|P0)/.test(rpcRes.diagnostic?.errorCode || '') || (!rpcRes.error && rpcRes.data?.success === false)) {
      publicationAttempts.delete(publicationKey);
    }
    return {
      success: false,
      error: rpcRes.error || 'publish_dish_model RPC did not return success.',
      diagnostic: rpcRes.diagnostic,
    };
  }

  // 5. Reload saved model information from Supabase
  onProgress?.('Reloading saved model from Supabase...');
  const modelRes = await fetchDishActiveModel(restaurantId, itemId, rpcRes.data.model_id);

  return {
    success: true,
    result: rpcRes.data,
    model: modelRes.data,
  };
}

