import { expect, it } from 'vitest';
import { pakistanDate, pakistanDateTime, pakistanDay } from './pakistanTime';

it('uses the Pakistan calendar day and clock whatever the device time zone is', () => {
  const justAfterMidnight = '2026-12-31T19:05:00Z';
  expect(pakistanDay(justAfterMidnight)).toBe('2027-01-01');
  expect(pakistanDay('2026-12-31T18:59:00Z')).toBe('2026-12-31');
  expect(pakistanDate(justAfterMidnight, { year: 'numeric', month: 'short', day: 'numeric' })).toMatch(/1.*Jan.*2027/);
  expect(pakistanDateTime(justAfterMidnight)).toMatch(/2027.*12:05/);
});
