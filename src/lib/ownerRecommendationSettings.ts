import { ruleLimit, type RecommendationSettings, type Target } from './recommendations';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function target(value: unknown): value is Target {
  return record(value) && (value.kind === 'dish' || value.kind === 'category') &&
    typeof value.id === 'string' && Boolean(value.id.trim());
}
export function isSavedRecommendationSettings(value: unknown): value is RecommendationSettings {
  return record(value) && typeof value.enabled === 'boolean' &&
    Array.isArray(value.rules) && value.rules.length <= ruleLimit && value.rules.every(rule =>
      record(rule) && (rule.from === null || target(rule.from)) && target(rule.to) &&
      (rule.excluded === undefined || typeof rule.excluded === 'boolean') &&
      typeof rule.priority === 'number' && Number.isInteger(rule.priority) && rule.priority >= 1 && rule.priority <= 100);
}
