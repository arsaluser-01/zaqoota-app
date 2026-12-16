export interface Restaurant {
  name: string;
  logo_path: string | null;
  currency: string;
  slogan?: string | null;
  cover_path?: string | null;
  branding_mode?: 'restaurant_first' | 'zaqoota_first' | string | null;
}

export interface Category {
  id: string | number;
  name: string;
  name_ur?: string | null;
}

export interface MenuItemPhoto {
  id: string | number;
  storage_path: string;
  sort_order?: number;
  url?: string;
}

export interface OfferPresentation {
  title: string;
  original: number;
  kind?: 'percent' | 'fixed';
  amount?: number;
  contents?: { id?: string; name: string; name_ur?: string; size_choice_id?: string; quantity: number }[];
}

export interface DishOptionChoice {
  id: string;
  name: string;
  name_ur?: string | null;
  is_available: boolean;
  price_override?: number | null;
  price_adjustment?: number;
}

export interface DishOptionGroup {
  id: string;
  name: string;
  name_ur?: string | null;
  kind: 'size' | 'modifier';
  required: boolean;
  min_select: number;
  max_select: number;
  is_available: boolean;
  choices: DishOptionChoice[];
}

export type DishOptionSelections = Record<string, string[]>;

export interface SelectedDishOption {
  group_id: string;
  group_name: string;
  choice_id: string;
  choice_name: string;
  price_override?: number | null;
  price_adjustment: number;
}

export interface MenuItem {
  id: string | number;
  category_id: string | number;
  name: string;
  description: string;
  name_ur?: string | null;
  description_ur?: string | null;
  price: number;
  poster_path: string | null;
  glb_path: string | null;
  usdz_path: string | null;
  photos?: MenuItemPhoto[];
  ingredients?: string[] | string | null;
  portion_size?: string | null;
  preparation_time_minutes?: number | null;
  is_archived?: boolean;
  is_available?: boolean;
  offer?: OfferPresentation;
  order_options?: DishOptionGroup[];
}

export interface Promotion {
  id: string | number;
  restaurant_id?: string;
  title: string;
  subtitle?: string | null;
  image_path?: string | null;
  is_active?: boolean;
  sort_order?: number;
}

export type MenuCategoryPlacement = { category_id: string; item_id: string };

export interface PublicMenuResponse {
  category_placements?: MenuCategoryPlacement[];
  restaurant: Restaurant;
  categories: Category[];
  items: MenuItem[];
  promotions?: Promotion[];
}

export type LogEventType = 'menu_open' | 'item_view' | 'ar_start' | 'ar_failed';

export interface LogEventParams {
  p_code: string;
  p_event: LogEventType;
  p_table: string | null;
  p_item: string | number | null;
}

export type MenuErrorType =
  | 'not_found'
  | 'missing_config'
  | 'network_error'
  | 'server_error';

export interface MenuFetchResult {
  data: PublicMenuResponse | null;
  error: string | null;
  errorType: MenuErrorType | null;
}
