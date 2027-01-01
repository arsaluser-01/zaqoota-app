import { PAKISTAN_TIME_ZONE } from './pakistanTime';
type Agreement = { starts_at?: unknown; paid_until?: unknown; plan_version_id?: unknown };
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const timestamp = (value: unknown): number | null =>
  typeof value === 'string' && Number.isFinite(Date.parse(value)) ? Date.parse(value) : null;
const pakistanTime = new Intl.DateTimeFormat('en-GB', { timeZone:PAKISTAN_TIME_ZONE, dateStyle:'medium', timeStyle:'short' });
const problemDate = (value: number) => pakistanTime.format(new Date(value)) + ' Pakistan time';

export function agreementActionLabel(agreement: unknown) {
  return agreement === null ? 'Assign first package' : 'Review package change';
}

export function packageChangePreview(agreement: unknown, selected: string, currentTime: number) {
  if (agreement === null) {
    return 'Choose the first agreement start at midnight Pakistan time. Saving the agreement does not create a charge, verify payment, or grant paid access.';
  }
  const record: Agreement = object(agreement) ? agreement : {};
  const start = timestamp(record.starts_at);
  const boundary = timestamp(record.paid_until);
  const currentPlan = typeof record.plan_version_id === 'string' && record.plan_version_id ? record.plan_version_id : null;
  if (start !== null && (start + 5 * 60 * 60 * 1000) % 86400000 !== 0) {
    return 'The original start is fixed and is not midnight Pakistan time. This editor cannot change this legacy agreement. Billing support must review it.';
  }
  const retained = 'The original start, paid-through date and payment history stay unchanged.';
  if (!selected || currentPlan === null || start === null || boundary === null || !Number.isFinite(currentTime))
    return retained + ' Select a published version and review eligibility. This form does not schedule a future change.';
  if (selected === currentPlan)
    return retained + ' This keeps the same version. Custom limits and any explicitly selected dish or AR settings can change immediately if the server accepts them.';
  if (boundary > currentTime) {
    const why = boundary > start ? 'The recorded paid term runs through ' : 'The recorded agreement boundary is ';
    return why + problemDate(boundary) + ' (exclusive). The server blocks a different version until that boundary. Nothing is queued or prorated.';
  }
  return retained + ' If the server accepts this different version, it changes the agreement now, not on a future date. It does not create a new paid term or prorate a past one.';
}

export function hasUnappliedSubscriptionCharge(charges: unknown) {
  return Array.isArray(charges) && charges.some(row => object(row) && row.kind === 'subscription' &&
    row.applied === false && row.voided === false);
}

export function subscriptionChargeLabel(agreement: unknown) {
  if (!object(agreement)) return 'Subscription term charge';
  const start = timestamp(agreement.starts_at);
  const boundary = timestamp(agreement.paid_until);
  if (start === null || boundary === null || boundary < start) return 'Subscription term charge';
  return boundary === start ? 'First subscription term' : 'Subscription renewal';
}

export function subscriptionChargePreview(agreement: unknown, charges: unknown) {
  if (hasUnappliedSubscriptionCharge(charges)) {
    return 'A subscription charge is already open. The server reuses it without changing its months, dates or amount.';
  }
  if (subscriptionChargeLabel(agreement) === 'First subscription term') {
    return 'This charges for the first term only. The server starts it no earlier than the agreement start or today (Pakistan time).';
  }
  return 'The server starts the term at the latest of the agreement start, paid-through date or today (Pakistan time). An open subscription charge, if any, is reused.';
}

export function billingLifecycleNotice(action: string | null, firstAgreement: boolean, receipt: unknown) {
  if (action === 'package') return firstAgreement
    ? 'First package assigned. No charge or payment was recorded, and paid access has not started.'
    : 'Agreement saved. Paid dates and payment history were not changed.';
  if (action === 'payment') return 'Receipt recorded only. Recording does not verify payment or change access.';
  if (action === 'verify') return 'Verification saved. Check the charge allocation and effective access separately.';
  if (action === 'charge') return object(receipt) && receipt.existing === true
    ? 'Open subscription charge reused. Dates, amount and access did not change.'
    : 'Charge recorded. It does not verify payment or extend access.';
  return 'Action saved and audited.';
}
