import { calculateCartTotals } from './cart';
import { formatPrice } from './currency';
import type { CartItem } from '../types/cart';

export const orderingModes = {
  dine_in: 'Dine-in',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
} as const;
export type OrderingMode = keyof typeof orderingModes;
export type OrderingSettings = { enabled: boolean; phone: string | null; modes: OrderingMode[] };
export type ActiveOrdering = { phone: string; modes: OrderingMode[] };
export const defaultOrdering: OrderingSettings = { enabled: false, phone: null, modes: [] };

export function availableCheckoutModes(hasTableQr: boolean, ordering: ActiveOrdering | null): OrderingMode[] {
  const choices: OrderingMode[] = hasTableQr ? ['dine_in', 'takeaway'] : ['takeaway', 'delivery'];
  return choices.filter(mode => mode === 'dine_in' || ordering?.modes.includes(mode));
}

export function checkoutChannel(mode: OrderingMode | null, hasTableQr: boolean, ordering: ActiveOrdering | null) {
  if (!mode || !availableCheckoutModes(hasTableQr, ordering).includes(mode)) return null;
  return mode === 'dine_in' ? 'table' as const : 'whatsapp' as const;
}

export function normalizePakistaniMobile(value: string): string | null {
  const digits = value.trim().replace(/[\s()-]/g, '');
  if (/^03\d{9}$/.test(digits)) return '92' + digits.slice(1);
  if (/^\+?923\d{9}$/.test(digits)) return digits.replace(/^\+/, '');
  if (/^00923\d{9}$/.test(digits)) return digits.slice(2);
  return null;
}

export function getActiveOrdering(settings: OrderingSettings | null): ActiveOrdering | null {
  if (!settings?.enabled || typeof settings.phone !== 'string' || !Array.isArray(settings.modes)) return null;
  const phone = normalizePakistaniMobile(settings.phone);
  const modes = (Object.keys(orderingModes) as OrderingMode[]).filter(mode => settings.modes.includes(mode));
  return phone && modes.length ? { phone, modes } : null;
}

type MessageInput = {
  restaurant: string;
  mode: OrderingMode;
  table: string | null;
  items: CartItem[];
  instructions: string;
  details?: HandoffDetails;
};

function singleLine(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

export type HandoffDetails = { customerName: string; contact: string; address: string };

export function validateHandoffDetails(mode: OrderingMode, details: HandoffDetails) {
  if (mode === 'dine_in') return {};
  const contact = singleLine(details.contact).replace(/[\s()-]/g, '');
  return {
    customerName: !singleLine(details.customerName) || details.customerName.length > 100 ? 'Enter your name.' : undefined,
    contact: details.contact.length > 32 || !/^\+?\d{7,15}$/.test(contact) ? 'Enter a phone number with 7 to 15 digits.' : undefined,
    address: mode === 'delivery' && (!singleLine(details.address) || details.address.length > 300)
      ? 'Enter the address where the restaurant should deliver.' : undefined,
  };
}

export function formatOrderMessage({ restaurant, mode, table, items, instructions, details }: MessageInput) {
  const notes = singleLine(instructions).slice(0, 500);
  const customerName = mode !== 'dine_in' && details ? singleLine(details.customerName).slice(0, 100) : '';
  const contact = mode !== 'dine_in' && details ? singleLine(details.contact).slice(0, 32) : '';
  const address = mode === 'delivery' && details ? singleLine(details.address).slice(0, 300) : '';
  return [
    "Hello! I'd like to place an order.",
    '',
    'Restaurant: ' + singleLine(restaurant),
    'Order type: ' + orderingModes[mode],
    ...(mode === 'dine_in' && table?.trim() ? ['Table: ' + singleLine(table).slice(0, 64)] : []),
    ...(customerName ? ['Name: ' + customerName] : []),
    ...(contact ? ['Contact phone: ' + contact] : []),
    ...(address ? ['Delivery address: ' + address] : []),
    '',
    ...items.map(item => {
      const contents = item.offer?.contents?.map(part => `${part.quantity} × ${singleLine(part.name)}`).join(', ');
      const label = singleLine(item.name) + (contents ? ' (' + contents + ' per bundle)' : '');
      return `${item.quantity} × ${label} — ${formatPrice(calculateCartTotals([item]).totalAmount)}`;
    }),
    '',
    'Estimated total: ' + formatPrice(calculateCartTotals(items).totalAmount),
    ...(notes ? ['Instructions: ' + notes] : []),
    '',
    'Please confirm my order. Thank you!',
  ].join('\n');
}

export function buildWhatsAppOrderLink(phone: string, message: string): string | null {
  const number = normalizePakistaniMobile(phone);
  // URLSearchParams converts lone surrogates to valid Unicode while preserving the text on decode.
  return number ? 'https://wa.me/' + number + '?' + new URLSearchParams({ text: message }).toString().replaceAll('+', '%20') : null;
}
