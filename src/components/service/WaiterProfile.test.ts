import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source=readFileSync(new URL('./StaffService.tsx',import.meta.url),'utf8');
describe('waiter profile placement and live floor alerts',()=>{
 it('keeps private ratings and display name inside the waiter profile',()=>{
  expect(source.match(/<MyWaiterRatings\b/g)).toHaveLength(1);
  expect(source).toMatch(/view === 'profile' && restaurant.role === 'waiter'[\s\S]*?<StaffIdentity[\s\S]*?<MyWaiterRatings/);
  expect(source).toContain("restaurant.role === 'manager' && <StaffIdentity");
 });
 it('keeps alerts and shift controls available and limits alert preferences to Settings',()=>{
  expect(source.match(/\{alertPreferences\}/g)).toHaveLength(1);
  expect(source).toMatch(/view === 'settings' \?[^\n]*\{alertPreferences\}/);
  expect(source).toContain("label: 'Settings'");
  expect(source).toContain('restaurant.owner && <Settings');
  expect(source).toContain("label: 'Alerts'");
  expect(source).toMatch(/view === 'shift' && restaurant.role === 'waiter'[\s\S]*?<ShiftSummary/);
 });
});
