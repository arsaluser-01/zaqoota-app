import { useId, useRef, useState } from 'react';
import { capacityComparison, entitlementBasis, entitlementGateInventory, type PreviewPlan } from '../../lib/adminEntitlementInspector';
import { PAKISTAN_TIME_ZONE } from '../../lib/pakistanTime';

const pakistanTime = new Intl.DateTimeFormat('en-PK', {
  timeZone:PAKISTAN_TIME_ZONE, dateStyle:'medium', timeStyle:'short',
});
export default function AdminEntitlementInspector({ effective, subscription, dishes, plans }: {
  effective: unknown; subscription: unknown; dishes: unknown; plans: readonly PreviewPlan[];
}) {
  const id = useId();
  const disclosure = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [planId, setPlanId] = useState('');
  const chosen = plans.find(plan => plan.id === planId);
  const basis = entitlementBasis(effective, subscription);
  const comparison = chosen ? capacityComparison(dishes, chosen) : null;

  return <details ref={disclosure} onToggle={event => setExpanded(event.currentTarget.open)} className="mt-4 rounded-xl border border-current/20 p-3">
    <summary ref={summary} className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 font-semibold focus-visible:outline focus-visible:outline-2">
      <span>Package impact preview</span>
      <span aria-hidden="true" className="text-sm underline underline-offset-4">{expanded ? 'Hide preview' : 'Show preview'}</span>
    </summary>
    <div className="mt-2 space-y-3 text-sm">
      <p>Compare the current menu with a published package’s default limits. This does not assign a package, change access, or forecast a bill.</p>
      {basis.state === 'grace' && <p>{basis.graceUntil
        ? 'Current grace period ends at ' + pakistanTime.format(new Date(basis.graceUntil)) + ' Pakistan time (exclusive).'
        : 'Current access is in grace, but its end time is unavailable.'}</p>}
      {basis.state === 'pending' && <p>Payment is pending; this preview does not grant access.</p>}
      {basis.state === 'demo' && <p>Current limits are from demo access, not necessarily the assigned package.</p>}
      {basis.state === 'suspended' && <p>{basis.suspension === 'ar_only' ? 'AR is suspended; menu access depends on the current term.'
        : basis.suspension === 'full' ? 'Menu and AR are suspended.' : 'The agreement is suspended; scope is unavailable here.'}</p>}
      {basis.state === null && <p>Current entitlement data is unavailable. No access decision was inferred.</p>}
      {plans.length === 0 ? <p>No published package is available to compare.</p> : <label htmlFor={id} className="block space-y-1">
        <span className="font-semibold">Compare a published package version</span>
        <select id={id} className="min-h-11 w-full rounded-lg border border-current/25 bg-transparent px-3" value={chosen?.id ?? ''}
          onChange={event => setPlanId(event.target.value)}>
          <option value="">Choose a package to preview</option>
          {plans.map(plan => <option value={plan.id} key={plan.id}>{plan.name} · v{plan.version}</option>)}
        </select>
      </label>}
      {chosen && <>
        <dl className="grid grid-cols-2 gap-2 rounded-lg border border-current/20 p-3">
          <div><dt>Current effective dish limit</dt><dd>{basis.dishLimit ?? 'Not available'}</dd></div>
          <div><dt>Selected package dish limit</dt><dd>{chosen.dish_limit}</dd></div>
          <div><dt>Current effective AR limit</dt><dd>{basis.arLimit ?? 'Not available'}</dd></div>
          <div><dt>Selected package AR limit</dt><dd>{chosen.ar_limit}</dd></div>
        </dl>
        {!comparison ? <p role="status">Capacity comparison unavailable. No usage was assumed.</p> : <div role="status" className="space-y-1">
          <p>{comparison.dishes} active dishes. {comparison.excessDishes
            ? `${comparison.excessDishes} would exceed the selected default dish limit.` : 'This count fits the selected default dish limit.'}</p>
          <p>{comparison.arEvidence === 'unavailable' ? 'AR usage cannot be estimated from this report.'
            : `Up to ${comparison.linkedArUpperBound} active dishes have AR enabled and a linked model. ${comparison.arEvidence === 'review'
              ? 'Check the approved-model count before changing the package.'
              : 'This upper bound fits the selected default AR limit.'} Model approval is not checked here.`}</p>
        </div>}
        <p>Custom overrides, demo terms, paid-period restrictions and eligibility checks can change the outcome of an actual package change.</p>
      </>}
      <h4 className="pt-2 font-bold">What the app checks</h4>
      <dl className="space-y-2">
        {entitlementGateInventory.map(row => <div className="rounded-lg border border-current/20 p-2" key={row.label}>
          <dt className="font-semibold">{row.label}</dt><dd>{row.gate}. {row.note}</dd>
        </div>)}
      </dl>
      <button type="button" className="min-h-11 rounded-lg border border-current/25 px-3 font-semibold"
        onClick={() => {
          if (disclosure.current) disclosure.current.open = false;
          summary.current?.focus();
        }}>
        Close preview
      </button>
    </div>
  </details>;
}
