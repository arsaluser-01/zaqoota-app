import { restaurantIdValid } from './adminNavigation';
import { operatorReport, withOperatorCheckTimeout } from './operator';

export const attentionIssueCodes = ['expired', 'capacity', 'empty_menu', 'renewal', 'ar_setup', 'no_agreement'] as const;
type Issue = typeof attentionIssueCodes[number];
type Row = { id: string; name: string; issues: Issue[] };
export type AdminAttentionReport = { total: number; rows: Row[] };
const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

export function parseAdminAttention(data: unknown): AdminAttentionReport {
  const invalid = () => Error('The attention queue returned incomplete data.');
  if (!isObject(data) || typeof data.total !== 'number' || !Number.isSafeInteger(data.total) || data.total < 0 ||
    !Array.isArray(data.rows) || data.rows.length !== Math.min(data.total, 20)) throw invalid();
  const seen = new Set<string>();
  const rows: Row[] = data.rows.map((row: unknown) => {
    if (!isObject(row) || typeof row.id !== 'string' || !restaurantIdValid(row.id) || seen.has(row.id.toLowerCase()) ||
      typeof row.name !== 'string' || !row.name.trim() || !Array.isArray(row.issues) || !row.issues.length ||
      row.issues.some(issue => !(attentionIssueCodes as readonly unknown[]).includes(issue)) ||
      new Set(row.issues).size !== row.issues.length) throw invalid();
    seen.add(row.id.toLowerCase());
    return { id: row.id, name: row.name, issues: row.issues as Issue[] };
  });
  return { total: data.total, rows };
}

export async function readAdminAttention(client: Parameters<typeof operatorReport>[0]) {
  return parseAdminAttention(await withOperatorCheckTimeout(() => operatorReport(client, 'get_operator_attention')));
}
