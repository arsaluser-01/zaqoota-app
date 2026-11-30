import type { DishOptionSelections, OfferPresentation, SelectedDishOption } from './menu';

export interface CartItem {
  id: string | number;
  name: string;
  price: number;
  currency: string;
  poster_path: string | null;
  quantity: number;
  offer?: OfferPresentation;
  sourceId?: string | number;
  lineKey?: string;
  optionSelections?: DishOptionSelections;
  selectedOptions?: SelectedDishOption[];
  preparationNote?: string;
}

export interface CartState {
  items: CartItem[];
  totalCount: number;
  totalAmount: number;
}
