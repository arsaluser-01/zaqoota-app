export interface Restaurant {
  name: string;
  logo_path: string | null;
  currency: string;
}

export interface Category {
  id: string | number;
  name: string;
}

export interface MenuItemPhoto {
  id: string | number;
  storage_path: string;
  sort_order?: number;
  url?: string;
}

export interface MenuItem {
  id: string | number;
  category_id: string | number;
  name: string;
  description: string;
  price: number;
  poster_path: string | null;
  glb_path: string | null;
  usdz_path: string | null;
  photos?: MenuItemPhoto[];
}

export interface PublicMenuResponse {
  restaurant: Restaurant;
  categories: Category[];
  items: MenuItem[];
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
