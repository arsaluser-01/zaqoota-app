export const packageFeatureOptions = [
  ['ordering', 'QR ordering and Kitchen Board'],
  ['table_service', 'Guest table service requests'],
  ['service_monitor', 'Owner Service Monitor'],
  ['analytics', 'Analytics'],
  ['offers', 'Offers (deals and meal bundles)'],
  ['promotions', 'Promotions (guest menu banners)'],
  ['feedback', 'Feedback'],
  ['loyalty', 'Loyalty and rewards'],
  ['whatsapp_ordering', 'WhatsApp ordering'],
  ['menu_import', 'Menu import'],
  ['recommendations', 'Recommendations'],
] as const;
export type PackageFeature = typeof packageFeatureOptions[number][0];

export function isPackageChecklist(value: unknown): value is PackageFeature[] {
  return Array.isArray(value) && new Set(value).size === value.length &&
    value.every(key => packageFeatureOptions.some(([known]) => known === key));
}
export function checklistMatches(saved: unknown, selected: readonly PackageFeature[]): boolean {
  return isPackageChecklist(saved) && saved.length === selected.length &&
    selected.every(key => saved.includes(key));
}
