export interface OwnerRestaurant {
  id: string;
  name: string;
  public_code: string;
  currency: string;
  logo_path: string | null;
  is_published?: boolean;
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
  price: number;
  is_available: boolean;
  sort_order: number;
  poster_path: string | null;
  model_status: string | null;
  active_model_id: string | null;
  photos?: OwnerItemPhoto[];
  model?: OwnerDishModel | null;
}

export interface DishFormData {
  name: string;
  description: string;
  price: number;
  category_id: string | number;
  photoFile?: File | null;
  removePhoto?: boolean;
}

