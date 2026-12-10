export type WaiterWorkload = {
  id: string;
  display_name: string | null;
  email: string;
  availability?: string;
  tables: string[];
  coverage_tables?: string[];
  active_sessions?: number;
  open_requests: number;
};

export type WaiterRecommendation =
  | { status: 'ready'; waiter: WaiterWorkload & { active_sessions: number } }
  | { status: 'no_table' | 'already_covered' | 'no_available' | 'unverified' };

export function isWorkloadCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isTableList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(table => typeof table === 'string' && table.length > 0)
    && new Set(value).size === value.length;
}

export function confirmedActiveSessions(member: WaiterWorkload): number | null {
  const coverage = member.coverage_tables;
  const sessions = member.active_sessions;
  return isTableList(member.tables) && isTableList(coverage) && coverage.length === member.tables.length
    && coverage.every(table => member.tables.includes(table)) && isWorkloadCount(sessions) ? sessions : null;
}

/** Use confirmed work only. Active session counts come from the fixed roster.
 * When that differs from actual coverage, don't mistake uncounted Shared floor
 * work for spare capacity. The manager can still choose a waiter manually. */
export function evaluateWaiterRecommendation(staff: readonly WaiterWorkload[], table: string): WaiterRecommendation {
  if (!table) return { status: 'no_table' };
  const ids = new Set<string>();
  const candidates: Array<{ waiter: WaiterWorkload & { active_sessions: number }; load: number }> = [];
  for (const member of staff) {
    if (!member || typeof member.id !== 'string' || !member.id.trim() || member.id !== member.id.trim() ||
        ids.has(member.id) || !isTableList(member.tables)) return { status: 'unverified' };
    ids.add(member.id);
  }
  if (staff.some(member => member.tables.includes(table) ||
      (isTableList(member.coverage_tables) && member.coverage_tables.includes(table)))) return { status: 'already_covered' };

  for (const member of staff) {
    if (member.availability === 'break' || member.availability === 'off_shift') continue;
    if (member.availability !== 'available') return { status: 'unverified' };
    const sessions = confirmedActiveSessions(member);
    const requests = member.open_requests;
    if (sessions === null || !isWorkloadCount(requests) || !isWorkloadCount(sessions + requests)) return { status: 'unverified' };
    candidates.push({ waiter: { ...member, active_sessions: sessions }, load: sessions + requests });
  }
  if (!candidates.length) return { status: 'no_available' };
  candidates.sort((a, b) => a.load - b.load ||
    a.waiter.tables.length - b.waiter.tables.length || a.waiter.id.localeCompare(b.waiter.id));
  return { status: 'ready', waiter: candidates[0].waiter };
}
