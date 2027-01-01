import { type ReactNode, useEffect, useId, useState } from 'react';
import { ArrowUpRight, Check, ChevronRight, ClipboardList, TriangleAlert } from 'lucide-react';
import { readAdminAttention, type AdminAttentionReport } from '../../lib/adminAttention';

const labels = {
  expired: 'Agreement expired',
  capacity: 'Over plan capacity',
  empty_menu: 'Published menu is empty',
  renewal: 'Renewal within 7 days',
  ar_setup: 'AR needs an approved model',
  no_agreement: 'No agreement assigned',
} as const;
const tones = {
  critical: 'bg-red-50 text-red-800 dark:bg-red-950/70 dark:text-red-200',
  warning: 'bg-amber-50 text-amber-950 dark:bg-amber-950/70 dark:text-amber-200',
  neutral: 'bg-[#EEF2EB] text-[#334B3B] dark:bg-[#29392E] dark:text-[#D2E1D3]',
} as const;
const tone = {
  expired: 'critical', capacity: 'warning', empty_menu: 'warning', renewal: 'warning',
  ar_setup: 'neutral', no_agreement: 'neutral',
} as const;

type QueueState = { kind: 'loading' | 'error' } | { kind: 'ready'; report: AdminAttentionReport };
type PanelProps = {
  children?: ReactNode;
  compact?: boolean;
  onOpen: (id: string) => void;
  onViewAll: () => void;
};

export function AdminAttentionPanel({ state, children, compact = false, onOpen, onViewAll, onRetry }: PanelProps & {
  state: QueueState;
  onRetry: () => void;
}) {
  const heading = useId();
  const report = state.kind === 'ready' ? state.report : null;
  const rows = report?.rows ?? [];
  const preview = compact ? rows.slice(0, 3) : rows;
  const more = compact ? rows.slice(3) : [];
  const entry = ({ id, name, issues }: AdminAttentionReport['rows'][number]) => (
    <li key={id} className="min-w-0">
      <button type="button" onClick={() => onOpen(id)} className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-[#F2F5EF] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#526B58] dark:hover:bg-[#25332B] sm:px-3">
        <span className="flex min-w-0 grow flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-0 break-words text-sm font-semibold [overflow-wrap:anywhere]">{name}</span>
          <span className="flex min-w-0 flex-wrap gap-1">
            {issues.map(issue => <span key={issue} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tones[tone[issue]]}`}>{labels[issue]}</span>)}
          </span>
        </span>
        <ChevronRight size={17} aria-hidden="true" className="shrink-0 opacity-70" />
      </button>
    </li>
  );

  return (
    <section className="rounded-2xl border border-paper-border bg-white p-3 dark:border-night-border dark:bg-night-panel sm:p-4" aria-labelledby={heading}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#EEF2EB] text-[#334B3B] dark:bg-[#29392E] dark:text-[#D2E1D3]">
            <ClipboardList size={16} aria-hidden="true" />
          </span>
          <h3 id={heading} className="font-bold">Needs attention</h3>
          {report && report.total > 0 && <span className="rounded-full bg-[#F4F1E8] px-2 py-0.5 text-xs font-semibold text-[#624C26] dark:bg-[#382F1D] dark:text-[#F3DEA5]">{report.total} flagged</span>}
        </div>
        <button type="button" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[#334B3B] hover:bg-[#F2F5EF] focus-visible:outline-2 focus-visible:outline-[#526B58] dark:text-[#D2E1D3] dark:hover:bg-[#25332B]" onClick={onViewAll}>
          All restaurants <ArrowUpRight size={14} aria-hidden="true" />
        </button>
      </div>
      {children}
      <div className="mt-1" aria-live="polite">
        {state.kind === 'loading' && <p role="status" className="px-2 py-2 text-sm opacity-75">Checking restaurants…</p>}
        {state.kind === 'error' && (
          <div className="flex flex-wrap items-center justify-between gap-x-2 rounded-lg bg-amber-50 px-3 text-amber-950 dark:bg-amber-950/70 dark:text-amber-200">
            <p className="flex items-center gap-2 py-2 text-sm"><TriangleAlert size={16} aria-hidden="true" /> Couldn’t load the queue.</p>
            <button type="button" className="min-h-11 px-2 text-sm font-semibold underline" onClick={onRetry}>Retry</button>
          </div>
        )}
        {report && (report.total === 0 ? (
          <p className="flex items-center gap-2 rounded-lg bg-[#F2F5EF] px-3 py-3 text-sm text-[#334B3B] dark:bg-[#25332B] dark:text-[#D2E1D3]"><Check size={17} aria-hidden="true" /> No issues flagged.</p>
        ) : (
          <>
            <ul className="divide-y divide-paper-border dark:divide-night-border">{preview.map(entry)}</ul>
            {more.length > 0 && <details className="border-t border-paper-border dark:border-night-border">
              <summary className="min-h-11 cursor-pointer px-2 py-3 text-sm font-semibold">Show {more.length} more</summary>
              <ul className="divide-y divide-paper-border dark:divide-night-border">{more.map(entry)}</ul>
            </details>}
            {report.total > rows.length && <p className="px-2 pt-2 text-xs opacity-75">Queue limited to {rows.length} restaurants. Open the directory for the full list.</p>}
          </>
        ))}
      </div>
    </section>
  );
}

export default function AdminAttentionQueue({ client, ...panelProps }: PanelProps & {
  client?: Parameters<typeof readAdminAttention>[0] | null;
}) {
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<QueueState>({kind: 'loading'});
  useEffect(() => {
    if (!client) {
      setState({kind: 'error'});
      return;
    }
    let current = true;
    void readAdminAttention(client).then(report => {
      if (current) setState({kind: 'ready', report});
    }, () => {
      if (current) setState({kind: 'error'});
    });
    return () => { current = false; };
  }, [client, retry]);

  return <AdminAttentionPanel {...panelProps} state={state} onRetry={() => {
    setState({kind: 'loading'});
    setRetry(n => n + 1);
  }} />;
}
