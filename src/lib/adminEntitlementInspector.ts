const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const count = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

export type PreviewPlan = { id: string; name: string; version: number; dish_limit: number; ar_limit: number };
const states = ['active', 'grace', 'pending', 'upcoming', 'expired', 'suspended', 'demo', 'unassigned'] as const;
type EffectiveState = typeof states[number];
export type EntitlementBasis = {
  state: EffectiveState | null; graceUntil: string | null; suspension: 'full' | 'ar_only' | null;
  dishLimit: number | null; arLimit: number | null;
};

export function entitlementBasis(effective: unknown, subscription: unknown): EntitlementBasis {
  const raw = object(effective) ? effective : {};
  const agreement = object(subscription) ? subscription : {};
  const state = states.find(candidate => candidate === raw.status) ?? null;
  const dates = typeof agreement.grace_until === 'string' && Number.isFinite(Date.parse(agreement.grace_until));
  const suspension = state === 'suspended' && (agreement.suspension_scope === 'full' || agreement.suspension_scope === 'ar_only')
    ? agreement.suspension_scope : null;
  return {
    state, graceUntil: state === 'grace' && dates ? agreement.grace_until as string : null,
    suspension,
    dishLimit: state && count(raw.dish_limit) ? raw.dish_limit : null,
    arLimit: state && count(raw.ar_limit) ? raw.ar_limit : null,
  };
}

export function usageFromBillingRows(value: unknown): { dishes: number; linkedArUpperBound: number | null } | null {
  if (!Array.isArray(value)) return null;
  let dishes = 0;
  let linkedArUpperBound = 0;
  let arEvidence = true;
  for (const row of value) {
    if (!object(row) || typeof row.is_available !== 'boolean' || typeof row.is_archived !== 'boolean') return null;
    if (!row.is_available || row.is_archived) continue;
    dishes++;
    if (typeof row.ar_enabled !== 'boolean') arEvidence = false;
    else if (row.ar_enabled) {
      if (typeof row.active_model_id === 'string' && row.active_model_id.trim()) linkedArUpperBound++;
      else if (row.active_model_id !== null) arEvidence = false;
    }
  }
  return { dishes, linkedArUpperBound: arEvidence ? linkedArUpperBound : null };
}

export function capacityComparison(dishes: unknown, plan: Pick<PreviewPlan,'dish_limit'|'ar_limit'>) {
  const usage = usageFromBillingRows(dishes);
  if (!usage || !count(plan.dish_limit) || !count(plan.ar_limit)) return null;
  return {
    ...usage,
    excessDishes: Math.max(usage.dishes - plan.dish_limit, 0),
    arEvidence: usage.linkedArUpperBound === null ? 'unavailable' : usage.linkedArUpperBound > plan.ar_limit ? 'review' : 'within',
  } as const;
}

export const entitlementGateInventory = [
  { label: 'Menu visibility and publishing', gate: 'Backend entitlement + publication',
    note: 'The menu read checks effective menu access and publication. A separate backend guard checks entitlement when publishing.' },
  { label: 'AR models and active limits', gate: 'Backend entitlement + item eligibility',
    note: 'AR delivery checks effective AR access and item availability. Capacity counts active dishes and enabled, approved linked models. This preview does not verify playback.' },
  { label: 'QR table ordering', gate: 'Backend table setup + menu entitlement',
    note: 'A published menu, active table and effective menu access are required by the table flow reviewed. No separate package ordering flag is confirmed for this path.' },
  { label: 'Takeaway and delivery handoff', gate: 'Restaurant configuration',
    note: 'WhatsApp mode and recipient are configured by the restaurant. The public settings read checks publication, not a separate package ordering flag. A draft is not a confirmed order.' },
  { label: 'Structured menu import', gate: 'Role and draft validation',
    note: 'The source reviewed validates access and approved import rows. Imported dishes are saved inactive; later activation must fit backend menu capacity.' },
  { label: 'AI extraction', gate: 'Feature setting + usage limits',
    note: 'Extraction has its own enable switch and quota checks. The plan comparison cannot verify provider availability or promise a package-specific quota.' },
  { label: 'Other proposed plan features', gate: 'Package enforcement not verified',
    note: 'A catalog label, draft flag, or visible UI is not proof of server enforcement. This preview does not establish package rules for loyalty, analytics or other modules.' },
] as const;
