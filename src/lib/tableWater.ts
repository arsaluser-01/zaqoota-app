import type { MenuItem } from '../types/menu';

export type TableWater = { complimentary: boolean; bottled_item_id: string | null };
const validUuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const noTableWater: TableWater = { complimentary: false, bottled_item_id: null };

export function readTableWater(value: unknown): TableWater {
  if (!value || typeof value !== 'object') throw new Error('Water settings did not load.');
  const { complimentary, bottled_item_id } = value as Record<string, unknown>;
  if (typeof complimentary !== 'boolean' ||
    !(bottled_item_id === null || (typeof bottled_item_id === 'string' && validUuid.test(bottled_item_id)))) {
    throw new Error('Water settings did not load.');
  }
  return { complimentary, bottled_item_id };
}

export function canBeBottledWater(item: Pick<MenuItem, 'id' | 'price' | 'is_archived' | 'is_available'>): boolean {
  return validUuid.test(String(item.id)) && !item.is_archived && item.is_available !== false &&
    Number.isFinite(item.price) && item.price > 0;
}

export function bottledWaterItem(config: TableWater, items: MenuItem[]): MenuItem | undefined {
  return config.bottled_item_id ? items.find(item => String(item.id) === config.bottled_item_id && canBeBottledWater(item)) : undefined;
}
