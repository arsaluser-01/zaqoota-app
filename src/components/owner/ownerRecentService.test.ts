import { describe, expect, it } from 'vitest';
import { summarizeOwnerService, summarizeRecentService } from './ownerServiceMonitorData';

const at = Date.parse('2026-12-17T01:00:00Z');
const visits = [{ id:'recently-closed', table_key:'1', status:'closed' },{ id:'current', table_key:'2', status:'open' }];
const served = { id:'s', session_id:'recently-closed', table_key:'1', batch_no:4, status:'served', served_at:'2026-12-17T00:50:00Z', lines:[{ name:'Tea', quantity:2 }] };
const cancelled = { id:'c', session_id:'current', table_key:'2', batch_no:2, status:'cancelled', cancelled_at:'2026-12-17T00:55:00Z' };

describe('recent owner service activity', () => {
  it('keeps served and cancelled orders from closed and open visits, newest first, without affecting live counts', () => {
    const recent = summarizeRecentService(visits,[served,cancelled,served],at);
    expect(recent.closedVisits).toBe(1);
    expect(recent.events.map(event => [event.batch,event.status])).toEqual([[2,'cancelled'],[4,'served']]);
    expect(recent.events[1].items).toEqual([{ name:'Tea', quantity:2 }]);
    expect(summarizeOwnerService(visits,[served,cancelled],[])).toMatchObject({ openTables:1, incoming:0, toServe:0 });
  });
  it('excludes other sessions, mismatched tables, pending orders and completions outside the window', () => {
    expect(summarizeRecentService(visits,[
      {...served,session_id:'outside'}, {...served,table_key:'9'}, {...served,status:'submitted'},
      {...served,served_at:'2026-12-16T01:00:00Z'}, {...served,served_at:'2026-12-17T01:00:01Z'},
      {...served,served_at:null},
    ],at).events).toEqual([]);
  });
});
