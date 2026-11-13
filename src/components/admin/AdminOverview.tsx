import {
  Store,
  BadgeCheck,
  Clock3,
  CalendarClock,
  ArrowUpRight,
} from 'lucide-react';
import { operatorMoney } from '../../lib/operator';
const panel =
  'rounded-2xl border border-[#E6E2D8] bg-white p-5 dark:border-[#2F3B32] dark:bg-[#1A201B]';
export default function AdminOverview({
  data,
  onOpen,
  onFilter,
}: {
  data: any;
  onOpen: (id: string) => void;
  onFilter: (status: string) => void;
}) {
  if (!data) return null;
  const c = data.counts,
    f = data.financial;
  return (
    <div className="space-y-5">
      <div className="admin-overview-title">
        <h2 className="text-2xl font-bold">Operations overview</h2>
        <p className="mt-1 text-sm opacity-70">
          Live agreements, capacity and payment records · Pakistan time
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Restaurants', c.restaurants, 'all', Store],
          ['Active subscriptions', c.active, 'active', BadgeCheck],
          ['Pending payment', c.pending, 'pending', Clock3],
          ['Expired', c.expired, 'expired', CalendarClock],
        ].map(([label, value, status, Icon]: any) => (
          <button
            key={label}
            className="admin-kpi"
            onClick={() => onFilter(String(status))}
          >
            <span className="admin-kpi-top">
              <span>{label}</span>
              <span className="admin-kpi-icon">
                <Icon size={17} />
              </span>
            </span>
            <strong className="mt-2 block text-3xl">{value}</strong>
            <span className="admin-kpi-link">
              View restaurants <ArrowUpRight size={13} />
            </span>
          </button>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <section className={panel}>
          <h3 className="font-bold">Publication & access</h3>
          <dl className="mt-4 space-y-3 text-sm">
            {[
              ['Published menus', c.published],
              ['Draft menus', c.draft],
              ['Suspended agreements', c.suspended],
              ['Upcoming agreements', c.upcoming],
              ['In grace period', c.grace],
              ['Package unassigned', c.unassigned],
              ['Active dishes', c.active_dishes],
              ['Active AR dishes', c.active_ar],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt>{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs opacity-70">
            Publication does not guarantee access. Paid dates and suspension are
            enforced separately.
          </p>
        </section>
        <section className={panel + ' lg:col-span-2'}>
          <h3 className="font-bold">Billing position · PKR</h3>
          <dl className="mt-4 grid grid-cols-2 gap-5">
            {[
              ['Outstanding charges', f.outstanding_paisa],
              ['Verified receipts', f.verified_receipts_paisa],
              ['Awaiting verification', f.unverified_receipts_paisa],
              ['Unallocated credit', f.unallocated_credit_paisa],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm opacity-70">{label}</dt>
                <dd className="mt-1 text-xl font-bold">
                  {operatorMoney(Number(value))}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-xs opacity-70">
            All-time recorded amounts. Charges are not revenue. Unverified
            receipts do not reduce balances or renew service. No overdue-payment
            claim is made without a reliable due date.
          </p>
        </section>
      </div>
      {(c.expired > 0 || c.over_capacity > 0 || c.unassigned > 0) && (
        <section
          className={panel + ' border-[#C5A059]'}
          aria-label="Actionable warnings"
        >
          <h3 className="font-bold">Needs attention</h3>
          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            {c.expired > 0 && (
              <button
                className="min-h-11 underline"
                onClick={() => onFilter('expired')}
              >
                {c.expired} expired agreements — review renewal
              </button>
            )}
            {c.unassigned > 0 && (
              <button
                className="min-h-11 underline"
                onClick={() => onFilter('unassigned')}
              >
                {c.unassigned} restaurants without an agreement
              </button>
            )}
            {c.over_capacity > 0 && (
              <p>
                {c.over_capacity} restaurants over recorded capacity — review
                limits before release.
              </p>
            )}
          </div>
        </section>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className={panel}>
          <h3 className="font-bold">Renewals in the next 7 days</h3>
          {!data.renewals.length ? (
            <p className="mt-4 text-sm opacity-70">
              No active agreements expire in this window.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#C5A059]/20">
              {data.renewals.map((r: any) => (
                <li key={r.id}>
                  <button
                    className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left"
                    onClick={() => onOpen(r.id)}
                  >
                    <span className="font-semibold">{r.name}</span>
                    <span className="text-sm">
                      {new Date(r.paid_until).toLocaleDateString('en-PK', {
                        timeZone: 'Asia/Karachi',
                      })}{' '}
                      →
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={panel}>
          <h3 className="font-bold">Package distribution</h3>
          {!data.packages.length ? (
            <p className="mt-4 text-sm">No restaurants yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.packages.map((p: any) => (
                <li
                  key={p.name + ':' + p.version}
                  className="flex justify-between gap-3 text-sm"
                >
                  <span>
                    {p.name}
                    {p.version ? ` · v${p.version}` : ''}
                  </span>
                  <strong>{p.restaurants}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className={panel}>
        <h3 className="font-bold">Recent operator actions</h3>
        <p className="mt-1 text-xs opacity-70">
          Latest 10 actions; complete restaurant history is available in its
          details.
        </p>
        {!data.recent_actions.length ? (
          <p className="mt-4 text-sm">No operator activity recorded.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[#C5A059]/20">
            {data.recent_actions.map((a: any) => (
              <li key={a.id} className="py-3 text-sm">
                <p className="font-semibold">
                  {a.relation.replaceAll('_', ' ')} · {a.action}
                </p>
                <p className="mt-1 break-words opacity-75">
                  {a.reason || 'System / migration'} ·{' '}
                  {new Date(a.created_at).toLocaleString('en-PK', {
                    timeZone: 'Asia/Karachi',
                  })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
