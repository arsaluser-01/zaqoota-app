export type OwnerDashboardTab =
  'overview' | 'service-monitor' | 'analytics' | 'menu' | 'branding' | 'offers' | 'promotions' | 'qr' |
  'ordering' | 'import' | 'recommendations' | 'feedback' | 'loyalty';

type OwnerDashboardAccess = {
  canManageOrdering: boolean;
  canImportMenu: boolean;
  canManageRecommendations: boolean;
};

export function resolveOwnerDashboardTab(
  tab: OwnerDashboardTab,
  access: OwnerDashboardAccess,
): OwnerDashboardTab {
  if (((tab === 'ordering' || tab === 'service-monitor' || tab === 'offers') && !access.canManageOrdering) ||
      (tab === 'import' && !access.canImportMenu) ||
      (tab === 'recommendations' && !access.canManageRecommendations)) return 'overview';
  return tab;
}
