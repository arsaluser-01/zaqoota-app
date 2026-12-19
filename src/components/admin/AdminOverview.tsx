import {
  Store,
  BadgeCheck,
  Clock3,
  CalendarClock,
  ArrowUpRight,
} from 'lucide-react';
import AdminAttentionQueue from './AdminAttentionQueue';
import type { readAdminAttention } from '../../lib/adminAttention';
import { operatorMoney } from '../../lib/operator';
const panel =
  'rounded-2xl border border-[#E6E2D8] bg-white p-5 dark:border-[#2F3B32] dark:bg-[#1A201B]';
export default function AdminOverview({
  data,
  onOpen,
  onFilter,
  attentionClient,
}: {
  data: any;
  onOpen: (id: string) => void;
  onFilter: (status: string) => void;
  attentionClient?: Parameters<typeof readAdminAttention>[0] | null;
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
      <section aria-label="Restaurant filters" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Restaurants', value: c.restaurants, status: 'all', Icon: Store },
          { label: 'Active subscriptions', value: c.active, status: 'active', Icon: BadgeCheck },
          { label: 'Pending payment', value: c.pending, status: 'pending', Icon: Clock3 },
          { label: 'Expired', value: c.expired, status: 'expired', Icon: CalendarClock },
        ].map(({ label, value, status, Icon }) => {
          const content = <>
            <span className="admin-kpi-top">
              <span>{label}</span>
              <span className="admin-kpi-icon"><Icon size={17} aria-hidden="true" /></span>
            </span>
            <strong className="mt-2 block text-3xl">{value}</strong>
            <span className="admin-kpi-link">View restaurants <ArrowUpRight size={13} aria-hidden="true" /></span>
          </>;
          return status === 'all' ? (
            <div key={status} className="admin-kpi">
              <button type="button" className="block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                onClick={() => onFilter('all')}>{content}</button>
              <button type="button"
                className="mt-2 flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-white/35 px-2 text-left text-xs font-semibold hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-3"
                onClick={() => onFilter('unassigned')}>
                <span>Without an agreement</span><span className="tabular-nums">{c.unassigned}</span>
              </button>
            </div>
          ) : (
            <button key={status} type="button" className="admin-kpi" onClick={() => onFilter(status)}>
              {content}
            </button>
          );
        })}
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <AdminAttentionQueue compact client={attentionClient} onOpen={onOpen} onViewAll={() => onFilter('all')} />
        <section className={panel}>
          <h3 className="font-bold">Renewals in the next 7 days</h3>
          <p className="mt-1 text-sm opacity-75">Review paid-through dates before service lapses.</p>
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
                      <span aria-hidden="true">→</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className={panel}>
          <h3 className="font-bold">Billing position · PKR</h3>
          <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
            {[
              ['Outstanding charges', f.outstanding_paisa],
              ['Verified receipts', f.verified_receipts_paisa],
              ['Awaiting verification', f.unverified_receipts_paisa],
              ['Unallocated credit', f.unallocated_credit_paisa],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm opacity-70">{label}</dt>
                <dd className="mt-1 break-words text-base font-bold tabular-nums sm:text-lg">
                  {operatorMoney(Number(value))}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs opacity-75">All-time records. Charges are not revenue. Unverified receipts do not renew service.</p>
        </section>
      <details className={panel}>
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">More overview details</summary>
        <p className="text-sm opacity-75">Publication, package distribution and operator history.</p>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <section className="min-w-0">
          <h3 className="font-bold">Publication & access</h3>
          <dl className="mt-4 space-y-3 text-sm">
            {[
              ['Published menus', c.published],
              ['Draft menus', c.draft],
              ['Suspended agreements', c.suspended],
              ['Upcoming agreements', c.upcoming],
              ['In grace period', c.grace],
              ['Active dishes', c.active_dishes],
              ['Active AR dishes', c.active_ar],
              ['Over recorded capacity', c.over_capacity],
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
        <section className="min-w-0">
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
      <section className="mt-5 border-t border-current/15 pt-4">
        <h3 className="font-bold">Recent operator actions</h3>
        <p className="mt-1 text-xs opacity-70">
          Latest 10 platform actions. Restaurant details show up to 100 recent actions.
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
      </details>
    </div>
  );
}
