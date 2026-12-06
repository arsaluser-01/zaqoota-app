export type OwnerDashboardTab =
  'overview' | 'analytics' | 'menu' | 'branding' | 'promotions' | 'qr' |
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
  if ((tab === 'ordering' && !access.canManageOrdering) ||
      (tab === 'import' && !access.canImportMenu) ||
      (tab === 'recommendations' && !access.canManageRecommendations)) return 'overview';
  return tab;
}
