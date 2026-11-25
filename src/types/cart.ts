import type { OfferPresentation } from './menu';

export interface CartItem {
  id: string | number;
  name: string;
  price: number;
  currency: string;
  poster_path: string | null;
  quantity: number;
  offer?: OfferPresentation;
}

export interface CartState {
  items: CartItem[];
  totalCount: number;
  totalAmount: number;
}
