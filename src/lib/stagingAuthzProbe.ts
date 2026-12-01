/** Fixed, read-only staging authorization checks for the commercial-demo preview. */
export const STAGING_AUTHZ_CASES = {
  arsal: { id: 'be40a7a4-1fa6-4818-bc86-6cb120eca493', label: 'Arsal Staging' },
  m3: { id: '94621038-d891-48c2-836d-c644ce2a3295', label: 'M3 Isolation Demo' },
  assignedTable: '1',
  unassignedTable: '3',
  noAccessToken: '00000000-0000-0000-0000-000000000000',
} as const;

export type ProbeStatus = 'pass' | 'fail' | 'blocked';
export type ProbeResult = { name: string; status: ProbeStatus; code?: string };
export type ProbeResponse = { data: unknown | null; error: { code?: string } | null };
export interface StagingAuthzClient {
  auth: { getUser(): Promise<{ data: { user: unknown | null }; error: unknown | null }> };
  rpc(name: string, args?: Record<string, unknown>): Promise<ProbeResponse>;
}

function safeCode(code?: string): string {
  return code && /^[A-Z0-9_]{1,32}$/.test(code) ? code : 'NETWORK_OR_SERVER_ERROR';
}

export function classifyAllowedRead(response: ProbeResponse, expectsArray = false): ProbeResult['status'] {
  if (response.error) return 'fail';
  if (response.data === null || (expectsArray && !Array.isArray(response.data))) return 'fail';
  return 'pass';
}

export function classifyExplicitDenial(response: ProbeResponse): ProbeResult {
  if (response.error?.code === '42501') return { name: '', status: 'pass', code: '42501' };
  if (response.error) return { name: '', status: 'blocked', code: safeCode(response.error.code) };
  if (Array.isArray(response.data) && response.data.length === 0) {
    return { name: '', status: 'fail', code: 'EMPTY_IS_NOT_DENIAL' };
  }
  return { name: '', status: 'fail', code: response.data === null ? 'NO_EXPLICIT_DENIAL' : 'ACCESS_ALLOWED' };
}

function normalizedTable(value: unknown): string {
  return String(value).replace(/^table\s*/i, '').trim();
}

async function checkAllowedRead(client: StagingAuthzClient, name: string, restaurant: string): Promise<ProbeResult> {
  try {
    const response = await client.rpc('service_queue', { p_restaurant: restaurant });
    const status = classifyAllowedRead(response, true);
    return { name, status, ...(response.error ? { code: safeCode(response.error.code) } : status === 'fail' ? { code: 'UNEXPECTED_RESPONSE' } : {}) };
  } catch {
    return { name, status: 'blocked', code: 'NETWORK_OR_SERVER_ERROR' };
  }
}

async function checkDeniedRead(client: StagingAuthzClient, name: string, restaurant: string): Promise<ProbeResult> {
  try {
    return { ...classifyExplicitDenial(await client.rpc('service_queue', { p_restaurant: restaurant })), name };
  } catch {
    return { name, status: 'blocked', code: 'NETWORK_OR_SERVER_ERROR' };
  }
}

export async function runStagingAuthzProbe(client: StagingAuthzClient): Promise<ProbeResult[]> {
  let user: unknown | null;
  try {
    const auth = await client.auth.getUser();
    user = auth.error ? null : auth.data.user;
  } catch {
    user = null;
  }
  if (!user) return [{ name: 'Signed-in staging principal', status: 'fail', code: 'AUTH_REQUIRED' }];

  let memberships: unknown;
  try {
    const response = await client.rpc('service_restaurants');
    if (response.error || !Array.isArray(response.data)) {
      return [{ name: 'Authorized staging role and restaurant', status: 'fail', code: safeCode(response.error?.code) }];
    }
    memberships = response.data;
  } catch {
    return [{ name: 'Authorized staging role and restaurant', status: 'blocked', code: 'NETWORK_OR_SERVER_ERROR' }];
  }

  const rows = memberships as Array<{ id?: unknown; role?: unknown }>;
  const candidates = [
    { restaurant: STAGING_AUTHZ_CASES.arsal, role: 'owner' },
    { restaurant: STAGING_AUTHZ_CASES.m3, role: 'owner' },
    { restaurant: STAGING_AUTHZ_CASES.arsal, role: 'waiter' },
  ].filter(candidate => rows.some(row => row.id === candidate.restaurant.id && row.role === candidate.role));
  if (candidates.length !== 1) {
    return [{ name: 'Authorized staging role and restaurant', status: 'fail', code: candidates.length ? 'AMBIGUOUS_PRINCIPAL' : 'ROLE_MISMATCH' }];
  }

  const principal = candidates[0];
  const own = principal.restaurant;
  const other = own.id === STAGING_AUTHZ_CASES.arsal.id ? STAGING_AUTHZ_CASES.m3 : STAGING_AUTHZ_CASES.arsal;
  const results: ProbeResult[] = [{ name: `Signed-in ${own.label} ${principal.role}`, status: 'pass' }];
  results.push(await checkAllowedRead(client, `${own.label}: authorized service queue read`, own.id));
  results.push(await checkDeniedRead(client, `${other.label}: cross-tenant service queue read`, other.id));

  if (principal.role === 'waiter') {
    try {
      const catalog = await client.rpc('get_staff_order_catalog', { p_restaurant: own.id });
      const tables = catalog.data && typeof catalog.data === 'object'
        ? (catalog.data as { tables?: unknown }).tables : null;
      const tableKeys = Array.isArray(tables) ? tables.map(normalizedTable) : [];
      const assignedPass = !catalog.error && tableKeys.includes(STAGING_AUTHZ_CASES.assignedTable);
      results.push({ name: 'Waiter: assigned Table 1 catalog access', status: assignedPass ? 'pass' : 'fail',
        ...(!assignedPass ? { code: safeCode(catalog.error?.code) || (tableKeys.length ? 'ASSIGNED_TABLE_MISSING' : 'INVALID_CATALOG') } : {}) });
      const table3Present = tableKeys.includes(STAGING_AUTHZ_CASES.unassignedTable);
      results.push({ name: 'Waiter: unassigned Table 3 absent from authorized table list', status: catalog.error ? 'blocked' : table3Present || !assignedPass ? 'fail' : 'pass',
        ...(catalog.error ? { code: safeCode(catalog.error.code) } : table3Present ? { code: 'UNASSIGNED_TABLE_EXPOSED' } : !assignedPass ? { code: 'ASSIGNED_SCOPE_UNVERIFIED' } : {}) });
    } catch {
      results.push({ name: 'Waiter: assigned and unassigned table catalog scope', status: 'blocked', code: 'NETWORK_OR_SERVER_ERROR' });
    }

    try {
      const denial = await client.rpc('submit_staff_table_order', {
        p_restaurant: own.id,
        p_table: STAGING_AUTHZ_CASES.unassignedTable,
        p_access_token: STAGING_AUTHZ_CASES.noAccessToken,
        p_idempotency_key: crypto.randomUUID(),
        p_lines: [],
      });
      const classified = classifyExplicitDenial(denial);
      results.push({ ...classified, name: 'Waiter: server rejects Table 3 before order validation or writes' });
    } catch {
      results.push({ name: 'Waiter: server rejects Table 3 before order validation or writes', status: 'blocked', code: 'NETWORK_OR_SERVER_ERROR' });
    }
  }

  return results;
}

