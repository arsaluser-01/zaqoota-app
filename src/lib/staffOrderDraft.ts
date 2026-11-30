export type StaffDraftAmount = { quantity: number; price: number };

/** A local preview only; the server recalculates promotions and final prices. */
export function summarizeStaffDraft(lines: StaffDraftAmount[]) {
  return lines.reduce((summary, line) => ({
    itemCount: summary.itemCount + line.quantity,
    subtotal: summary.subtotal + line.quantity * line.price,
  }), { itemCount: 0, subtotal: 0 });
}
