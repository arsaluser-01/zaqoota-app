import React from 'react';

const states = {
  active: ['Active', 'The paid agreement is active.'],
  grace: ['Grace period', 'The paid term ended, but the agreement is still in its grace period.'],
  pending: ['Pending payment', 'The agreement does not have a paid term yet.'],
  upcoming: ['Upcoming', 'The agreement has not started yet.'],
  expired: ['Expired', 'The agreement and any grace period have ended.'],
  suspended: ['Suspended', 'The agreement is suspended. Use the effective access below to see what is blocked.'],
  demo: ['Demo access', 'A time-limited demo grants access separately from the paid agreement.'],
  unassigned: ['Unassigned', 'No package agreement is assigned.'],
} as const;

type EffectiveState = keyof typeof states;

function getState(value: unknown): EffectiveState | null {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(states, value)
    ? value as EffectiveState : null;
}

const access = (value: unknown) => value === true ? 'On' : value === false ? 'Off' : 'Unavailable';

export function AdminEntitlementStatus({ effective }: { effective: unknown }) {
  const e = effective && typeof effective === 'object' ? effective as Record<string, unknown> : {};
  const state = getState(e.status);
  return <>{state ? states[state][0] : 'Status unavailable'}</>;
}

export default function AdminEntitlementSummary({ effective, start, paidThrough }: {
  effective: unknown;
  start: string;
  paidThrough: string;
}) {
  const e = effective && typeof effective === 'object' ? effective as Record<string, unknown> : {};
  const state = getState(e.status);
  const legacy = state === 'unassigned' && e.menu === true && e.ar === true;
  const unassigned = state === 'unassigned' && e.menu === false && e.ar === false;
  const limit = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value : legacy ? 'Legacy' : unassigned ? 'Not assigned' : 'Unavailable';
  const explanation = legacy ? 'Legacy access is still in effect without a package agreement.'
    : unassigned ? 'No package agreement or legacy access is in effect.'
    : state ? states[state][1] : 'The subscription state could not be read.';
  const noArQuota = (state === 'active' || state === 'grace' || state === 'demo') &&
    e.menu === true && e.ar === false && e.ar_limit === 0;

  return (
    <>
      <p className="mt-3 text-sm">{explanation}{noArQuota && ' AR is not included in the current limits.'}</p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div><dt>Agreement start</dt><dd>{start}</dd></div>
        <div><dt>Paid through (exclusive)</dt><dd>{paidThrough}</dd></div>
        <div><dt>Menu entitlement</dt><dd>{access(e.menu)}</dd></div>
        <div><dt>AR entitlement</dt><dd>{access(e.ar)}</dd></div>
        <div><dt>Dish limit</dt><dd>{limit(e.dish_limit)}</dd></div>
        <div><dt>AR limit</dt><dd>{limit(e.ar_limit)}</dd></div>
      </dl>
      <p className="mt-3 text-xs">Dates use Pakistan time. Entitlement is separate from menu publication and device playback. The dates above describe the paid agreement, not a demo.</p>
    </>
  );
}
