export type WaiterWorkload = {
  id: string;
  display_name: string | null;
  email: string;
  availability?: string;
  tables: string[];
  active_sessions?: number;
  open_requests: number;
};

function count(value: number | undefined): number {
  return Number.isFinite(value) ? Math.max(0, Math.trunc(value!)) : 0;
}

/** Recommend an available waiter for a previously unassigned table.
 * Current sessions and open service tasks are the primary load measure;
 * assigned table count breaks ties. The caller still performs the normal
 * manager-authorized assignment RPC. */
export function recommendLightestAvailableWaiter(
  staff: WaiterWorkload[],
  table: string,
): WaiterWorkload | null {
  if (!table) return null;
  return staff
    .filter(member => member.availability === 'available' && !member.tables.includes(table))
    .slice()
    .sort((a, b) =>
      (count(a.active_sessions) + count(a.open_requests)) - (count(b.active_sessions) + count(b.open_requests)) ||
      a.tables.length - b.tables.length ||
      a.id.localeCompare(b.id),
    )[0] ?? null;
}
