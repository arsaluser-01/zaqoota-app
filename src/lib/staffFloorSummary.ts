export function summarizeStaffFloor(input: {
  tables: string[];
  sessions: { table_key: string; status: string }[];
  requests: { table_key: string; status: string }[];
  assignedTables?: string[];
}) {
  const tableSet = new Set(input.tables);
  const activeSessions = input.sessions.filter(session => tableSet.has(session.table_key) && session.status === 'open').length;
  const openRequests = input.requests.filter(request => tableSet.has(request.table_key) && request.status !== 'completed').length;
  const assigned = input.assignedTables === undefined ? undefined : new Set(input.assignedTables);
  const unassigned = assigned === undefined ? undefined : input.tables.filter(table => !assigned.has(table)).length;
  return { activeSessions, qrReady: Math.max(0, input.tables.length - activeSessions), openRequests, unassigned };
}
