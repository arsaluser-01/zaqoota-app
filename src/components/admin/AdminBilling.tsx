import {analyticsLevelLabel,parsePublishedAnalyticsVersions,parseAnalyticsAssignmentPreview,type PublishedAnalyticsVersion,type AnalyticsAssignmentPreview} from '../../lib/operatorAnalyticsEntitlements';
import { nextBillingAction } from '../../lib/adminBillingNextAction';
import AdminEntitlementSummary, { AdminEntitlementStatus } from './AdminEntitlementSummary';
import AdminEntitlementInspector from './AdminEntitlementInspector';
import AdminRestaurantReadiness from './AdminRestaurantReadiness';
import { useEffect, useRef, useState } from 'react';
import { agreementActionLabel, billingLifecycleNotice, hasUnappliedSubscriptionCharge, packageChangePreview, subscriptionChargeLabel, subscriptionChargePreview } from '../../lib/operatorSubscriptionLifecycle';
import { supabase } from '../../lib/supabase';
import { maySubmitOperatorBilling, operatorMoney, readOperatorBillingSnapshot, readOperatorFinancialTotals, type OperatorFinancialTotals, type OperatorPlan } from '../../lib/operator';
import {
  optionalLimit,
  parsePaisa,
  operatorRequest,
  submitOperatorRequest,
  OperatorCommand,
} from '../../lib/operatorBilling';
import { pakistanDate, pakistanDay } from '../../lib/pakistanTime';
const panel =
  'rounded-2xl border border-paper-border dark:border-night-border bg-white dark:bg-night-panel p-5';
const input =
  'w-full min-h-11 rounded-xl border border-paper-border dark:border-night-border bg-paper-base dark:bg-night-subtle px-3 py-2';
const button =
  'min-h-11 rounded-xl bg-olive-deep px-4 py-2 font-semibold text-white disabled:opacity-50 dark:bg-brass dark:text-night-base';
const date = (s: string | null) =>
  s
    ? pakistanDate(s, { year: 'numeric', month: 'short', day: 'numeric' })
    : '—';
type Action =
  | 'package'
  | 'charge'
  | 'payment'
  | 'verify'
  | 'full'
  | 'ar_only'
  | 'restore'
  | 'void';
export default function AdminBilling({
  restaurant,
  membershipCount,
  published,
  plans,
  onChanged,
  onAccessLost,
}: {
  restaurant: string;
  membershipCount: unknown;
  published: unknown;
  plans: OperatorPlan[];
  onChanged: () => void;
  onAccessLost: () => void;
}) {
  const [tab, setTab] = useState(0);
  const [followUpTime, setFollowUpTime] = useState(Date.now);
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [loading, setLoading] = useState(true),
    [revision, setRevision] = useState(0);
  const [billingRetry, setBillingRetry] = useState(0);
  const [snapshotCurrent, setSnapshotCurrent] = useState(false);
  const [billingError, setBillingError] = useState('');
  const writesReady = snapshotCurrent && !loading;
  const [financial, setFinancial] = useState<OperatorFinancialTotals | null>(null),
    [financialState, setFinancialState] = useState<'loading' | 'ready' | 'error'>('loading'),
    [financialRetry, setFinancialRetry] = useState(0);
  const [action, setAction] = useState<Action | null>(null),
    [target, setTarget] = useState(''),
    [busy, setBusy] = useState(false),
    [reason, setReason] = useState(''),
    [confirmed, setConfirmed] = useState(false);
  const [plan, setPlan] = useState(''),
    [start, setStart] = useState(pakistanDay()),
    [dishLimit, setDishLimit] = useState(''),
    [arLimit, setArLimit] = useState('');
  const [analyticsAssignment,setAnalyticsAssignment]=useState<{key:string;catalog:PublishedAnalyticsVersion[];preview:AnalyticsAssignmentPreview|null;status:'loading'|'ready'|'error';error?:string}>({key:'',catalog:[],preview:null,status:'loading'});
  const [analyticsRetry,setAnalyticsRetry]=useState(0);
  const analyticsKey=restaurant+':'+plan;
  useEffect(()=>{if(action!=='package'||!supabase)return;let stale=false;const client=supabase;
    setAnalyticsAssignment({key:analyticsKey,catalog:[],preview:null,status:'loading'});
    void (async()=>{try{
      const catalogResult=await client.rpc('get_operator_analytics_published_versions');if(catalogResult.error)throw catalogResult.error;
      const catalog=parsePublishedAnalyticsVersions(catalogResult.data),target=catalog.find(v=>v.id===plan);let preview:AnalyticsAssignmentPreview|null=null;
      if(target){const result=await client.rpc('operator_preview_analytics_assignment',{p_restaurant:restaurant,p_plan:plan});if(result.error)throw result.error;preview=parseAnalyticsAssignmentPreview(result.data,restaurant,plan,target.level);}
      if(!stale)setAnalyticsAssignment({key:analyticsKey,catalog,preview,status:'ready'});
    }catch(e:any){if(!stale)setAnalyticsAssignment({key:analyticsKey,catalog:[],preview:null,status:'error',error:e?.message??'Analytics assignment preview unavailable.'});}})();
    return()=>{stale=true};
  },[action,restaurant,plan,analyticsKey,analyticsRetry]);
  const analyticsReady=analyticsAssignment.key===analyticsKey&&analyticsAssignment.status==='ready';
  const explicitTarget=analyticsReady?analyticsAssignment.catalog.find(v=>v.id===plan):undefined;
  const currentExplicit=analyticsReady?analyticsAssignment.catalog.find(v=>v.id===data?.subscription?.plan_version_id):undefined;
  const analyticsPreview=analyticsReady?analyticsAssignment.preview:null;
  const previewMatchesBilling=!!analyticsPreview&&analyticsPreview.current_plan_id===(data?.subscription?.plan_version_id??null)&&String(analyticsPreview.current_revision)===String(data?.subscription?.revision??null);
  const analyticsBlocked=action==='package'&&(!analyticsReady||!!currentExplicit&&!explicitTarget||!!explicitTarget&&(!analyticsPreview||!previewMatchesBilling||analyticsPreview.paid_period_blocks_change||analyticsPreview.pending_renewal));
  const [adjust, setAdjust] = useState(false),
    [active, setActive] = useState<string[]>([]),
    [ar, setAr] = useState<string[]>([]);
  const [kind, setKind] = useState('subscription'),
    [months, setMonths] = useState('1'),
    [description, setDescription] = useState('Subscription renewal'),
    [amount, setAmount] = useState(''),
    [model, setModel] = useState('');
  const [method, setMethod] = useState('bank_transfer'),
    [reference, setReference] = useState(''),
    [received, setReceived] = useState(pakistanDay());
  const actionHeading = useRef<HTMLHeadingElement>(null);
  const actionOpener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (action || busy) return;
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      setFollowUpTime(Date.now());
      setSnapshotCurrent(false);
      setBillingRetry(x => x + 1);
      setFinancialRetry(x => x + 1);
    };
    const timer = window.setInterval(refresh, 5 * 60_000);
    return () => window.clearInterval(timer);
  }, [action, busy]);
  useEffect(() => {
    if (action) actionHeading.current?.focus();
  }, [action]);
  const pending = useRef<ReturnType<typeof operatorRequest> | null>(null),
    locked = useRef(false);
  useEffect(() => {
    let stale = false;
    setLoading(true);
    setSnapshotCurrent(false);
    setBillingError('');
    if (!supabase) {
      setBillingError('Billing details are unavailable.');
      setLoading(false);
      return;
    }
    readOperatorBillingSnapshot(supabase, restaurant)
      .then((result) => {
        if (stale) return;
        setData(result);
        setSnapshotCurrent(true);
      })
      .catch((e) => {
        if (stale) return;
        setBillingError(e.message);
        if (['42501', 'PGRST301', 'PGRST302', 'PGRST303'].includes(e?.code)) {
          setData(null);
          onAccessLost();
        }
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });
    return () => { stale = true; };
  }, [restaurant, revision, billingRetry, onAccessLost]);

  function retryBilling() {
    setSnapshotCurrent(false);
    setBillingRetry((x) => x + 1);
  }

  useEffect(() => {
    if (!supabase) return;
    let stale = false;
    setFinancial(null);
    setFinancialState('loading');
    void readOperatorFinancialTotals(supabase, restaurant).then((result) => {
      if (!stale) {
        setFinancial(result);
        setFinancialState('ready');
      }
    }).catch((e) => {
      if (!stale) {
        setFinancialState('error');
        if (['42501', 'PGRST301', 'PGRST302', 'PGRST303'].includes(e?.code))
          onAccessLost();
      }
    });
    return () => { stale = true; };
  }, [restaurant, revision, financialRetry, onAccessLost]);
  function open(next: Action, id = '') {
    if (!writesReady || locked.current) return;
    actionOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    pending.current = null;
    setError('');
    setNotice('');
    setAction(next);
    setTarget(id);
    setReason('');
    setConfirmed(false);
    const currentPlan = data.subscription?.plan_version_id;
    setPlan(plans.some((p) => p.id === currentPlan) ? currentPlan : '');
    setStart(
      data.subscription?.starts_at
        ? pakistanDay(data.subscription.starts_at)
        : pakistanDay(),
    );
    setDishLimit(data.subscription?.custom_dish_limit?.toString() ?? '');
    setArLimit(data.subscription?.custom_ar_limit?.toString() ?? '');
    setAdjust(false);
    setActive(
      data.dishes
        .filter((d: any) => d.is_available && !d.is_archived)
        .map((d: any) => d.id),
    );
    setAr(data.dishes.filter((d: any) => d.ar_enabled).map((d: any) => d.id));
    setAmount('');
    setReference('');
    setReceived(pakistanDay());
    setKind('subscription');
    setMonths('1');
    setDescription(subscriptionChargeLabel(data.subscription));
    setModel('');
  }
  function request() {
    const base = { p_restaurant: restaurant, p_reason: reason.trim() };
    if (!base.p_reason)
      throw Error('Enter the reason for this privileged action.');
    if (
      ['package', 'full', 'ar_only', 'restore', 'void'].includes(
        action ?? '',
      ) &&
      !confirmed
    )
      throw Error('Confirm the effect of this change before continuing.');
    let name: OperatorCommand, args: Record<string, unknown>;
    if (action === 'package') {
      if (!plans.some((p) => p.id === plan))
        throw Error('Choose a current package from the catalog before continuing.');
      if(analyticsBlocked)throw Error('Review a current, eligible Analytics assignment preview before continuing.');
      name = explicitTarget?'operator_assign_analytics_package':'operator_assign_package';
      args = {
        ...base,
        p_plan: plan,
        p_start: start + 'T00:00:00+05:00',
        p_dish_limit: optionalLimit(dishLimit),
        p_ar_limit: optionalLimit(arLimit),
        p_active_items: adjust ? active : null,
        p_ar_items: adjust ? ar : null,
        ...(explicitTarget&&analyticsPreview?{p_confirmed_level:analyticsPreview.level,p_expected_plan:analyticsPreview.current_plan_id,p_expected_revision:analyticsPreview.current_revision}:{}),
      };
    } else if (action === 'charge') {
      name = 'operator_create_charge';
      args = {
        ...base,
        p_kind: kind,
        p_description: description.trim(),
        p_amount: kind === 'photography' ? parsePaisa(amount) : null,
        p_model: kind === 'standard_model' ? model : null,
        p_months: Number(months),
      };
    } else if (action === 'payment') {
      name = 'operator_record_payment';
      args = {
        ...base,
        p_charge: target,
        p_amount: parsePaisa(amount),
        p_method: method,
        p_reference: reference.trim(),
        p_received: received + 'T12:00:00+05:00',
      };
    } else if (action === 'verify') {
      if (!confirmed)
        throw Error('Confirm that you checked the actual payment.');
      name = 'operator_verify_payment';
      args = { p_payment: target, p_reason: base.p_reason };
    } else if (action === 'void') {
      name = 'operator_void_charge';
      args = { p_charge: target, p_reason: base.p_reason };
    } else {
      name = 'operator_subscription_state';
      args = { ...base, p_scope: action };
    }
    return operatorRequest(name, args);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (locked.current || !maySubmitOperatorBilling(writesReady, !!pending.current)) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      pending.current ??= request();
      const receipt = await submitOperatorRequest(supabase!, pending.current);
      setNotice(billingLifecycleNotice(action, data.subscription === null, receipt));
      pending.current = null;
      setAction(null);
      setSnapshotCurrent(false);
      setRevision((x) => x + 1);
      onChanged();
    } catch (e: any) {
      setError(e.message);
      if (e.code === '42501') onAccessLost();
      if (['23514', '22023', '23503', '23505', 'P0002','40001'].includes(e.code))
        pending.current = null;
      if(e.code==='40001'){setConfirmed(false);setAnalyticsRetry(x=>x+1);retryBilling();}
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const selectedPlan = plans.find((p) => p.id === plan);
  const assignedPlan = plans.find((p) => p.id === data?.subscription?.plan_version_id);
  const selectedCharge = data?.charges.find((c: any) => c.id === target);
  const intendedChargeId = action === 'verify'
    ? data?.payments.find((payment: any) => payment.id === target)?.intended_charge_id
    : null;
  const intendedCharge = intendedChargeId
    ? data?.charges.find((charge: any) => charge.id === intendedChargeId)
    : null;
  const subscriptionStatus = data?.effective?.status;
  const legacyAccess = subscriptionStatus === 'unassigned' && data?.effective?.menu === true;
  const suspended = data?.subscription?.suspension_scope === 'full' || data?.subscription?.suspension_scope === 'ar_only';
  const openTermCharge = (charge: any) => charge.kind === 'subscription' && !charge.applied && !charge.voided;
  const isPastTerm = (charge: any) =>
    charge && openTermCharge(charge) && typeof charge.period_end === 'string' && Date.parse(charge.period_end) <= Date.now();
  const billingTab = (next: number) => {
    setTab(next);
    document.getElementById('detail-tab-' + next)?.focus();
  };
  const toggle = (values: string[], id: string) =>
    values.includes(id) ? values.filter((x) => x !== id) : [...values, id];
  const financialCard = (
      <section className={panel} aria-label="Restaurant financial position">
        <h3 className="font-bold">Billing position</h3>
        {financialState === 'loading' && <p role="status" className="mt-3 text-sm">Loading financial totals…</p>}
        {financialState === 'error' && (
          <div className="mt-3 text-sm">
            <p role="alert">Financial totals are unavailable. Subscription and recent history remain available.</p>
            <button className="min-h-11 underline" onClick={() => setFinancialRetry((x) => x + 1)}>Retry financial totals</button>
          </div>
        )}
        {financial && (
          <>
          <dl className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              ['Outstanding charges', financial.outstanding_paisa],
              ['Verified receipts', financial.verified_receipts_paisa],
              ['Awaiting verification', financial.unverified_receipts_paisa],
              ['Unallocated credit', financial.unallocated_credit_paisa],
            ].map(([label, amount]) => (
              <div key={label}>
                <dt className="text-xs opacity-70">{label}</dt>
                <dd className="mt-1 text-lg font-bold">
                  {operatorMoney(Number(amount))}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs opacity-70">
            All-time totals, independent of the latest 100 history entries.
            Recorded receipts are not verified payments. Credits do not
            automatically renew service.
          </p>
          </>
        )}
      </section>
  );
  if (!data)
    return (
      <div className="space-y-5">
        <section className={panel}>
          {loading ? <p role="status">Loading subscription and billing…</p> : (
            <>
              <p role="alert">{billingError || 'Billing details are unavailable.'}</p>
              <button type="button" className={button} onClick={retryBilling}>Retry billing</button>
            </>
          )}
        </section>
        {financialCard}
      </div>
    );
  const next = writesReady
    ? nextBillingAction(data, Math.max(followUpTime, Date.now()), financialState === 'ready' ? Number(financial?.unverified_receipts_paisa) || 0 : null)
    : null;
  return (
    <div className="space-y-5" aria-busy={busy || loading}>
      {billingError && (
        <section className={panel} aria-label="Billing report refresh">
          <p role="alert">{billingError} Showing the last loaded details. Reload before starting a new billing action.</p>
          <button type="button" className={button} onClick={retryBilling} disabled={loading}>Retry billing</button>
        </section>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-400 p-4 text-rose-800 dark:text-rose-200"
        >
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-brass p-4">
          {notice}
        </p>
      )}
      <section className={panel} aria-label="Next billing action">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide opacity-70">Next billing action</p>
            <h3 className="mt-1 font-bold">{next?.title ?? 'Checking the latest billing details'}</h3>
            <p className="mt-1 text-sm">{next?.detail ?? 'Follow-up guidance is paused until the current billing snapshot is confirmed.'}</p>
          </div>
          {next?.tab !== undefined && <button type="button" className={button} disabled={!!action || busy}
            onClick={() => billingTab(next.tab!)}>{next.label}</button>}
        </div>
      </section>
      <nav
        aria-label="Restaurant detail sections"
        role="tablist"
        className="admin-detail-tabs"
      >
        {[
          'Subscription',
          'Charges and renewals',
          'Payment history',
          'Privileged action history',
        ].map((label, index) => (
          <button
            key={label}
            type="button"
            aria-selected={tab === index}
            tabIndex={tab === index ? 0 : -1}
            role="tab"
            id={'detail-tab-' + index}
            aria-controls={'billing-panel-' + index}
            disabled={!!action || busy}
            className="min-h-11 rounded-xl border border-brass/40 px-4 text-sm"
            onClick={() => setTab(index)}
            onKeyDown={(event) => {
              if (action || busy) return;
              const next =
                event.key === 'ArrowRight'
                  ? (index + 1) % 4
                  : event.key === 'ArrowLeft'
                    ? (index + 3) % 4
                    : event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? 3
                        : null;
              if (next === null) return;
              event.preventDefault();
              setTab(next);
              document.getElementById('detail-tab-' + next)?.focus();
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      <details className={panel}>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Financial totals and restaurant readiness</summary>
        <div className="mt-3 space-y-3">
          {financialCard}
          <AdminRestaurantReadiness members={membershipCount} published={published} dishes={data.dishes}
            menuAccess={data.effective?.menu} arAccess={data.effective?.ar} />
        </div>
      </details>
      <section
        hidden={tab !== 0}
        role="tabpanel"
        id="billing-panel-0"
        aria-labelledby="detail-tab-0"
        className={panel + ' scroll-mt-4'}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold">Subscription · <AdminEntitlementStatus effective={data.effective} /></h3>
          <button
            className={button}
            disabled={!writesReady || busy || !!action || !plans.length}
            onClick={() => open('package')}
          >
            {agreementActionLabel(data.subscription)}
          </button>
        </div>
        <AdminEntitlementSummary
          effective={data.effective}
          start={date(data.subscription?.starts_at)}
          paidThrough={date(data.subscription?.paid_until)}
        />
        {(subscriptionStatus === 'expired' || subscriptionStatus === 'unassigned' || subscriptionStatus === 'pending' || subscriptionStatus === 'suspended') && (
          <div className="mt-4 space-y-2 rounded-xl border border-brass/60 p-3 text-sm">
            <h4 className="font-bold">What to do next</h4>
            {subscriptionStatus === 'unassigned' ? (
              <p>{legacyAccess
                ? 'This restaurant still has legacy menu access. Assigning its first package can interrupt guest access until the paid term starts. Coordinate the change before assigning.'
                : 'Assign a published package first. The agreement alone does not start paid access.'}
                {' '}Then create the first subscription charge, record the actual receipt, and verify payment.</p>
            ) : subscriptionStatus === 'suspended' ? (
              <p>Renewal does not remove a suspension. Restore access only when the suspension should end; restoring does not extend the paid term.</p>
            ) : (
              <>
                <p>{subscriptionStatus === 'expired' ? 'The paid term and any grace period have ended. Renewal does not delete or recreate the menu.' : 'A package is assigned, but the first paid term has not started.'}
                  {' '}Review the charge dates, record the actual receipt, and verify enough payment to cover the charge in full.</p>
                <button type="button" className="min-h-11 font-semibold underline underline-offset-4" disabled={!!action || busy}
                  onClick={() => billingTab(1)}>Go to charges and renewals</button>
              </>
            )}
          </div>
        )}
        <AdminEntitlementInspector key={restaurant} effective={data.effective} subscription={data.subscription} dishes={data.dishes} plans={plans} />
        {data.subscription && (
          <div className="mt-4 flex flex-wrap gap-3">
            {(['ar_only', 'full', 'restore'] as const).filter(scope => scope === 'restore' ? suspended : scope !== data.subscription.suspension_scope).map((scope) => (
              <button
                key={scope}
                className="min-h-11 rounded-xl border border-brass px-4 disabled:opacity-50"
                disabled={!writesReady || busy || !!action}
                onClick={() => open(scope)}
              >
                {scope === 'restore'
                  ? 'Restore subscription access'
                  : scope === 'full'
                    ? 'Suspend menu and AR'
                    : data.subscription.suspension_scope === 'full' ? 'Reduce suspension to AR only' : 'Suspend AR only'}
              </button>
            ))}
          </div>
        )}
      </section>
      {action && (
        <section className={panel} aria-labelledby="billing-action">
          <h3 id="billing-action" ref={actionHeading} tabIndex={-1} className="scroll-mt-4 text-lg font-bold">
            {
              {
                package: agreementActionLabel(data.subscription),
                charge: 'Create separate charge',
                payment: 'Record receipt — not verification',
                verify: 'Verify received payment',
                full: 'Suspend menu and AR',
                ar_only: 'Suspend AR only',
                restore: 'Restore access within paid dates',
                void: 'Void unpaid charge',
              }[action]
            }
          </h3>
          <form className="mt-4 space-y-4" onSubmit={submit}>
            <fieldset
              disabled={busy || !!pending.current}
              className="space-y-4"
            >
              {action === 'package' && (
                <>
                  <label className="block">
                    Versioned package
                    <select
                      className={input}
                      value={plan}
                      onChange={(e) => {setPlan(e.target.value);setConfirmed(false)}}
                      required
                    >
                      <option value="">Choose a package</option>
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} v{p.version} ·{' '}
                          {operatorMoney(p.monthly_price_paisa)}/month{analyticsReady&&analyticsAssignment.catalog.some(v=>v.id===p.id)?' · '+analyticsLevelLabel(analyticsAssignment.catalog.find(v=>v.id===p.id)!.level):''}
                        </option>
                      ))}
                    </select>
                  </label>

                  {!analyticsReady&&<p role="status" className="text-sm">{analyticsAssignment.status==='error'?'Analytics version check failed. Package assignment is paused.':'Checking explicit Analytics package versions…'} {analyticsAssignment.status==='error'&&<button type="button" className="underline" onClick={()=>setAnalyticsRetry(x=>x+1)}>Retry preview</button>}</p>}
                  {currentExplicit&&!explicitTarget&&<p role="alert" className="text-sm font-semibold">This restaurant has an explicit Analytics package. Select another explicit published version; an old legacy version cannot silently replace it.</p>}
                  {analyticsPreview&&<div className="rounded-xl border border-brass/50 p-3 text-sm space-y-1">
                    <p className="font-bold">Explicit Analytics assignment preview</p>
                    <p>Current assigned: {analyticsLevelLabel(analyticsPreview.current_assigned_level)} · Current effective: {analyticsLevelLabel(analyticsPreview.current_effective_level)}</p>
                    <p>New assigned level: <strong>{analyticsLevelLabel(analyticsPreview.level)}</strong></p>
                    <p>Assignment does not confirm payment. The assigned level becomes effective only while the agreement is eligible under the existing billing lifecycle.</p>
                    {!previewMatchesBilling&&<p role="alert">Billing records changed since this page was loaded. <button type="button" className="underline" onClick={()=>{setConfirmed(false);retryBilling();setAnalyticsRetry(x=>x+1)}}>Refresh billing and preview</button> before assigning.</p>}
                    {analyticsPreview.paid_period_blocks_change&&<p role="alert">Current paid term blocks this change.</p>}
                    {analyticsPreview.pending_renewal&&<p role="alert">Settle or void the pending renewal first.</p>}
                  </div>}

                  <div className="grid gap-4 sm:grid-cols-3">
                    <label>
                      {data.subscription ? 'Original agreement start (fixed)' : 'Agreement start (Pakistan time)'}
                      <input
                        className={input}
                        type="date"
                        required
                        value={start}
                        disabled={!!data.subscription}
                        onChange={(e) => setStart(e.target.value)}
                      />
                    </label>
                    <label>
                      Custom dish limit
                      <input
                        className={input}
                        inputMode="numeric"
                        placeholder={`${selectedPlan?.dish_limit ?? ''} (package)`}
                        value={dishLimit}
                        onChange={(e) => setDishLimit(e.target.value)}
                      />
                    </label>
                    <label>
                      Custom AR limit
                      <input
                        className={input}
                        inputMode="numeric"
                        placeholder={`${selectedPlan?.ar_limit ?? ''} (package)`}
                        value={arLimit}
                        onChange={(e) => setArLimit(e.target.value)}
                      />
                    </label>
                  </div>
                  {legacyAccess && <p role="note" className="rounded-lg border border-brass/60 p-3 text-sm font-semibold">
                    Assigning this agreement can turn off existing guest access until a paid term starts.
                  </p>}
                  <p className="text-sm">{packageChangePreview(data.subscription, plan, Date.now())}</p>
                  <p className="text-sm">Blank limits use the selected package defaults. {hasUnappliedSubscriptionCharge(data.charges)
                    ? 'An open subscription charge blocks agreement changes. Settle or void it before continuing.'
                    : 'Any open subscription charge must be settled or voided first.'}</p>
                  <label className="flex gap-3">
                    <input
                      type="checkbox"
                      checked={adjust}
                      onChange={(e) => setAdjust(e.target.checked)}
                    />
                    Explicitly select active dishes and AR when changing limits
                  </label>
                  {adjust && (
                    <div className="max-h-72 space-y-3 overflow-y-auto rounded-xl border p-3">
                      {data.dishes
                        .filter((d: any) => !d.is_archived)
                        .map((d: any) => (
                          <div
                            key={d.id}
                            className="flex flex-wrap items-center gap-4"
                          >
                            <span className="min-w-36 flex-1">{d.name}</span>
                            <label>
                              <input
                                type="checkbox"
                                checked={active.includes(d.id)}
                                onChange={() => setActive(toggle(active, d.id))}
                              />{' '}
                              Dish active
                            </label>
                            <label>
                              <input
                                type="checkbox"
                                checked={ar.includes(d.id)}
                                onChange={() => setAr(toggle(ar, d.id))}
                              />{' '}
                              AR enabled
                            </label>
                          </div>
                        ))}
                    </div>
                  )}
                </>
              )}
              {action === 'charge' && (
                <>
                  <label className="block">
                    Charge type
                    <select
                      className={input}
                      value={kind}
                      onChange={(e) => {
                        setKind(e.target.value);
                        setDescription(
                          {
                            subscription: subscriptionChargeLabel(data.subscription),
                            standard_model:
                              'Approved standard AR model production',
                            setup: 'Managed menu setup',
                            photography: 'Photography service',
                          }[e.target.value] ?? '',
                        );
                      }}
                    >
                      <option value="subscription">{subscriptionChargeLabel(data.subscription)}</option>
                      <option value="standard_model">
                        AR production — separate charge
                      </option>
                      <option value="setup">Optional managed menu setup</option>
                      <option value="photography">
                        Photography — agreed quote
                      </option>
                    </select>
                  </label>
                  <label className="block">
                    Description
                    <input
                      className={input}
                      required
                      maxLength={200}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </label>
                  {kind === 'subscription' && (
                    <label className="block">
                      Calendar months
                      <input
                        className={input}
                        type="number"
                        min={1}
                        max={12}
                        value={months}
                        onChange={(e) => setMonths(e.target.value)}
                      />
                      <span className="text-sm">
                        {subscriptionChargePreview(data.subscription, data.charges)} The server calculates the amount and dates.
                      </span>
                    </label>
                  )}
                  {kind === 'standard_model' && (
                    <label className="block">
                      Dish model
                      <select
                        className={input}
                        required
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                      >
                        <option value="">Choose approved model</option>
                        {data.dishes
                          .filter((d: any) => d.active_model_id)
                          .map((d: any) => (
                            <option key={d.id} value={d.active_model_id}>
                              {d.name}
                            </option>
                          ))}
                      </select>
                      <span className="text-sm">
                        Server requires an approved model.{' '}
                        {assignedPlan
                          ? `Standard production is ${operatorMoney(assignedPlan.standard_model_price_paisa)} on this restaurant’s package.`
                          : 'The server charges the price on this restaurant’s package.'}
                      </span>
                    </label>
                  )}
                  {kind === 'photography' && (
                    <label className="block">
                      Agreed photography amount (Rs)
                      <input
                        className={input}
                        required
                        inputMode="decimal"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                    </label>
                  )}
                  <p className="text-sm">
                    Subscription, setup and standard model rates come from the
                    assigned immutable package version. Creating a charge does
                    not activate access.
                  </p>
                </>
              )}
              {action === 'payment' && (
                <>
                  {isPastTerm(selectedCharge) && <p role="note" className="rounded-lg border border-brass/60 p-3 text-sm font-semibold">
                    This charge covers a past term. Recording or verifying its payment may leave current access expired. Review the dates and ledger before proceeding.
                  </p>}
                  <p>
                    {selectedCharge?.description} · outstanding{' '}
                    {operatorMoney(
                      (selectedCharge?.amount_paisa ?? 0) -
                        (selectedCharge?.allocated_paisa ?? 0),
                    )}
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label>
                      Received amount (Rs)
                      <input
                        className={input}
                        required
                        inputMode="decimal"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                    </label>
                    <label>
                      Date received
                      <input
                        className={input}
                        type="date"
                        required
                        value={received}
                        onChange={(e) => setReceived(e.target.value)}
                      />
                    </label>
                  </div>
                  <label className="block">
                    Method
                    <select
                      className={input}
                      value={method}
                      onChange={(e) => setMethod(e.target.value)}
                    >
                      {[
                        'bank_transfer',
                        'cash',
                        'easypaisa',
                        'jazzcash',
                        'other',
                      ].map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    Receipt/reference (unique for method)
                    <input
                      className={input}
                      required
                      maxLength={128}
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                    />
                  </label>
                  <p className="text-sm">
                    Recorded receipts remain unverified. Overpayments remain
                    unallocated credit and do not buy extra months
                    automatically.
                  </p>
                </>
              )}
              {action === 'verify' && (
                <>
                  {isPastTerm(intendedCharge) && <p role="note" className="rounded-lg border border-brass/60 p-3 text-sm font-semibold">
                    This receipt is for a past subscription term. Verifying it may leave current access expired.
                  </p>}
                  <p>
                    Verification allocates this receipt to its intended charge.
                    Only a fully allocated subscription charge updates paid-through, once. Verified payment does not lift suspension or open a term before its start. Check the bank or wallet statement, or the actual cash receipt, first.
                  </p>
                  <label className="flex gap-3">
                    <input
                      type="checkbox"
                      required
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                    />
                    I checked this payment and authorize verification.
                  </label>
                </>
              )}
              {['full', 'ar_only', 'restore'].includes(action) && (
                <p>
                  Public access changes on subsequent requests. Existing QR
                  codes, menu content and files remain intact. Restore cannot
                  extend an expired subscription. Previously issued signed model
                  links can remain usable until their short expiry.
                </p>
              )}
              {action === 'void' && (
                <p>
                  Only unallocated charges with no recorded receipt awaiting review can be voided. The original charge
                  stays in audit history. Verified allocations need a separately
                  reviewed financial correction.
                </p>
              )}
              {['package', 'full', 'ar_only', 'restore', 'void'].includes(
                action,
              ) && (
                <label className="flex gap-3 rounded-xl border border-brass/50 p-3 text-sm">
                  <input
                    type="checkbox"
                    required
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  <span>
                    I reviewed the affected restaurant, paid dates and limits,
                    and authorize this change{action==='package'&&explicitTarget?' including the exact displayed Analytics level':''}. An assignment does not confirm
                    payment; restoring access does not extend expired dates.
                  </span>
                </label>
              )}
              <label className="block">
                Action reason
                <input
                  className={input}
                  required
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
            </fieldset>
            <div className="flex flex-wrap gap-3">
              <button className={button} disabled={busy || (!pending.current&&analyticsBlocked) || !maySubmitOperatorBilling(writesReady, !!pending.current)}>
                {busy
                  ? 'Saving…'
                  : pending.current
                    ? 'Retry same request'
                    : action === 'verify'
                      ? 'Authorize payment verification'
                      : 'Confirm action'}
              </button>
              <button
                type="button"
                className="min-h-11 px-4 underline"
                disabled={busy}
                onClick={() => {
                  pending.current = null;
                  setAction(null);
                  setRevision((x) => x + 1);
                  requestAnimationFrame(() => {
                    const opener = actionOpener.current;
                    if (opener?.isConnected && !opener.matches(':disabled')) opener.focus();
                    else document.getElementById('detail-tab-' + tab)?.focus();
                  });
                }}
              >
                Cancel / reload
              </button>
            </div>
          </form>
        </section>
      )}
      <section
        hidden={tab !== 1}
        role="tabpanel"
        id="billing-panel-1"
        aria-labelledby="detail-tab-1"
        className={panel}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="billing-section-1" className="scroll-mt-8 font-bold">
            Charges and renewals
          </h3>
          <button
            className={button}
            disabled={!writesReady || !data.subscription || busy || !!action}
            onClick={() => open('charge')}
          >
            Create charge
          </button>
        </div>
        {!data.subscription && (
          <p className="mt-3 text-sm">A package agreement is required before a charge can be created.{' '}
            <button type="button" className="min-h-11 font-semibold underline underline-offset-4" disabled={!!action || busy}
              onClick={() => billingTab(0)}>Go to Subscription</button>
          </p>
        )}
        {!data.charges.length ? (
          <p className="mt-4">No charges recorded.</p>
        ) : (
          <ul className="mt-3 divide-y divide-paper-border dark:divide-night-border">
            {[...data.charges].sort((a, b) => Number(isPastTerm(b)) - Number(isPastTerm(a))
              || Number(openTermCharge(b)) - Number(openTermCharge(a))).map((c: any) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div>
                  <p className="font-semibold">
                    {c.description} · {operatorMoney(c.amount_paisa)}
                  </p>
                  <p className="text-xs">
                    {c.kind} ·{' '}
                    {c.voided
                      ? 'Voided'
                      : c.applied
                        ? 'Applied to subscription'
                        : `Allocated ${operatorMoney(c.allocated_paisa)}`}{' '}
                    {c.period_start
                      ? `· ${date(c.period_start)} → ${date(c.period_end)}`
                      : ''}
                  </p>
                  {isPastTerm(c) && <p className="mt-1 text-sm font-semibold">Past term: payment may not restore current access.</p>}
                </div>
                <div className="flex flex-wrap gap-3">
                  {!c.voided &&
                    c.status === 'posted' &&
                    c.allocated_paisa < c.amount_paisa && (
                      <button
                        className={button}
                        disabled={!writesReady || busy || !!action}
                        onClick={() => open('payment', c.id)}
                      >
                        Record receipt
                      </button>
                    )}
                  {!c.voided && c.has_recorded_receipt === true && <span className="text-xs opacity-75">Review the recorded receipt before voiding.</span>}
                  {!c.voided && !c.allocated_paisa && c.has_recorded_receipt === false && (
                    <button
                      className="min-h-11 underline"
                      disabled={!writesReady || busy || !!action}
                      onClick={() => open('void', c.id)}
                    >
                      Void
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section
        hidden={tab !== 2}
        role="tabpanel"
        id="billing-panel-2"
        aria-labelledby="detail-tab-2"
        className={panel}
      >
        <h3 id="billing-section-2" className="scroll-mt-8 font-bold">
          Payment history
        </h3>
        <p className="mt-1 text-xs">
          Recorded ≠ verified. Latest 100 receipts. Credit is retained without
          extending service.
        </p>
        {!data.payments.length ? (
          <p className="mt-4">No receipts recorded.</p>
        ) : (
          <ul className="mt-3 divide-y divide-paper-border dark:divide-night-border">
            {[...data.payments].sort((a, b) => Number(b.status === 'recorded') - Number(a.status === 'recorded')).map((p: any) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div>
                  <p className="font-semibold">
                    {operatorMoney(p.amount_paisa)} ·{' '}
                    {p.status === 'posted'
                      ? 'Verified'
                      : 'Recorded — awaiting verification'}
                  </p>
                  <p className="break-all text-xs">
                    {date(p.received_at)} · {p.method} · {p.receipt_reference}
                  </p>
                  {p.status === 'posted' && (
                    <p className="text-xs">
                      Unallocated credit{' '}
                      {operatorMoney(p.amount_paisa - p.allocated_paisa)} ·
                      verified by {p.verified_by}
                    </p>
                  )}
                </div>
                {p.status === 'recorded' && (
                  <button
                    className={button}
                    disabled={!writesReady || busy || !!action}
                    onClick={() => open('verify', p.id)}
                  >
                    Review and verify
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section
        hidden={tab !== 3}
        role="tabpanel"
        id="billing-panel-3"
        aria-labelledby="detail-tab-3"
        className={panel}
      >
        <h3 id="billing-section-3" className="scroll-mt-8 font-bold">
          Privileged action history
        </h3>
        <p className="mt-1 text-xs">
          Latest 100 immutable records. Full financial snapshots remain in the
          backend audit.
        </p>
        <ul className="mt-3 space-y-3">
          {data.audit.map((a: any) => (
            <li
              key={a.id}
              className="break-words border-b border-paper-border py-2 text-sm dark:border-night-border"
            >
              <p>
                {a.action} · {a.relation} · {date(a.created_at)}
              </p>
              <p>
                {a.reason ?? 'System / migration'}
                <span className="block text-xs">
                  Actor: {a.actor ?? 'Database operation'}
                </span>
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
