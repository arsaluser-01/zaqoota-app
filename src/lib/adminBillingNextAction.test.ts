import { describe, expect, it } from 'vitest';
import { nextBillingAction } from './adminBillingNextAction';
const now = Date.parse('2026-12-19T19:10:00Z'); // 20 December in Pakistan
const snapshot = (paid_until = '2027-01-03T19:00:00Z') => ({
  subscription: {paid_until}, effective:{status:'active'}, charges:[], payments:[],
});
describe('Admin billing next action', () => {
  it('uses Pakistan calendar boundaries and 14/7/3-day bands', () => {
    expect(nextBillingAction(snapshot('2027-01-02T19:00:00Z'), now).title).toBe('Prepare the next renewal');
    expect(nextBillingAction(snapshot('2026-12-26T19:00:00Z'), now).title).toBe('Follow up on renewal');
    expect(nextBillingAction(snapshot('2026-12-22T19:00:00Z'), now).title).toBe('Renewal due soon');
    expect(nextBillingAction(snapshot(), now).title).toBe('No renewal follow-up due');
  });
  it('prioritizes an authoritative unverified amount or visible recorded receipt over renewal', () => {
    expect(nextBillingAction(snapshot(), now, 200).tab).toBe(2);
    expect(nextBillingAction({...snapshot(), payments:[{status:'recorded'}]}, now).tab).toBe(2);
  });
  it('prioritizes old and open charges without proposing another invoice', () => {
    const charge = {kind:'subscription', status:'posted'};
    expect(nextBillingAction({...snapshot(), charges:[{...charge, period_end:'2026-12-19T19:00:00Z'}]}, now).title).toBe('Review a past-term charge');
    expect(nextBillingAction({...snapshot(), charges:[{...charge, period_end:'2027-01-20T19:00:00Z'}]}, now).title).toBe('Continue the existing renewal');
  });
  it('keeps demo, suspension, legacy and bounded history distinct', () => {
    expect(nextBillingAction({...snapshot(), effective:{status:'demo'}}, now).title).toBe('Demo access');
    expect(nextBillingAction({...snapshot(), effective:{status:'suspended'}}, now).title).toBe('Review suspension');
    expect(nextBillingAction({effective:{status:'unassigned',menu:true},charges:[],payments:[]}, now).detail).toContain('legacy');
    expect(nextBillingAction({...snapshot(),charges:Array.from({length:100},()=>({kind:'setup'}))}, now).title).toBe('Check the full billing position');
  });
});
