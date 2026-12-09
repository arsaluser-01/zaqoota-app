import { supabase } from './supabase';

export type LoyaltyAction = 'award' | 'redeem';
export type Program = { enabled: boolean; name: string; target: number; reward: string; minimum_minor: number; terms: string };
export type Card = Program & {
  restaurant_name: string; currency: string; member: { balance: number; last_redemption_at: string | null } | null;
};
export type Code = { code: string; expires_at: string };
export type Operation = {
  status: 'disabled' | 'invalid_code' | 'valid' | 'invalid_purchase' | 'insufficient' | 'duplicate_purchase' | 'visit_award_required' | 'confirmed';
  action?: LoyaltyAction; balance?: number; minimum_minor?: number; target?: number; reward?: string; transaction_id?: string;
};
export type Entry = {
  id: string; balance?: number; joined_at?: string; actor_id?: string; member_id?: string;
  kind?: 'award' | 'redeem' | 'adjust'; delta?: number; balance_after?: number;
  purchase_reference?: string; purchase_minor?: number; reward?: string; adjustment_reason?: string; created_at?: string;
};
export type CustomerLoyaltyEntry = {
  id: string; kind: 'award' | 'redeem' | 'adjust'; delta: number; balance_after: number;
  reward: string | null; created_at: string;
};
export type CustomerLoyaltyHistory = { entries: CustomerLoyaltyEntry[]; has_more: boolean };
export type Report = { program: Program; totals: { members: number; issued: number; redeemed: number }; entries: Entry[] };

export const isLoyaltyCredential = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export function toMinorUnits(value: string): number | null {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ''] = value.trim().split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Loyalty is unavailable.');
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error('The loyalty request could not be completed.');
  return data as T;
}

export const readCard = (code: string, credential: string | null, join = false) =>
  rpc<Card | null>('loyalty_card', { p_code: code, p_credential: credential, p_join: join });
export const readCustomerLoyaltyHistory = (code: string, credential: string, page = 0) =>
  rpc<CustomerLoyaltyHistory | null>('loyalty_customer_history', { p_code: code, p_credential: credential, p_page: page });
export const presentCard = (code: string, credential: string, action: LoyaltyAction) =>
  rpc<Code | null>('loyalty_present', { p_code: code, p_credential: credential, p_action: action });
export const findLoyaltyRestaurant = (code: string) => rpc<string | null>('loyalty_operator_restaurant', { p_code: code });
export const operate = (restaurant: string, code: string, action: LoyaltyAction | 'check', reference = '', amount: number | null = null) =>
  rpc<Operation>('loyalty_operate', { p_restaurant: restaurant, p_code: code, p_action: action, p_purchase_reference: reference, p_purchase_minor: amount });
export const readReport = (restaurant: string, page: number, members: boolean) =>
  rpc<Report>('loyalty_owner_report', { p_restaurant: restaurant, p_page: page, p_members: members });
export const saveProgram = (restaurant: string, program: Program) => rpc<void>('loyalty_save_program', {
  p_restaurant: restaurant, p_enabled: program.enabled, p_name: program.name, p_target: program.target,
  p_reward: program.reward, p_minimum_minor: program.minimum_minor, p_terms: program.terms,
});
export const adjust = (restaurant: string, member: string, request: string, delta: number, reason: string) =>
  rpc<number>('loyalty_adjust', { p_restaurant: restaurant, p_member: member, p_request: request, p_delta: delta, p_reason: reason });

export const loyaltyPanel = 'min-w-0 space-y-3 rounded-2xl border border-[#E6E2D8] bg-white p-4 dark:border-[#2F3B32] dark:bg-[#1A201B]';
export const loyaltyField = 'block min-h-11 w-full min-w-0 rounded-xl border border-[#E6E2D8] bg-transparent px-3 py-2 text-base dark:border-[#2F3B32]';
export const loyaltyButton = 'min-h-11 rounded-xl border border-[#E6E2D8] px-3 py-2 text-sm font-semibold disabled:opacity-50 dark:border-[#2F3B32]';
