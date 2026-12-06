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
  escalation_level?: 'normal' | 'reminder' | 'overdue' | 'critical';
};

/** Keep every supported server-returned request visible; do not filter by request kind. */
export function supportedServiceRequests(value: unknown): ServiceRequest[] {
  if (!Array.isArray(value)) return [];
  return value.filter((row): row is ServiceRequest => {
    if (!row || typeof row !== 'object') return false;
    const candidate = row as Record<string, unknown>;
    return typeof candidate.id === 'string' && typeof candidate.table_key === 'string' &&
      typeof candidate.created_at === 'string' &&
      (candidate.accepted_at === null || typeof candidate.accepted_at === 'string') &&
      (candidate.completed_at === null || typeof candidate.completed_at === 'string') &&
      (candidate.accepted_by === null || typeof candidate.accepted_by === 'string') &&
      typeof candidate.kind === 'string' && Object.prototype.hasOwnProperty.call(actions, candidate.kind) &&
      typeof candidate.status === 'string' && Object.prototype.hasOwnProperty.call(statuses, candidate.status);
  });
}

export function listenForQueueWake(windowTarget: EventTarget, documentTarget: EventTarget, refresh: () => void) {
  const onWake: EventListener = () => refresh();
  windowTarget.addEventListener('focus', onWake);
  windowTarget.addEventListener('online', onWake);
  documentTarget.addEventListener('visibilitychange', onWake);
  return () => {
    windowTarget.removeEventListener('focus', onWake);
    windowTarget.removeEventListener('online', onWake);
    documentTarget.removeEventListener('visibilitychange', onWake);
  };
}

export function serviceRequestUrgency(request: ServiceRequest, now = Date.now()) {
  return request.escalation_level ?? requestUrgency(request.created_at, now);
}
export function isOpenServiceRequest(row: Pick<ServiceRequest, 'status'>): boolean {
  return row.status === 'pending' || row.status === 'accepted';
}

export function countServiceRequestsNeedingAttention(rows: readonly ServiceRequest[], now = Date.now()): number {
  return rows.filter(row => {
    if (row.status === 'pending') return true;
    if (row.status !== 'accepted') return false;
    const urgency = serviceRequestUrgency(row, now);
    return urgency === 'overdue' || urgency === 'critical';
  }).length;
}

export type ServiceRole = 'owner' | 'manager' | 'waiter';
export type ServiceRestaurant = { id: string; name: string; owner: boolean; role: ServiceRole; tables: string[]; display_name?: string; availability?: 'available' | 'break' | 'off_shift' };

/** Keep pane and queue state only while the selected workspace and role are unchanged. */
export function staffWorkspaceKey(restaurant: Pick<ServiceRestaurant, 'id' | 'role' | 'owner'>): string {
  return JSON.stringify([restaurant.id, restaurant.role, restaurant.owner]);
}

export function requestAgeMinutes(createdAt: string, now = Date.now()): number {
  const value = Date.parse(createdAt);
  return Number.isFinite(value) ? Math.max(0, Math.floor((now - value) / 60_000)) : 0;
}

export function requestUrgency(createdAt: string, now = Date.now()): 'normal' | 'reminder' | 'overdue' | 'critical' {
  const age = requestAgeMinutes(createdAt, now);
  return age >= 15 ? 'critical' : age >= 10 ? 'overdue' : age >= 5 ? 'reminder' : 'normal';
}

const isServiceToken = (value: unknown): value is string => typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export function parsePendingServiceTokens(raw: string | null): Partial<Record<ServiceKind, string>> {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(Object.keys(actions).flatMap(kind => {
      const token = (value as Record<string, unknown>)[kind];
      return isServiceToken(token) ? [[kind, token]] : [];
    }));
  } catch {
    return {};
  }
}

export function parseServiceTokens(raw: string | null): string[] {
  if (!raw) return [];
  let values: unknown;
  try { values = JSON.parse(raw); } catch { values = [raw]; }
  const tokens = Array.isArray(values) ? values : [values];
  return [...new Set(tokens.filter(isServiceToken))].slice(-6);
}

export function serializeServiceTokens(tokens: string[]): string {
  return JSON.stringify([...new Set(tokens)].slice(-6));
}

export const button = 'min-h-[44px] rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold disabled:opacity-50';
export const input = 'min-h-[44px] w-full rounded-xl border border-current/25 bg-transparent px-3 text-sm';
