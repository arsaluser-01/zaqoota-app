import type { PublicMenuResponse } from '../types/menu';

export type MenuLanguage = 'original' | 'ur';

export function hasUrduMenuText(menu: PublicMenuResponse): boolean {
  return menu.categories.some(category => Boolean(category.name_ur?.trim())) ||
    menu.items.some(item => Boolean(item.name_ur?.trim() || item.description_ur?.trim() ||
      item.order_options?.some(group => group.name_ur?.trim() || group.choices.some(choice => choice.name_ur?.trim()))));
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
      order_options: item.order_options?.map(group => ({
        ...group,
        name: group.name_ur?.trim() || group.name,
        choices: group.choices.map(choice => ({ ...choice, name: choice.name_ur?.trim() || choice.name })),
      })),
    })),
  };
}

/** Keep untranslated interface and fallback strings in their original language. */
export function menuTextAttributes(text?: string | null, urdu?: string | null):
  { dir: 'auto' | 'rtl'; lang?: 'ur' } {
  const rendered = text?.trim();
  if (rendered && rendered === urdu?.trim() && /\p{Script=Arabic}/u.test(rendered)) {
    return { dir: 'rtl', lang: 'ur' };
  }
  return { dir: 'auto' };
}
