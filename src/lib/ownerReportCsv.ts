import type { OwnerAnalytics } from './ownerAnalytics';
import type { OwnerOperationsReport } from './ownerOperationsAnalytics';

export type OwnerReportKey = 'overview' | 'menu' | 'orders' | 'service' | 'feedback' | 'loyalty';
type Cell = string | number | null;
type Row = Cell[];
const escapeCell = (cell: Cell) => {
  if (typeof cell !== 'string') return cell === null ? '""' : String(cell);
  // Venue and dish labels are user-entered. Never export a string as a formula.
  const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(cell) ? "'" + cell : cell;
  return '"' + safe.replace(/"/g, '""') + '"';
};

export function makeOwnerReportCsv(key: OwnerReportKey, venue: string, menu: OwnerAnalytics | null, ops: OwnerOperationsReport | null) {
  const report = key === 'menu' ? menu : key === 'overview' ? menu && ops : ops;
  if (!report || (key === 'overview' && (!menu || !ops || menu.restaurant_id !== ops.restaurant_id
    || menu.start_date !== ops.start_date || menu.end_date !== ops.end_date || menu.days !== ops.days))) return null;
  const rows: Row[] = [];
  const add = (section: string, metric: string, value: Cell, date = '', label = '') => {
    rows.push([venue, report.start_date, report.end_date, 'UTC', key, section, metric, date, label, value]);
  };
  if (menu && (key === 'overview' || key === 'menu')) {
    for (const [metric,value] of Object.entries(menu.totals)) add('Recorded menu events', metric, value);
    if (key === 'menu') {
      for (const day of menu.daily) for (const metric of ['menu_open', 'item_view', 'ar_start', 'ar_failed'] as const) {
        add('Daily menu events', metric, day[metric], day.date);
      }
      for (const dish of menu.popular_dishes) add('Most-viewed dishes', 'Views', dish.views, '', dish.name);
      add('Recorded menu events', 'Unattributed dish views', menu.unattributed_dish_views);
    }
  }
  if (ops && (key === 'overview' || key === 'orders')) {
    for (const [metric,value] of Object.entries(ops.orders)) add('In-app order batches, not sales', metric, value);
    if (key === 'orders') for (const dish of ops.best_ordered_items) add('Most ordered dishes', 'Units', dish.quantity, '', dish.name);
  }
  if (ops && (key === 'overview' || key === 'service')) {
    const { by_kind, ...metrics } = ops.service;
    for (const [metric,value] of Object.entries(metrics)) add('Guest requests', metric, value);
    if (key === 'service') for (const { kind, ...metrics } of by_kind) {
      for (const [metric,value] of Object.entries(metrics)) add('Requests by type', metric, value, '', kind);
    }
  }
  if (ops && (key === 'overview' || key === 'feedback')) {
    for (const [metric,value] of Object.entries(ops.feedback)) add('Private feedback aggregates', metric, value);
  }
  if (ops && (key === 'overview' || key === 'loyalty')) {
    for (const [metric,value] of Object.entries(ops.loyalty)) add('Loyalty events, not payment', metric, value);
  }
  const header = ['Restaurant','Start date','End date','Time zone','Report','Section','Metric','Day','Item or type','Value'];
  return {
    filename: `foodlantern-${key}-${report.start_date}-to-${report.end_date}-utc.csv`,
    contents: '\uFEFF' + [header, ...rows].map(row => row.map(escapeCell).join(',')).join('\r\n') + '\r\n',
  };
}
