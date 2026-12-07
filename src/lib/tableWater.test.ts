import { describe, expect, it } from 'vitest';
import { bottledWaterItem, canBeBottledWater, noTableWater, readTableWater } from './tableWater';

const item = { id:'a0000000-0000-0000-0000-000000000001', category_id:'drinks', name:'Bottle',
  description:'Still water', price:60, poster_path:null, glb_path:null, usdz_path:null, is_available:true };
const config = { complimentary:false, bottled_item_id:item.id };
describe('table water configuration', () => {
  it('requires explicit configuration rather than inferring water from names', () => {
    expect(bottledWaterItem(noTableWater, [item])).toBeUndefined();
    expect(bottledWaterItem(config, [{...item,id:'a0000000-0000-0000-0000-000000000002'}])).toBeUndefined();
  });
  it('preserves configured live menu options and does not invent a charge', () => {
    const live = { ...item, price:115, order_options: [] };
    expect(bottledWaterItem(config,[live])).toBe(live);
  });
  it.each([{ price:0 }, { price:-1 }, { price:NaN }, { is_available:false }, { is_archived:true }])('filters unavailable or unpriced bottles %j', changes => {
    expect(canBeBottledWater({ ...item, ...changes })).toBe(false);
  });
  it('validates exact boolean and item ID types', () => {
    expect(readTableWater(config)).toEqual(config);
    expect(readTableWater(noTableWater)).toEqual(noTableWater);
    expect(() => readTableWater({...config, complimentary:'true'})).toThrow();
    expect(() => readTableWater({...config, bottled_item_id:'guess'})).toThrow();
  });
});
