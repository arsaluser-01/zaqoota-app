import React, { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Gift, MessageSquare, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { readOperatorGuestDiagnostics, type OperatorGuestDiagnostics } from '../../lib/operator';

type Result = { kind: 'unchecked' | 'checking' | 'unavailable' }
  | { kind: 'ready'; data: OperatorGuestDiagnostics };
const statusClass = 'rounded-full bg-[#EEF1E9] px-2.5 py-1 text-xs font-semibold text-[#385044] dark:bg-[#2C3E33] dark:text-[#D5E5D7]';
const panel = 'min-w-0 self-start rounded-2xl border border-[#D7DCCF] bg-white dark:border-[#44564A] dark:bg-[#1A201B]';
const summary = 'flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-2xl px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A6B36] dark:focus-visible:outline-[#E8C079] [&::-webkit-details-marker]:hidden';
const quiet = 'text-sm leading-relaxed text-[#4D5C50] dark:text-[#BECCC0]';

export function guestSetupLabel(value: boolean | null | undefined, kind: Result['kind']) {
  if (kind === 'checking') return 'Checking';
  if (kind === 'unavailable') return 'Unavailable';
  if (kind !== 'ready' || value === undefined) return 'Not checked';
  return value === null ? 'Not configured' : value ? 'On' : 'Off';
}

function FeatureCard({ id, title, icon, hint, status, onOpen, children }: {
  id: string;
  title: string;
  icon: ReactNode;
  hint: string;
  status?: string;
  onOpen: () => void;
  children: ReactNode;
}) {
  return <details id={id} className={panel + ' group'} onToggle={event => { if (event.currentTarget.open) onOpen(); }}>
    <summary className={summary}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#EEE7D3] text-[#684E25] dark:bg-[#443B28] dark:text-[#F0CF99]">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        <span className={'block text-xs ' + quiet}>{hint}</span>
      </span>
      {status && <span className={statusClass}>{status}</span>}
      <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
    </summary>
    <div className="space-y-2 border-t border-[#D7DCCF] p-3 dark:border-[#44564A]">{children}</div>
  </details>;
}

export default function AdminGuestDiagnostics(props: { restaurant: string; onAccessLost: () => void }) {
  return <GuestExperience key={props.restaurant} {...props} />;
}

function GuestExperience({ restaurant, onAccessLost }: {
  restaurant: string;
  onAccessLost: () => void;
}) {
  const id = useId();
  const [report, setReport] = useState<Result>({ kind: 'unchecked' });
  const [request, setRequest] = useState(0);
  const inFlight = useRef(false);
  const data = report.kind === 'ready' ? report.data : null;

  useEffect(() => {
    if (!request || !supabase) return;
    let current = true;
    void readOperatorGuestDiagnostics(supabase, restaurant).then((result) => {
      if (current) setReport({ kind: 'ready', data: result });
    }).catch((error: unknown) => {
      if (!current) return;
      setReport({ kind: 'unavailable' });
      const code = (error as {code?: string} | null)?.code;
      if (code && ['42501', 'PGRST301', 'PGRST302', 'PGRST303'].includes(code)) onAccessLost();
    }).finally(() => {
      if (current) inFlight.current = false;
    });
    return () => { current = false; };
  }, [request, restaurant, onAccessLost]);

  function check() {
    if (inFlight.current || !supabase) return;
    inFlight.current = true;
    setReport({ kind: 'checking' });
    setRequest(n => n + 1);
  }
  const firstCheck = () => { if (report.kind === 'unchecked') check(); };
  const choice = (feature: boolean | null | undefined) => guestSetupLabel(feature, report.kind);

  return <section aria-labelledby={id} className="space-y-3">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 id={id} className="text-xl font-bold">Guest experience</h3>
        <p className={quiet}>Check this restaurant’s rewards, feedback and other guest settings. Owners still manage them.</p>
      </div>
      <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#A6B4A6] px-3 py-2 text-sm font-bold disabled:opacity-50 dark:border-[#617C66]"
        onClick={check} disabled={!supabase || report.kind === 'checking'}>
        <RefreshCw aria-hidden="true" className="size-4" />
        {report.kind === 'ready' ? 'Refresh setup' : report.kind === 'unavailable' ? 'Retry setup check' : 'Check setup'}
      </button>
    </div>
    <div aria-live="polite" className={quiet}>
      {!supabase ? 'Guest feature checks are unavailable in this environment.' : report.kind === 'checking' ? 'Checking the latest setup…' : data
        ? <>Checked <time dateTime={data.checked_at}>{new Date(data.checked_at).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })}</time> PKT. Settings do not prove the diner flow works.</> : null}
    </div>
    {report.kind === 'unavailable' && <p role="alert" className={quiet}>Couldn’t check setup. Status is unavailable, not off. Try again.</p>}
    <div className="grid gap-2 lg:grid-cols-2">
      <FeatureCard id="admin-rewards" title="Rewards" hint="Loyalty program setup" icon={<Gift aria-hidden="true" className="size-5" />} status={choice(data?.loyalty_enabled)} onOpen={firstCheck}>
        <p className={quiet}>This checks whether the restaurant’s rewards program is on. It doesn’t change balances, award stamps or verify payment.</p>
        <p className={quiet}><strong>Where to manage it:</strong> Restaurant owner → Loyalty. Check the reward and earning rules there.</p>
      </FeatureCard>
      <FeatureCard id="admin-feedback" title="Feedback" hint="Private ratings and public review link" icon={<MessageSquare aria-hidden="true" className="size-5" />} status={choice(data?.feedback_enabled)} onOpen={firstCheck}>
        <dl className="space-y-1.5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-1"><dt>Private feedback</dt><dd className={statusClass}>{choice(data?.feedback_enabled)}</dd></div>
          <div className="flex flex-wrap items-center justify-between gap-1"><dt>Public review link</dt><dd className={statusClass}>{data ? data.review_link_configured === null ? 'Unknown' : data.review_link_configured ? 'Configured' : 'Not configured' : choice(undefined)}</dd></div>
        </dl>
        <p className={quiet}>Private restaurant and waiter ratings are separate from public reviews. This check does not open individual responses or confirm a waiter rating was submitted.</p>
        <p className={quiet}><strong>Where to manage it:</strong> Restaurant owner → Feedback.</p>
      </FeatureCard>
    </div>
    <FeatureCard id="admin-other-guest-options" title="More guest options" hint="Recommendations and offers" icon={<SlidersHorizontal aria-hidden="true" className="size-5" />} onOpen={firstCheck}>
      <dl className="space-y-1.5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-1"><dt>Recommendations</dt><dd className={statusClass}>{choice(data?.recommendations_enabled)}</dd></div>
        <div className="flex flex-wrap items-center justify-between gap-1"><dt>Offers switched on</dt><dd className={statusClass}>{data ? data.offers_switched_on : choice(undefined)}</dd></div>
      </dl>
      <p className={quiet}>Schedule and stock can still keep a switched-on offer off the menu.</p>
    </FeatureCard>
  </section>;
}
