import type { PublicMenuResponse } from '../types/menu';

export type MenuLanguage = 'original' | 'ur';

export function hasUrduMenuText(menu: PublicMenuResponse): boolean {
  return menu.categories.some(category => Boolean(category.name_ur?.trim())) ||
    menu.items.some(item => Boolean(item.name_ur?.trim() || item.description_ur?.trim()));
}

export function localizeMenu(menu: PublicMenuResponse, language: MenuLanguage): PublicMenuResponse {
  if (language !== 'ur') return menu;

  return {
    ...menu,
    categories: menu.categories.map(category => ({
      ...category,
      name: category.name_ur?.trim() || category.name,
    })),
    items: menu.items.map(item => ({
      ...item,
      name: item.name_ur?.trim() || item.name,
      description: item.description_ur?.trim() || item.description,
    })),
  };
}
