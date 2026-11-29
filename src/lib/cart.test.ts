import { describe, expect, it } from 'vitest';
import { reconcileLocalCart, calculateCartTotals, applyBundleUpgrade } from './cart';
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
  it('replaces only the matching loose quantities when a customer chooses a bundle upgrade', () => {
    const bundle: MenuItem = { id: 'bundle:meal', category_id: '', name: 'Biryani & Cooler', price: 890, description: '',
      poster_path: null, glb_path: null, usdz_path: null,
      offer: { original: 1040, title: 'Save Rs 150', contents: [
        { id: 'biryani', name: 'Chicken Biryani', quantity: 1 },
        { id: 'cooler', name: 'Mint Lemonade', quantity: 1 },
      ] } };
    const cart: CartItem[] = [
      { id: 'biryani', name: 'Chicken Biryani', price: 720, currency: 'PKR', poster_path: null, quantity: 2 },
      { id: 'cooler', name: 'Mint Lemonade', price: 320, currency: 'PKR', poster_path: null, quantity: 1 },
      { id: 'kheer', name: 'Kheer', price: 280, currency: 'PKR', poster_path: null, quantity: 1 },
    ];
    const result = applyBundleUpgrade(cart, bundle, 'PKR');
    expect(result).toMatchObject([
      { id: 'biryani', quantity: 1 },
      { id: 'kheer', quantity: 1 },
      { id: 'bundle:meal', quantity: 1, price: 890 },
    ]);
    expect(calculateCartTotals(result ?? [])).toEqual({ totalCount: 3, totalAmount: 1890 });
  });
  it('does not offer a bundle replacement when none of its dishes are selected', () => {
    const bundle: MenuItem = { id: 'bundle:meal', category_id: '', name: 'Biryani & Cooler', price: 890, description: '',
      poster_path: null, glb_path: null, usdz_path: null,
      offer: { original: 1040, title: 'Save Rs 150', contents: [{ id: 'biryani', name: 'Chicken Biryani', quantity: 1 }] } };
    expect(applyBundleUpgrade([saved], bundle, 'PKR')).toBeNull();
  });
  it('requires every bundle component before replacing a selection', () => {
    const bundle: MenuItem = { id: 'bundle:meal', category_id: '', name: 'Biryani & Cooler', price: 890, description: '',
      poster_path: null, glb_path: null, usdz_path: null,
      offer: { original: 1040, title: 'Save Rs 150', contents: [
        { id: 'biryani', name: 'Chicken Biryani', quantity: 1 },
        { id: 'cooler', name: 'Mint Lemonade', quantity: 1 },
      ] } };
    expect(applyBundleUpgrade([{ ...saved, id: 'biryani' }], bundle, 'PKR')).toBeNull();
  });
});
