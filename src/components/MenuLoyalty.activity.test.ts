import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const component = readFileSync(new URL('./MenuLoyalty.tsx', import.meta.url), 'utf8');

describe('loyalty activity response ownership', () => {
  it('resets the activity revision and paging only after a confirmed card read', () => {
    const load = component.slice(component.indexOf('  async function load('), component.indexOf('  async function loadMoreActivity('));
    expect(load).toMatch(/await readCard\([\s\S]*?throw new Error\([\s\S]*?activityRevision\.current \+= 1;[\s\S]*?setActivity\(null\);[\s\S]*?setActivityPage\(0\);[\s\S]*?setActivityBusy\(false\);/);
  });

  it('allows only the current activity revision to apply initial and older-page results', () => {
    const initial = component.slice(component.indexOf('  useEffect(() => {'), component.indexOf('  async function load('));
    expect(initial).toContain('mounted && activityRevision.current === revision');
    expect(initial).toMatch(/await readCustomerLoyaltyHistory\([\s\S]*?if \(isCurrent\(\)\) setActivity\(history\)/);
    const more = component.slice(component.indexOf('  async function loadMoreActivity('), component.indexOf('  async function run('));
    expect(more).toContain('revision === activityRevision.current');
    expect(more).toMatch(/await readCustomerLoyaltyHistory\([\s\S]*?if \(!isCurrent\(\)\) return;[\s\S]*?setActivity\([\s\S]*?setActivityPage\(nextPage\)/);
    expect(more).toContain('catch { if (isCurrent()) setActivityError(true); }');
    expect(more).toContain('finally { if (isCurrent()) setActivityBusy(false); }');
  });
});
