import { describe, expect, it } from 'vitest';
import { availableCheckoutModes, checkoutChannel, validateHandoffDetails, buildWhatsAppOrderLink, formatOrderMessage, getActiveOrdering, normalizePakistaniMobile } from './whatsappOrder';
import { reconcileLocalCart } from './cart';
import type { MenuItem } from '../types/menu';

const cart = [{ id: '1', name: 'Burger & fries', price: 600, quantity: 2, currency: 'PKR', poster_path: null }];

describe('WhatsApp ordering', () => {
  it('charges the current bundle price once per bundle and keeps per-bundle quantities', () => {
    const message = formatOrderMessage({
      restaurant: 'Test', mode: 'dine_in', table: '07', instructions: '',
      items: [{ ...cart[0], name: 'Test combo', price: 790, offer: {
        title: 'Test combo', original: 950, contents: [{ name: 'Fries', quantity: 2 }],
      } }],
    });
    expect(message).toContain('2 × Test combo (2 × Fries per bundle) — Rs 1,580');
    expect(message).toContain('Estimated total: Rs 1,580');
  });
  it.each(['0300 1234567', '+92 (300) 123-4567', '00923001234567', '923001234567'])('normalizes %s', phone => {
    expect(normalizePakistaniMobile(phone)).toBe('923001234567');
  });

  it.each(['0300A1234567', '0300123456', '+9230012345678', '+15551234567', ''])('rejects invalid or unsupported number %s', phone => {
    expect(normalizePakistaniMobile(phone)).toBeNull();
  });

  it('fails closed on disabled or invalid settings and keeps only supported modes', () => {
    expect(getActiveOrdering({ enabled: false, phone: '923001234567', modes: ['dine_in'] })).toBeNull();
    expect(getActiveOrdering({ enabled: true, phone: '0300', modes: ['dine_in'] })).toBeNull();
    expect(getActiveOrdering({ enabled: true, phone: '923001234567', modes: [] })).toBeNull();
    expect(getActiveOrdering({ enabled: true, phone: '923001234567', modes: ['delivery', 'dine_in', 'dine_in'] }))
      .toEqual({ phone: '923001234567', modes: ['dine_in', 'delivery'] });
  });

  it('encodes Unicode and query separators and formats table, lines and estimate', () => {
    const message = formatOrderMessage({
      restaurant: 'Demo Restaurant', mode: 'dine_in', table: '07', items: cart, instructions: 'Less spicy + no salt? 🌶️',
    });
    expect(message).toContain('Table: 07\n\n2 × Burger & fries — Rs 1,200');
    expect(message).toContain('Estimated total: Rs 1,200');
    const link = new URL(buildWhatsAppOrderLink('03001234567', message)!);
    expect(link.origin + link.pathname).toBe('https://wa.me/923001234567');
    expect([...link.searchParams]).toEqual([['text', message]]);
  });

  it('omits dine-in table and blank notes for takeaway', () => {
    expect(formatOrderMessage({ restaurant: 'Demo', mode: 'takeaway', table: '07', items: cart, instructions: '  ' }))
      .not.toMatch(/Table:|Instructions:/);
  });

  it('drops unavailable cart lines and picks up new prices without losing quantity', () => {
    const dish: MenuItem = { ...cart[0], category_id: 'menu', description: '', glb_path: null, usdz_path: null };
    const menu = [{ ...dish, price: 800 }, { ...dish, id: '2', is_available: false }];
    const result = reconcileLocalCart([...cart, { ...cart[0], id: '2' }], menu, 'PKR');
    expect(result.changed).toBe(true);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ ...cart[0], price: 800, lineKey: '1', sourceId: '1' });
  });
});

describe('checkout channel and draft details', () => {
  const enabled = { phone: '923000000000', modes: ['dine_in', 'takeaway', 'delivery'] as const };
  const settings = { ...enabled, modes: [...enabled.modes] };
  const details = { customerName: 'Example Diner', contact: '+92 (300) 000-0000', address: 'Example Street\nApartment 2' };

  it('allows dine-in and enabled takeaway from a table, but never delivery', () => {
    expect(availableCheckoutModes(true, settings)).toEqual(['dine_in', 'takeaway']);
    expect(checkoutChannel('dine_in', true, settings)).toBe('table');
    expect(checkoutChannel('takeaway', true, settings)).toBe('whatsapp');
    expect(checkoutChannel('delivery', true, settings)).toBeNull();
    expect(availableCheckoutModes(true, null)).toEqual(['dine_in']);
    expect(checkoutChannel('delivery', true, null)).toBeNull();
  });

  it('only allows enabled off-premise types without a table QR', () => {
    expect(availableCheckoutModes(false, null)).toEqual([]);
    expect(checkoutChannel(null, true, settings)).toBeNull();
    expect(availableCheckoutModes(false, settings)).toEqual(['takeaway', 'delivery']);
    expect(checkoutChannel('dine_in', false, settings)).toBeNull();
    expect(checkoutChannel('delivery', false, settings)).toBe('whatsapp');
    expect(checkoutChannel('dine_in', false, { ...settings, modes: ['takeaway'] })).toBeNull();
  });

  it('honors settings without replacing hidden order types with unavailable alternatives', () => {
    const deliveryOnly = { ...settings, modes: ['delivery'] as const };
    const scoped = { ...deliveryOnly, modes: [...deliveryOnly.modes] };
    expect(availableCheckoutModes(true, scoped)).toEqual(['dine_in']);
    expect(availableCheckoutModes(false, scoped)).toEqual(['delivery']);
    expect(availableCheckoutModes(false, { ...settings, modes: ['dine_in'] })).toEqual([]);
    expect(checkoutChannel('takeaway', true, scoped)).toBeNull();
  });

  it('tests contact and allows only delivery to require an address', () => {
    const blank = { customerName: '', contact: '', address: '' };
    expect(validateHandoffDetails('dine_in', blank)).toEqual({});
    expect(validateHandoffDetails('takeaway', blank)).toMatchObject({ customerName: expect.any(String), contact: expect.any(String), address: undefined });
    expect(validateHandoffDetails('delivery', blank)).toMatchObject({ address: expect.any(String) });
    expect(Object.values(validateHandoffDetails('delivery', details)).filter(Boolean)).toEqual([]);
    expect(validateHandoffDetails('delivery', { ...details, contact: '+92abc123456789' }).contact).toBeTruthy();
  });

  it('writes separate structured draft fields without leaking a table or a pickup address', () => {
    const base = { restaurant: 'Test', table: 'Only dine-in', items: cart, details, instructions: 'No chilli' };
    const delivered = formatOrderMessage({ ...base, mode: 'delivery' });
    expect(delivered).toContain('Name: Example Diner\nContact phone: +92 (300) 000-0000\nDelivery address: Example Street Apartment 2');
    expect(delivered).toContain('Instructions: No chilli');
    expect(delivered).toContain('Please confirm my order');
    expect(delivered).not.toContain('Table:');
    const pickup = formatOrderMessage({ ...base, mode: 'takeaway' });
    expect(pickup).toContain('Order type: Takeaway');
    expect(pickup).not.toMatch(/Table:|Delivery address:|Example Street/);
  });
});
