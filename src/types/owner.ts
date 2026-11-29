import type { DishOptionGroup } from './menu';

export interface OwnerRestaurant {
  id: string;
  name: string;
  public_code: string;
  currency: string;
  logo_path: string | null;
  is_published?: boolean;
  slogan?: string | null;
  cover_path?: string | null;
  branding_mode?: 'restaurant_first' | 'zaqoota_first' | string | null;
}

export interface RestaurantMembership {
  restaurant_id: string;
  user_id: string;
  role: string;
  restaurant?: OwnerRestaurant;
}

export interface OwnerCategory {
  id: string | number;
  restaurant_id: string;
  name: string;
  name_ur?: string | null;
  sort_order: number;
}

export interface OwnerItemPhoto {
  id: string;
  restaurant_id: string;
  item_id: string | number;
  storage_path: string;
  sort_order: number;
  signed_url?: string;
  load_error?: string;
}

export interface OwnerDishModel {
  id: string;
  restaurant_id: string;
  item_id: string | number;
  glb_path: string;
  usdz_path: string | null;
  review_status?: string | null;
  version?: number;
  created_at?: string;
}

export interface OwnerMenuItem {
  id: string | number;
  restaurant_id: string;
  category_id: string | number;
  name: string;
  description: string | null;
  name_ur?: string | null;
  description_ur?: string | null;
  price: number;
  is_available: boolean;
  sort_order: number;
  poster_path: string | null;
  model_status: string | null;
  active_model_id: string | null;
  photos?: OwnerItemPhoto[];
  model?: OwnerDishModel | null;
  ingredients?: string[] | string | null;
  portion_size?: string | null;
  preparation_time_minutes?: number | null;
  is_archived?: boolean;
  order_options?: DishOptionGroup[];
}

export type OwnerBrandingMode = 'restaurant_first' | 'zaqoota_first' | 'promotion_first' | 'combined' | string;

export interface OwnerPromotion {
  id: string;
  restaurant_id: string;
  title: string;
  subtitle: string | null;
  image_path: string | null;
  is_active: boolean;
  sort_order: number;
  menu_item_id?: string | number | null;
  created_at?: string;
  updated_at?: string;
}

export interface PromotionFormData {
  title: string;
  subtitle?: string | null;
  image_path?: string | null;
  is_active?: boolean;
  sort_order?: number;
  menu_item_id?: string | number | null;
  imageFile?: File | null;
}

export interface DishFormData {
  name: string;
  description: string;
  name_ur?: string | null;
  description_ur?: string | null;
  price: number;
  category_id: string | number;
  ingredients?: string[];
  portion_size?: string;
  preparation_time_minutes?: number | null;
  is_archived?: boolean;
  order_options?: DishOptionGroup[];
  photoFile?: File | null;
  removePhoto?: boolean;
}

export type OwnerDishFormData = DishFormData;
