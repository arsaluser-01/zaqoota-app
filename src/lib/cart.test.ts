import { describe, expect, it } from 'vitest';
import { reconcileLocalCart, calculateCartTotals } from './cart';
import { MenuItem } from '../types/menu';
import { CartItem } from '../types/cart';

const dish: MenuItem = { id: 'dish', category_id: 'category', name: 'Fresh name', description: '',
  price: 550, poster_path: 'new.jpg', glb_path: null, usdz_path: null };
const saved: CartItem = { id: 'dish', name: 'Old name', price: 450, poster_path: 'old.jpg', currency: 'PKR', quantity: 2 };
describe('saved local selection reconciliation', () => {
  it('refreshes snapshots and recalculates estimates without losing quantities', () => {
    const result = reconcileLocalCart([saved], [dish], 'PKR');
    expect(result.changed).toBe(true);
    expect(result.items[0]).toMatchObject({ name: 'Fresh name', price: 550, quantity: 2, poster_path: 'new.jpg' });
    expect(calculateCartTotals(result.items).totalAmount).toBe(1100);
    expect(saved.price).toBe(450);
  });
  it('removes deleted, unavailable or archived dishes omitted by the public RPC', () => {
    expect(reconcileLocalCart([saved], [], 'PKR')).toEqual({ items: [], changed: true });
    expect(reconcileLocalCart([saved], [{ ...dish, is_archived: true }], 'PKR').items).toEqual([]);
  });
  it('does not warn for an unchanged menu or numeric/string-equivalent IDs', () => {
    const item = { ...dish, id: 42 };
    const cart = { ...saved, ...item, id: '42', currency: 'PKR' };
    expect(reconcileLocalCart([cart], [item], 'PKR').changed).toBe(false);
  });
  it('rejects malformed persisted quantities and invalid current prices', () => {
    for (const quantity of [NaN, Infinity, 0, -1, 0.5]) {
      expect(reconcileLocalCart([{ ...saved, quantity }], [dish], 'PKR').items).toEqual([]);
    }
    expect(reconcileLocalCart([saved], [{ ...dish, price: NaN }], 'PKR').items).toEqual([]);
  });
  it('never carries a dish into a different restaurant menu', () => {
    expect(reconcileLocalCart([saved], [{ ...dish, id: 'another-dish' }], 'PKR').items).toEqual([]);
  });
});
