import { describe, expect, it } from 'vitest';
import { resolveOwnerDashboardTab, type OwnerDashboardTab } from './ownerDashboardTab';

const owner = { canManageOrdering: true, canImportMenu: true, canManageRecommendations: true };
const limited = { canManageOrdering: false, canImportMenu: false, canManageRecommendations: false };

describe('restaurant-specific owner dashboard navigation', () => {
  it.each(['ordering','import','recommendations','offers'] as const)('returns to Overview if the next restaurant does not offer %s', tab => {
    expect(resolveOwnerDashboardTab(tab, owner)).toBe(tab);
    expect(resolveOwnerDashboardTab(tab, limited)).toBe('overview');
  });
  it('does not affect view permissions for other navigation', () => {
    const regular: OwnerDashboardTab[] = ['overview','analytics','menu','branding','promotions','qr','feedback','loyalty'];
    expect(regular.map(tab => resolveOwnerDashboardTab(tab,limited))).toEqual(regular);
  });
  it('uses each existing control gate separately', () => {
    const access={...owner,canManageRecommendations:false};
    expect(resolveOwnerDashboardTab('recommendations', access)).toBe('overview');
    expect(resolveOwnerDashboardTab('import', access)).toBe('import');
    expect(resolveOwnerDashboardTab('ordering', access)).toBe('ordering');
  });
});
