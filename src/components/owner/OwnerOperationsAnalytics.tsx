import React, { useEffect, useId, useRef, useState } from 'react';
import { Activity, Clock3, Gift, MessageSquareText, PackageCheck, RefreshCw, Utensils } from 'lucide-react';
import { fetchOwnerOperationsAnalytics, OwnerOperationsReport } from '../../lib/ownerOperationsAnalytics';

const card = 'bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-2xl p-4 sm:p-5 min-w-0';
const muted = 'text-[#636D64] dark:text-[#9BA69C]';
const label: Record<string, string> = { waiter: 'Call waiter', bill: 'Ask for bill', water: 'Ask for water', assistance: 'Assistance' };
const n = (value: number) => value.toLocaleString('en-GB');

function Insight({ report }: { report: OwnerOperationsReport }) {
  const slower = report.service.by_kind.filter(row => row.average_acceptance_minutes !== null && report.service.average_acceptance_minutes !== null && row.average_acceptance_minutes > report.service.average_acceptance_minutes);
  const insights: { title: string; detail: string }[] = [];
  if (report.orders.submitted) insights.push({ title: `${n(report.orders.submitted)} order ${report.orders.submitted === 1 ? 'batch is' : 'batches are'} waiting for restaurant action`, detail: 'Review submitted orders in Staff → Orders. These are order states, not paid sales.' });
  if (report.service.awaiting_acceptance) insights.push({ title: `${n(report.service.awaiting_acceptance)} guest ${report.service.awaiting_acceptance === 1 ? 'request is' : 'requests are'} still awaiting acceptance`, detail: 'Check waiter assignments and coverage for the active tables.' });
  if (slower.length) insights.push({ title: `${slower.map(row => label[row.kind]).join(', ')} requests are slower to be accepted`, detail: 'Compare the request mix with waiter assignments during this reporting period.' });
  if (report.feedback.low_ratings) insights.push({ title: `${n(report.feedback.low_ratings)} recent rating${report.feedback.low_ratings === 1 ? ' was' : 's were'} 1 or 2 stars`, detail: 'Read the private feedback comments and mark the follow-up reviewed.' });
  if (!insights.length) insights.push({ title: 'No monitored issue surfaced in these records', detail: 'Use order demand, request response times and private feedback together when deciding what to adjust.' });
  return <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{insights.slice(0, 4).map(item => <article key={item.title} className="rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#F8F6F1] dark:bg-[#202820] p-3"><p className="text-sm font-bold leading-snug">{item.title}</p><p className={`mt-1.5 text-xs leading-relaxed ${muted}`}>{item.detail}</p><span className={`mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide ${muted}`}><Activity className="h-3 w-3" />Rule-based · actual records</span></article>)}</div>;
}

const sections = ['orders', 'service', 'feedback', 'loyalty'] as const;
type OperationsSection = typeof sections[number];

function Summary({ report, selected, onSelect, detailId }: { report: OwnerOperationsReport; selected: OperationsSection; onSelect: (value: OperationsSection) => void; detailId: string }) {
  const stats = [
    { label: 'Order batches', value: n(report.orders.batches), note: `${report.orders.submitted} submitted · ${report.orders.confirmed} confirmed · ${report.orders.served} served · ${report.orders.cancelled} cancelled · current states`, icon: PackageCheck },
    { label: 'Guest service requests', value: n(report.service.total), note: `${report.service.awaiting_acceptance} awaiting · ${report.service.accepted} accepted · ${report.service.completed} completed`, icon: Clock3 },
    { label: 'Private feedback', value: report.feedback.average_rating === null ? '—' : `${report.feedback.average_rating.toFixed(2)} / 5`, note: report.feedback.responses ? `${n(report.feedback.responses)} responses · ${n(report.feedback.low_ratings)} rated 1–2 stars` : 'No feedback recorded in this period', icon: MessageSquareText },
    { label: 'Loyalty activity', value: n(report.loyalty.awards + report.loyalty.redemptions), note: `${n(report.loyalty.points_awarded)} points awarded · ${n(report.loyalty.points_redeemed)} redeemed`, icon: Gift },
  ];
  return <div role="group" aria-label="Restaurant operations metrics" className="grid grid-cols-2 xl:grid-cols-4 gap-3">{stats.map(({ label: title, value, note, icon: Icon }, index) => {
    const key = sections[index], active = key === selected;
    return <button type="button" key={key} aria-pressed={active} aria-controls={detailId} onClick={() => onSelect(key)} className={`${card} text-left min-h-24 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] ${active ? 'ring-2 ring-inset ring-[#65794D] dark:ring-[#C5A059]' : ''}`}>
      <span className={`flex justify-between gap-2 text-xs ${muted}`}><span>{title}</span><Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[#9E7B35] dark:text-[#C5A059]" /></span>
      <span className="block mt-1 text-xl sm:text-2xl font-extrabold font-heading tabular-nums break-words">{value}</span>
      <span className={`block mt-1 text-xs leading-relaxed ${muted}`}>{note}</span>
    </button>;
  })}</div>;
}

function Detail({ report, selected, id }: { report: OwnerOperationsReport; selected: OperationsSection; id: string }) {
  const format = (value: string) => <span className="font-bold tabular-nums">{value}</span>;
  if (selected === 'feedback') return <section id={id} className={card} aria-label="Private feedback breakdown">
    <h4 className="font-bold text-sm">Private feedback breakdown</h4>
    <p className={`text-xs mt-1 ${muted}`}>Submitted rating responses in this period. This does not represent all diners.</p>
    {report.feedback.responses ? <dl className="mt-3 grid gap-2 sm:grid-cols-3 text-sm">
      <div><dt className={muted}>Rating responses</dt><dd>{format(n(report.feedback.responses))}</dd></div>
      <div><dt className={muted}>Average rating</dt><dd>{format(report.feedback.average_rating === null ? 'Not recorded' : report.feedback.average_rating.toFixed(2) + ' / 5')}</dd></div>
      <div><dt className={muted}>Rated 1–2 stars</dt><dd>{format(`${n(report.feedback.low_ratings)} of ${n(report.feedback.responses)} responses`)}</dd></div>
    </dl> : <p className={`text-sm mt-4 ${muted}`}>No feedback responses recorded in this period.</p>}
  </section>;

  if (selected === 'loyalty') return <section id={id} className={card} aria-label="Loyalty breakdown">
    <h4 className="font-bold text-sm">Loyalty breakdown</h4>
    <p className={`text-xs mt-1 ${muted}`}>Recorded award and redemption events, not unique guests, purchase totals, or cash value.</p>
    <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 text-sm">
      <div><dt className={muted}>Award events</dt><dd>{format(n(report.loyalty.awards))}</dd></div>
      <div><dt className={muted}>Redemption events</dt><dd>{format(n(report.loyalty.redemptions))}</dd></div>
      <div><dt className={muted}>Points awarded</dt><dd>{format(n(report.loyalty.points_awarded))}</dd></div>
      <div><dt className={muted}>Points redeemed</dt><dd>{format(n(report.loyalty.points_redeemed))}</dd></div>
    </dl>
  </section>;

  if (selected === 'orders') return <div id={id} className="grid grid-cols-1 xl:grid-cols-2 gap-3">
    <section className={card} aria-label="Order batch status">
      <h4 className="font-bold text-sm">Order batch status</h4>
      <p className={`text-xs mt-1 ${muted}`}>Current status of the {n(report.orders.batches)} in-app batches created in this period. Not table totals, settled sales or collected payment.</p>
      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 text-sm">
        {(['submitted', 'confirmed', 'served', 'cancelled'] as const).map(state => <div key={state}><dt className={`capitalize ${muted}`}>{state}</dt><dd>{format(n(report.orders[state]))}</dd></div>)}
      </dl>
    </section>
    <section className={card} aria-labelledby="analytics-demand"><div className="flex items-start gap-2"><Utensils className="h-4 w-4 mt-0.5 text-[#9E7B35] dark:text-[#C5A059]" /><div><h4 id="analytics-demand" className="font-bold text-sm">Most ordered dishes</h4><p className={`text-xs mt-1 ${muted}`}>Up to 5 dishes by quantity from non-cancelled in-app batches. Full menu mix and revenue are not available.</p></div></div>
      {report.best_ordered_items.length ? <ol className="mt-3 divide-y divide-[#E6E2D8] dark:divide-[#2F3B32]">{report.best_ordered_items.map((item, i) => <li key={item.name} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0 text-sm"><span className={`mr-2 text-xs ${muted}`}>{String(i + 1).padStart(2, '0')}</span><strong className="break-words">{item.name}</strong></span><span className="shrink-0 text-sm font-bold tabular-nums">{n(item.quantity)} <span className={`text-xs font-normal ${muted}`}>ordered</span></span></li>)}</ol> : <p className={`mt-4 py-5 text-center text-sm ${muted}`}>No non-cancelled orders in this period.</p>}
    </section>
  </div>;

  return <section id={id} className={card} aria-labelledby="analytics-service"><div className="flex items-start gap-2"><Clock3 className="h-4 w-4 mt-0.5 text-[#9E7B35] dark:text-[#C5A059]" /><div><h4 id="analytics-service" className="font-bold text-sm">Service response</h4><p className={`text-xs mt-1 ${muted}`}>Average time from guest request to staff acceptance · UTC</p></div></div>
      <p className="mt-3 text-2xl font-extrabold font-heading tabular-nums">{report.service.average_acceptance_minutes === null ? '—' : `${report.service.average_acceptance_minutes.toFixed(1)} min`}<span className={`ml-2 text-xs font-normal ${muted}`}>average · {n(report.service.response_sample_count)} accepted responses</span></p>
      <p className={`mt-1 text-xs ${muted}`}>Unanswered requests are excluded. Status totals show each request’s current state.</p>
      {report.service.by_kind.length ? <ul className="mt-2 divide-y divide-[#E6E2D8] dark:divide-[#2F3B32]">{report.service.by_kind.map(row => <li key={row.kind} className="flex items-start justify-between gap-3 py-2.5 text-sm"><span className="min-w-0 break-words">{label[row.kind]} <span className={`text-xs ${muted}`}>· {row.awaiting_acceptance} awaiting · {row.accepted} accepted · {row.completed} completed</span></span><span className="shrink-0 font-bold tabular-nums">{row.average_acceptance_minutes === null ? 'No samples' : `${row.average_acceptance_minutes.toFixed(1)} min`}<span className={`block font-normal text-xs ${muted}`}>{n(row.response_sample_count)} accepted samples</span></span></li>)}</ul> : <p className={`mt-4 py-5 text-center text-sm ${muted}`}>No guest service requests in this period.</p>}
  </section>;
}

export function OwnerOperationsAnalyticsPanel({ report, days, selection }: {
  report: OwnerOperationsReport; days: 7 | 30; selection?: { value: OperationsSection; onChange: (section: OperationsSection) => void }
}) {
  const [localSection, setLocalSection] = useState<OperationsSection>('orders');
  const selected = selection?.value ?? localSection;
  const setSelected = selection?.onChange ?? setLocalSection;
  const detailId = useId();
  return <section className="space-y-3" aria-labelledby="operations-analytics-title">
    <div><h3 id="operations-analytics-title" className="text-lg font-extrabold font-heading">Restaurant operations</h3><p className={`mt-1 text-xs ${muted}`}>A practical view of order demand, service load, feedback and loyalty · last {days} UTC days</p></div>
    <div className="flex items-start gap-2 rounded-xl bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] p-3"><Activity className="w-4 h-4 mt-0.5 shrink-0 text-[#9E7B35] dark:text-[#C5A059]"/><p className={`text-xs leading-relaxed ${muted}`}>Numbers come from recorded Zaqoota orders, service requests, feedback and loyalty activity. Order totals are not POS bills or settled revenue. Insights use transparent rules, not AI predictions.</p></div><Summary report={report} selected={selected} onSelect={setSelected} detailId={detailId}/>
    {selected !== 'service' && <p className={`text-xs ${muted}`}>{report.service.total === 0
      ? 'No guest service requests in this period.'
      : `Response-time sample: ${n(report.service.response_sample_count)} accepted responses. Unanswered requests are excluded.`}</p>}
    <Detail report={report} selected={selected} id={detailId}/><Insight report={report}/>
  </section>;
}

export function OwnerOperationsAnalytics({ restaurantId, days }: { restaurantId: string; days: 7 | 30 }) {
  const reportRegion = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<OperationsSection>('orders');
  return <div ref={reportRegion} role="region" aria-label="Restaurant operations report" tabIndex={-1} className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9E7B35]">
    <OperationsReportRequest
      key={JSON.stringify([restaurantId, days])}
      restaurantId={restaurantId} days={days} selected={section} onSelect={setSection}
      onFocusedRetry={() => reportRegion.current?.focus({ preventScroll: true })}
    />
  </div>;
}

function OperationsReportRequest({ restaurantId, days, selected, onSelect, onFocusedRetry }: {
  restaurantId: string; days: 7 | 30; selected: OperationsSection;
  onSelect: (section: OperationsSection) => void; onFocusedRetry: () => void;
}) {
  const [revision, setRevision] = useState(0);
  const requestKey = revision;
  const [result, setResult] = useState<{ key: number; report: OwnerOperationsReport | null; error: boolean } | null>(null);
  const state = result?.key === requestKey
    ? { ...result, loading: false }
    : { loading: true, report: null, error: false };
  useEffect(() => {
    const controller = new AbortController();
    fetchOwnerOperationsAnalytics(restaurantId, days, controller.signal)
      .then(report => {
        if (!controller.signal.aborted) setResult({ key: requestKey, report, error: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key: requestKey, report: null, error: true });
      });
    return () => controller.abort();
  }, [restaurantId, days, requestKey]);
  return state.loading ? <section className="space-y-3" aria-labelledby="operations-analytics-title"><div><h3 id="operations-analytics-title" className="text-lg font-extrabold font-heading">Restaurant operations</h3><p className={`mt-1 text-xs ${muted}`}>A practical view of order demand, service load, feedback and loyalty · last {days} UTC days</p></div><div role="status" className={`${card} text-sm ${muted}`}>Loading operational activity…</div></section>
    : state.error ? <section className="space-y-3" aria-labelledby="operations-analytics-title"><div><h3 id="operations-analytics-title" className="text-lg font-extrabold font-heading">Restaurant operations</h3><p className={`mt-1 text-xs ${muted}`}>A practical view of order demand, service load, feedback and loyalty · last {days} UTC days</p></div><div role="alert" className={`${card} flex flex-wrap items-center justify-between gap-3`}><div><p className="font-bold text-sm">Operational activity could not be verified</p><p className={`mt-1 text-xs ${muted}`}>Missing data is not shown as zero.</p></div><button type="button" onClick={event => {
        if (event.currentTarget.ownerDocument.activeElement === event.currentTarget) {
          onFocusedRetry();
        }
        setRevision(value => value + 1);
      }} className="min-h-11 rounded-xl border border-[#D7D0C2] dark:border-[#3A483D] px-4 text-sm font-bold inline-flex items-center gap-2"><RefreshCw className="h-4 w-4" />Try again</button></div></section>
      : state.report ? <OwnerOperationsAnalyticsPanel report={state.report} days={days} selection={{ value: selected, onChange: onSelect }} /> : null;
}
