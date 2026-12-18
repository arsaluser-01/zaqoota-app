import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { adminOverviewFilter } from '../../lib/adminNavigation';

const portal = readFileSync(new URL('./AdminPortal.tsx', import.meta.url), 'utf8');

describe('admin directory history and empty results', () => {
  it('does not push the current URL again, but still records real navigation', () => {
    const historyBlock = portal.match(/    if \(url !== window\.location\.pathname \+ window\.location\.search\) \{[\s\S]*?\n    \}/)?.[0];
    expect(historyBlock).toBeDefined();
    const pushState = vi.fn();
    const browser = { location: { pathname: '/admin', search: '?view=restaurants' }, history: { state: {}, pushState } };
    const recordNavigation = new Function('window', 'url', historyBlock!);
    recordNavigation(browser, '/admin?view=restaurants');
    expect(pushState).not.toHaveBeenCalled();
    recordNavigation(browser, '/admin?view=restaurants&sort=renewal');
    expect(pushState).toHaveBeenCalledWith({ zaqootaAdmin: true }, '', '/admin?view=restaurants&sort=renewal');
  });

  it('refreshes a legacy history entry even when all route controls stay identical', () => {
    const restore = portal.match(/const restore = \(\) => \{([\s\S]*?)\n    \};/)?.[1];
    expect(restore).toBeDefined();
    const setRetry = vi.fn();
    const setLoading = vi.fn();
    const same = { restaurant: null, offset: 0, search: '', view: 'restaurants', publication: 'all', status: 'all', sort: 'newest' };
    const restoreFromBrowser = new Function('window', 'readAdminLocation', 'controls',
      'setView', 'setPublication', 'setStatus', 'setSort', 'setDetail', 'setError',
      'setLoading', 'setSelected', 'setSearch', 'setOffset', 'setRetry', restore!);
    restoreFromBrowser({ location: { search: '?view=restaurants' } }, () => same, () => same,
      vi.fn(), vi.fn(), vi.fn(), vi.fn(), vi.fn(), vi.fn(), setLoading, vi.fn(), vi.fn(), vi.fn(), setRetry);
    expect(setLoading).toHaveBeenCalledWith(true);
    expect(setRetry).toHaveBeenCalledOnce();
    expect(setRetry.mock.calls[0][0](0)).toBe(1);
  });

  it('uses the full directory reset from the empty state', () => {
    const empty = portal.slice(portal.indexOf('No restaurants found'));
    expect(empty.slice(0, 900)).toContain("changeControls(adminOverviewFilter('all'))");
    expect(adminOverviewFilter('all')).toMatchObject({ search: '', publication: 'all', status: 'all', sort: 'newest' });
  });
});
