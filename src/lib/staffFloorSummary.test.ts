import { expect, it } from 'vitest';
import { summarizeStaffFloor } from './staffFloorSummary';

it('counts live floor work only for the authorized table list', () => {
  expect(summarizeStaffFloor({
    tables: ['1', '2'],
    sessions: [{ table_key: '1', status: 'open' }, { table_key: '3', status: 'open' }],
    requests: [{ table_key: '1', status: 'waiting' }, { table_key: '2', status: 'completed' }, { table_key: '3', status: 'waiting' }],
    assignedTables: ['1'],
  })).toEqual({ activeSessions: 1, qrReady: 1, openRequests: 1, unassigned: 1 });
});

it('keeps assignment metrics unknown until the team roster is available', () => {
  expect(summarizeStaffFloor({ tables: ['1'], sessions: [], requests: [] }).unassigned).toBeUndefined();
});
