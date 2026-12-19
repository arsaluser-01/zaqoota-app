import React, { type ReactNode, useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { readAdminAttention, type AdminAttentionReport } from '../../lib/adminAttention';

const labels = {
  expired: 'Agreement expired',
  capacity: 'Over plan capacity',
  empty_menu: 'Published menu has no available dishes',
  renewal: 'Agreement ends within 7 days',
  ar_setup: 'AR dishes missing an approved model',
  no_agreement: 'No agreement assigned',
} as const;

export default function AdminAttentionQueue({ client, children, compact = false, onOpen, onViewAll }: {
  client?: Parameters<typeof readAdminAttention>[0] | null;
  children?: ReactNode;
  compact?: boolean;
  onOpen: (id: string) => void;
  onViewAll: () => void;
}) {
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<{kind: 'loading' | 'error'} | {kind: 'ready'; report: AdminAttentionReport}>({kind: 'loading'});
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

  const row = ({ id, name, issues }: AdminAttentionReport['rows'][number]) => (
    <li key={id}>
      <button type="button" onClick={() => onOpen(id)} className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left">
        <span className="min-w-0 break-words">
          <span className="block font-semibold">{name}</span>
          <span className="block text-sm opacity-80">{issues.map(issue => labels[issue]).join(' · ')}</span>
        </span>
        <ArrowUpRight size={17} aria-hidden="true" className="shrink-0" />
      </button>
    </li>
  );
  const preview = state.kind === 'ready' && compact ? state.report.rows.slice(0, 3) : null;
  const more = state.kind === 'ready' && compact ? state.report.rows.slice(3) : [];
  return (
    <section className="rounded-2xl border border-[#C5A059] bg-white p-5 dark:bg-[#1A201B]" aria-labelledby="admin-attention-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="admin-attention-heading" className="font-bold">Needs attention</h3>
          <p className="mt-1 text-sm opacity-75">Review agreement, capacity and setup issues by restaurant.</p>
        </div>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 underline" onClick={onViewAll}>
          View all restaurants <ArrowUpRight size={15} aria-hidden="true" />
        </button>
      </div>
      {children}
      <div className="mt-3" aria-live="polite">
        {state.kind === 'loading' && <p className="text-sm">Checking restaurants…</p>}
        {state.kind === 'error' && (
          <div>
            <p className="text-sm">The attention queue couldn’t load. You can still open the restaurant directory.</p>
            <button type="button" className="min-h-11 underline" onClick={() => {
              setState({kind:'loading'});
              setRetry(n => n + 1);
            }}>Retry attention queue</button>
          </div>
        )}
        {state.kind === 'ready' && (state.report.total === 0 ? <p className="text-sm">No restaurants flagged by these checks.</p> : (
          <>
            <p className="text-sm opacity-75">
              Showing {preview?.length ?? state.report.rows.length} of {state.report.total} flagged {state.report.total === 1 ? 'restaurant' : 'restaurants'}.
            </p>
            <ul className="mt-2 divide-y divide-[#C5A059]/20">
              {(preview ?? state.report.rows).map(row)}
            </ul>
            {more.length > 0 && <details className="border-t border-[#C5A059]/20">
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Show {more.length} more in this queue</summary>
              <ul className="divide-y divide-[#C5A059]/20">{more.map(row)}</ul>
            </details>}
          </>
        ))}
      </div>
      <p className="mt-3 text-xs opacity-75">Setup checks don’t verify device playback or whether an import succeeded.</p>
    </section>
  );
}
