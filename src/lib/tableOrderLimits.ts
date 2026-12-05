// Mirrors the shared guest and staff submit_table_order database limits.
// This is early feedback only; the database still validates every request.
export const TABLE_ORDER_LIMITS = { lineQuantity: 20, lines: 20, units: 50 } as const;

export function tableOrderLimitNotice(lines: readonly { quantity: number }[]): string | null {
  const { lineQuantity, lines: maxLines, units: maxUnits } = TABLE_ORDER_LIMITS;
  if (lines.length > maxLines) return `Remove a selection to send this order. Each order allows up to ${maxLines} selections.`;
  let units = 0;
  for (const { quantity } of lines) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) return 'Remove and re-add the selection with an invalid quantity.';
    if (quantity > lineQuantity) return `Reduce any selection above ${lineQuantity} units before sending.`;
    units += quantity;
  }
  return units > maxUnits ? `Remove ${units - maxUnits} units or send them as a separate order. Each order allows up to ${maxUnits} units.` : null;
}
