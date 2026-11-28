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
export type Receipt = { kind: ServiceKind; status: keyof typeof statuses };
export type ServiceRequest = Receipt & {
  id: string;
  table_key: string;
  created_at: string;
  accepted_at: string | null;
  completed_at: string | null;
  accepted_by: string | null;
};
export type ServiceRole = 'owner' | 'manager' | 'waiter';
export type ServiceRestaurant = { id: string; name: string; owner: boolean; role: ServiceRole; tables: string[] };

export const button = 'min-h-[44px] rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold disabled:opacity-50';
export const input = 'min-h-[44px] w-full rounded-xl border border-current/25 bg-transparent px-3 text-sm';
