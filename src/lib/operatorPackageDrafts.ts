import { isPackageChecklist, type PackageFeature } from './packageChecklist';

export const analyticsDraftOptions = [
  ['none', 'None (Menu)'],
  ['limited', 'Limited (Service · Overview only)'],
  ['full', 'Full (Growth · all Analytics tabs)'],
] as const;
export type AnalyticsDraftLevel = typeof analyticsDraftOptions[number][0];

export function parseAnalyticsDraftLevel(value: unknown): AnalyticsDraftLevel | null | undefined {
  if (value === '' || value === null) return null;
  return analyticsDraftOptions.find(([key]) => key === value)?.[0];
}

export function analyticsDraftLabel(row: Pick<PackageVersion, 'analytics_level' | 'package_checklist' | 'legacy_analytics_flag'>): string {
  if (row.analytics_level) return analyticsDraftOptions.find(([key]) => key === row.analytics_level)![1];
  if (row.package_checklist?.includes('analytics')) return 'Level unspecified (legacy Analytics selected)';
  if (row.package_checklist) return 'Level unspecified (legacy Analytics unchecked)';
  if (typeof row.legacy_analytics_flag === 'boolean') return row.legacy_analytics_flag
    ? 'Level unspecified (legacy Analytics flag on)' : 'Level unspecified (legacy Analytics flag off)';
  return 'Level unspecified (no prior checklist)';
}

export type PackageVersion = {
  id: string; code: string; version: number; name: string; monthly_price_paisa: number;
  setup_price_paisa: number; standard_model_price_paisa: number; dish_limit: number;
  ar_limit: number; published_at: string | null; package_checklist?: PackageFeature[] | null; dish_photo_limit?: 1 | 3 | null; analytics_level?: AnalyticsDraftLevel | null; legacy_analytics_flag?: boolean | null;
};
type DraftHistory = PackageVersion & { reason: string; created_at: string };
export type DraftCatalog = { latest: PackageVersion[]; history: DraftHistory[] };
export type PackageDraftInput = {
  code: string; name: string; monthly: string; setup: string; model: string; dishes: string; ar: string; reason: string; photoLimit?: string; analyticsLevel?: string;
};
export const emptyPackageDraft: PackageDraftInput = {
  code: '', name: '', monthly: '', setup: '0', model: '3000', dishes: '', ar: '0', reason: '',
};

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const code = /^[a-z][a-z0-9_]{1,39}$/;
const noControls = (value: string) => !/[\x00-\x1f\x7f-\x9f]/.test(value);
const currency = (value: string) => {
  const input = value.trim();
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(input)) return null;
  const [whole, decimals = ''] = input.split('.');
  const paisa = Number(whole) * 100 + Number(decimals.padEnd(2, '0'));
  return paisa <= 1_000_000_000 ? paisa : null;
};
const count = (value: string) => /^\d{1,6}$/.test(value.trim()) && Number(value) <= 100_000 ? Number(value) : null;

export function draftFields(input: PackageDraftInput) {
  const p_code = input.code.trim().toLowerCase();
  const p_name = input.name.trim();
  const p_reason = input.reason.trim();
  const p_monthly = currency(input.monthly);
  const p_setup = currency(input.setup);
  const p_model = currency(input.model);
  const p_dishes = count(input.dishes);
  const p_ar = count(input.ar);
  const photoLimit = input.photoLimit ?? '';
  if (photoLimit !== '' && photoLimit !== '1' && photoLimit !== '3') return { error: 'Choose 1 or 3 photos per dish, or leave the limit unset.' } as const;
  if (!code.test(p_code)) return { error: 'Use a package code of 2–40 lowercase letters, numbers or underscores, starting with a letter.' } as const;
  if (Array.from(p_name).length < 2 || Array.from(p_name).length > 80 || !noControls(p_name)) return { error: 'Enter a package name of 2–80 characters.' } as const;
  if ([p_monthly, p_setup, p_model].some(value => value === null)) return { error: 'Enter non-negative PKR amounts up to 10,000,000, with at most two decimals.' } as const;
  if (p_dishes === null || p_ar === null || p_ar > p_dishes) return { error: 'Enter whole-number limits up to 100,000. The AR limit cannot exceed the dish limit.' } as const;
  if (Array.from(p_reason).length < 5 || Array.from(p_reason).length > 500 || !noControls(p_reason)) return { error: 'Enter an audit reason of 5–500 characters.' } as const;
  return { args: { p_code, p_name, p_monthly: p_monthly!, p_setup: p_setup!, p_model: p_model!, p_dishes, p_ar, p_reason, ...(input.photoLimit !== undefined ? { p_photo_limit: photoLimit === '' ? null : Number(photoLimit) } : {}) } } as const;
}

export function fromPackageVersion(row: PackageVersion): PackageDraftInput {
  return { code: row.code, name: row.name, monthly: (row.monthly_price_paisa / 100).toFixed(2),
    setup: (row.setup_price_paisa / 100).toFixed(2), model: (row.standard_model_price_paisa / 100).toFixed(2),
    dishes: String(row.dish_limit), ar: String(row.ar_limit), reason: '', ...(row.analytics_level == null ? {} : { analyticsLevel: row.analytics_level }), ...(row.dish_photo_limit == null ? {} : { photoLimit: String(row.dish_photo_limit) }) };
}
const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= min;
export function validDraftReceipt(value: unknown): value is Record<string, unknown> & Pick<PackageVersion, 'id' | 'code' | 'version'> {
  return isObject(value) && typeof value.id === 'string' && uuid.test(value.id) && typeof value.code === 'string' && code.test(value.code) && integer(value.version, 1);
}
function validVersion(value: unknown): value is Record<string, unknown> & PackageVersion {
  return isObject(value) && validDraftReceipt(value) && typeof value.name === 'string'
    && (value.published_at === null || (typeof value.published_at === 'string' && Number.isFinite(Date.parse(value.published_at))))
    && (value.legacy_analytics_flag == null || typeof value.legacy_analytics_flag === 'boolean')
    && (value.analytics_level == null || typeof parseAnalyticsDraftLevel(value.analytics_level) === 'string')
    && (value.dish_photo_limit == null || value.dish_photo_limit === 1 || value.dish_photo_limit === 3)
    && (value.package_checklist == null || isPackageChecklist(value.package_checklist))
    && [value.monthly_price_paisa, value.setup_price_paisa, value.standard_model_price_paisa, value.dish_limit, value.ar_limit].every(n => integer(n, 0));
}
function validHistory(value: unknown): value is DraftHistory {
  return isObject(value) && validVersion(value) && value.published_at === null && typeof value.reason === 'string' && typeof value.created_at === 'string' && Number.isFinite(Date.parse(value.created_at));
}
export function parseDraftCatalog(value: unknown): DraftCatalog {
  if (!isObject(value) || !Array.isArray(value.latest) || !value.latest.every(validVersion) ||
    !Array.isArray(value.history) || !value.history.every(validHistory)) throw new Error('Package draft data was incomplete.');
  return { latest: value.latest, history: value.history };
}
