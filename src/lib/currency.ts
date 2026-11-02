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
