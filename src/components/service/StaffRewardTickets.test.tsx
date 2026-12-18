import { describe, expect, it, vi } from 'vitest';
import { rewardTicketsForTable } from './StaffRewardTickets';
vi.mock('../../lib/supabase', () => ({ supabase: null }));
const first = {id:'ticket-a',table_label:'1',dish_name:'Tea',status:'queued',created_at:'2026-12-19T00:00:00Z',can_cancel:true,can_serve:true} as const;
const second = {...first,id:'ticket-b',table_label:'2'};
describe('reward tickets on the live board', () => {
  it('filters the visible queue without mixing tables or completed requests', () => {
    const done = {...first,id:'served',status:'served'} as const;
    const cancelled = {...first,id:'cancelled',status:'cancelled'} as const;
    expect(rewardTicketsForTable([first,second,done,cancelled])).toEqual([first,second]);
    expect(rewardTicketsForTable([first,second,done,cancelled], '1')).toEqual([first]);
  });
});
