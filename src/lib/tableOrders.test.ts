import { describe, expect, it, vi } from 'vitest';
import { toTableOrderLines } from './tableOrders';
import type { CartItem } from '../types/cart';

vi.mock('./supabase', () => ({ supabase: null }));

describe('table order submission payload', () => {
  it('sends only dish identity and quantity, never client-supplied prices or labels', () => {
    const items = [
      { id: 'dish-a', quantity: 2, name: 'Untrusted name', price: 0.01, currency: 'PKR', poster_path: null },
      { id: 'dish-bundle', quantity: 1, name: 'Bundle', price: 1, currency: 'PKR', poster_path: null },
    ] as CartItem[];
    expect(toTableOrderLines(items)).toEqual([
      { id: 'dish-a', quantity: 2 },
      { id: 'dish-bundle', quantity: 1 },
    ]);
  });
});
