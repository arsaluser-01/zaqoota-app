export type OwnerCategorySelection = { restaurantId: string; categoryId: string };

/** Keep the category picker and the rendered list on the same valid filter. */
export function resolveOwnerCategoryFilter(
  selection: OwnerCategorySelection | null,
  restaurantId: string,
  categories: readonly { id: string | number }[],
): string {
  if (!selection || selection.restaurantId !== restaurantId) return 'all';
  return categories.some(category => String(category.id) === selection.categoryId) ? selection.categoryId : 'all';
}
