export const actions = {
  waiter: 'Call waiter',
  bill: 'Ask for the bill',
  water: 'Ask for water',
  assistance: 'Ask for assistance',
};

export const statuses = {
  pending: 'Waiting for staff',
  accepted: 'Staff on the way',
  completed: 'Completed',
  expired: 'Request expired',
};

export type ServiceKind = keyof typeof actions;
export function isServiceActionDisabled(kind: ServiceKind, busyKinds: ReadonlySet<ServiceKind>, alreadyOpen: boolean): boolean {
  return busyKinds.has(kind) || alreadyOpen;
}
export type Receipt = { kind: ServiceKind; status: keyof typeof statuses };
export type ServiceRequest = Receipt & {
  id: string;
  table_key: string;
  created_at: string;
  accepted_at: string | null;
  completed_at: string | null;
  accepted_by: string | null;
  assigned_to?: string | null;
  escalated_at?: string | null;
  dispatched_by?: string | null;
  dispatched_at?: string | null;
  completed_by?: string | null;
};
export type ServiceRole = 'owner' | 'manager' | 'waiter';
export type ServiceRestaurant = { id: string; name: string; owner: boolean; role: ServiceRole; tables: string[]; display_name?: string };

export function parseServiceTokens(raw: string | null): string[] {
  if (!raw) return [];
  let values: unknown;
  try { values = JSON.parse(raw); } catch { values = [raw]; }
  const tokens = Array.isArray(values) ? values : [values];
  return [...new Set(tokens.filter((value): value is string => typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)))].slice(-6);
}

export function serializeServiceTokens(tokens: string[]): string {
  return JSON.stringify([...new Set(tokens)].slice(-6));
}

export const button = 'min-h-[44px] rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold disabled:opacity-50';
export const input = 'min-h-[44px] w-full rounded-xl border border-current/25 bg-transparent px-3 text-sm';
