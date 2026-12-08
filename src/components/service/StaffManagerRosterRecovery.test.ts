import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const file = readFileSync(new URL('./StaffService.tsx', import.meta.url), 'utf8');
const panel = file.slice(file.indexOf('function ManagerOperations('), file.indexOf('type OwnerSettings'));

describe('manager roster recovery contract', () => {
  it('offers the same focusable roster read while a previously loaded roster is stale', () => {
    expect(panel).toContain('}>Refresh roster</button>');
    expect(panel).toContain('aria-disabled={busy || loadingRoster}');
    expect(panel).toContain('Showing the last confirmed roster. Refresh it before changing assignments.');
    expect(panel).toContain("rosterNeedsReview ? 'Last confirmed responsibility' : 'Current responsibility'");
  });

  it('pauses assignment actions until the roster has been read again', () => {
    expect(panel).toContain('const assignmentsDisabled = busy || loadingRoster || rosterNeedsReview');
    expect(panel).toContain('disabled={assignmentsDisabled} onClick={() => void reassign(null)}');
    expect(panel).toContain('disabled={assignmentsDisabled || !table || !waiter}');
    expect(panel).toContain('disabled={assignmentsDisabled} onClick={() => void assignLightest()}');
    expect(panel).toMatch(/setData\(snapshot\);\s+setRosterNeedsReview\(false\);\s+setWaiter\(''\);/);
  });
});
