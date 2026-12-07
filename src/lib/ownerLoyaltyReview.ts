import type { Program } from './loyalty';

export function prepareLoyaltyDraft(source: Program, minimum: string): Program | null {
  const name = source.name.trim(), reward = source.reward.trim(), terms = source.terms.trim();
  const amount = minimum.trim();
  if (amount && !/^\d{1,7}(\.\d{1,2})?$/.test(amount)) return null;
  const [whole = '', fraction = ''] = amount.split('.');
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if ([...name].length < 1 || [...name].length > 80 || [...reward].length < 1 || [...reward].length > 200 ||
      [...terms].length > 1000 || !Number.isInteger(source.target) || source.target < 1 || source.target > 50 ||
      minor > 100000000) return null;
  return { enabled: source.enabled, name, target: source.target, reward, minimum_minor: minor, terms };
}

export function loyaltyDraftChanges(saved: Program, draft: Program) {
  return (['enabled', 'name', 'target', 'reward', 'minimum_minor', 'terms'] as const).filter(field => saved[field] !== draft[field]);
}
