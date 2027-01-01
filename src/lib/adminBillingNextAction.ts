import { PAKISTAN_TIME_ZONE } from './pakistanTime';
type BillingSnapshot = {
  subscription?: { paid_until?: string | null } | null;
  effective?: { status?: string; menu?: boolean } | null;
  charges: Array<{ kind?: string; status?: string; applied?: boolean; voided?: boolean; period_end?: string | null }>;
  payments: Array<{ status?: string }>;
};

type BillingAction = { title: string; detail: string; tab?: 0 | 1 | 2; label?: string };
const pkDate = new Intl.DateTimeFormat('en-CA', {timeZone: PAKISTAN_TIME_ZONE, year: 'numeric', month: 'numeric', day: 'numeric'});
const calendarDay = (when: number) => {
  const parts = Object.fromEntries(pkDate.formatToParts(when).map(p => [p.type, Number(p.value)]));
  return Date.UTC(parts.year, parts.month - 1, parts.day) / 86400000;
};

export function nextBillingAction(snapshot: BillingSnapshot, now: number, unverifiedTotal?: number | null): BillingAction {
  const {subscription, effective, charges, payments} = snapshot;
  if (payments.some(p => p.status === 'recorded') || Number(unverifiedTotal ?? 0) > 0)
    return {title: 'Review recorded receipts', detail: 'Match the receipt to the actual payment and intended charge before verifying. Recording alone does not renew service.', tab: 2, label: 'Open payment history'};
  if (effective?.status === 'demo')
    return {title: 'Demo access', detail: 'Check demo and subscription dates separately. Demo access is not evidence of a paid term.', tab: 0, label: 'Review subscription'};
  if (effective?.status === 'suspended')
    return {title: 'Review suspension', detail: 'Payment or renewal will not remove a suspension. Review access separately.', tab: 0, label: 'Review subscription'};
  if (effective?.status === 'unassigned' && !subscription)
    return {title: 'Assign the first package', detail: effective.menu
      ? 'This restaurant currently has legacy menu access. Check the impact before assigning an agreement.'
      : 'Choose an agreement before starting billing. Assigning alone does not activate a paid term.', tab: 0, label: 'Open subscription'};
  const renewal = charges.filter(c => c.kind === 'subscription' && c.status === 'posted' && !c.voided && !c.applied);
  if (renewal.some(c => typeof c.period_end === 'string' && Date.parse(c.period_end) <= now))
    return {title: 'Review a past-term charge', detail: 'Confirm its dates and receipts before taking action. Payment against an old term may not restore current access.', tab: 1, label: 'Open charges'};
  if (renewal.length)
    return {title: 'Continue the existing renewal', detail: payments.length >= 100 && unverifiedTotal == null
      ? 'Check receipt history and totals before recording a payment. Only recent records are shown.'
      : 'Check the term and outstanding amount. Use the existing charge rather than creating a duplicate.', tab: 1, label: 'Open charges'};
  if (charges.length >= 100 || (payments.length >= 100 && unverifiedTotal == null))
    return {title: 'Check the full billing position', detail: 'Recent history may not show older open items. Review totals and any linked receipts before starting another charge.', tab: 1, label: 'Open charges'};
  if (subscription && (effective?.status === 'expired' || effective?.status === 'pending' || effective?.status === 'grace'))
    return {title: effective.status === 'pending' ? 'Review first-term billing' : 'Review renewal now', detail: 'Check the next term and charge details. Only verified payment covering the full charge advances the paid term.', tab: 1, label: 'Open charges'};
  const paidUntil = subscription?.paid_until ? Date.parse(subscription.paid_until) : NaN;
  if (effective?.status === 'active' && Number.isFinite(paidUntil) && Number.isFinite(now)) {
    const days = calendarDay(paidUntil) - calendarDay(now);
    if (days >= 0 && days <= 14) {
      const due = days === 0 ? 'today' : days === 1 ? 'in 1 day' : `in ${days} days`;
      return {title: days <= 3 ? 'Renewal due soon' : days <= 7 ? 'Follow up on renewal' : 'Prepare the next renewal',
        detail: `The paid term ends ${due} in Pakistan time. Check the next charge before the term ends.`, tab: 1, label: 'Open charges'};
    }
    if (days > 14) return {title: 'No renewal follow-up due', detail: 'The paid term ends in more than 14 calendar days. Check this view for upcoming renewals and receipt reviews.'};
  }
  return {title: 'Review subscription details', detail: 'No follow-up date could be confirmed from the available billing information.', tab: 0, label: 'Open subscription'};
}
