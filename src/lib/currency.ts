export const CURRENCY_CODE = 'PKR';
export const CURRENCY_LABEL = 'Rs';

const rupeeNumberFormat = new Intl.NumberFormat('en-PK', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Menu prices are stored in Pakistani rupees; no exchange-rate conversion. */
export function formatPrice(amount: number): string {
  return `${CURRENCY_LABEL} ${rupeeNumberFormat.format(amount)}`;
}

/** Match the database's non-negative PKR price scale without float multiplication noise. */
export function isValidMenuPrice(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10_000_000 &&
    Math.round(value * 100) / 100 === value;
}
