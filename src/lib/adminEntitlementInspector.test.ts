import { describe, expect, it } from 'vitest';
import { capacityComparison, entitlementBasis, entitlementGateInventory, usageFromBillingRows } from './adminEntitlementInspector';

const active = { is_available:true, is_archived:false, ar_enabled:true, active_model_id:'linked-model' };
const plan = { dish_limit:1, ar_limit:0 };
describe('read-only entitlement inspection', () => {
  it('labels grace using the backend state and only accepts a valid agreement grace end', () => {
    expect(entitlementBasis({ status:'grace',dish_limit:20,ar_limit:0 },{ grace_until:'2026-12-08T00:00:00Z' }))
      .toEqual({state:'grace',graceUntil:'2026-12-08T00:00:00Z',suspension:null,dishLimit:20,arLimit:0});
    expect(entitlementBasis({status:'grace'},{ grace_until:'bad' }).graceUntil).toBe(null);
  });
  it.each(['pending','demo','upcoming','unassigned'])('never casts %s as active or applies stale grace dates', status => {
    expect(entitlementBasis({ status },{ grace_until:'2026-12-08T00:00:00Z' }))
      .toMatchObject({ state:status, graceUntil:null, dishLimit:null, arLimit:null });
  });
  it('does not infer rights, limits or suspension scope from malformed data', () => {
    expect(entitlementBasis({status:'unknown', dish_limit:1 }, { suspension_scope:'full' })).toEqual({
      state:null, graceUntil:null, suspension:null, dishLimit:null, arLimit:null,
    });
    expect(entitlementBasis({status:'suspended'},{ suspension_scope:'ar_only' }).suspension).toBe('ar_only');
    expect(entitlementBasis({status:'suspended'},{ suspension_scope:'unexpected' }).suspension).toBeNull();
  });
  it('compares active dishes and linked model count without asserting AR approval', () => {
    const rows = [active,{...active,is_archived:true},{...active,is_available:false},{...active,ar_enabled:false}];
    expect(capacityComparison(rows,plan)).toEqual({dishes:2,linkedArUpperBound:1,excessDishes:1,arEvidence:'review'});
    expect(capacityComparison(rows,{dish_limit:2,ar_limit:1})).toEqual({dishes:2,linkedArUpperBound:1,excessDishes:0,arEvidence:'within'});
  });
  it('does not coerce missing model evidence into zero linked models', () => {
    expect(usageFromBillingRows([{...active,active_model_id:null}])).toEqual({ dishes:1, linkedArUpperBound:0 });
    expect(capacityComparison([{...active,active_model_id:undefined}],plan)).toEqual({
      dishes:1, linkedArUpperBound:null, excessDishes:0,arEvidence:'unavailable',
    });
  });
  it('does not coerce malformed usage into zero or invalid caps into unlimited', () => {
    expect(capacityComparison(null,plan)).toBeNull();
    expect(capacityComparison([{...active,is_available:'true'}],plan)).toBeNull();
    expect(capacityComparison([], {dish_limit:Infinity, ar_limit:0})).toBeNull();
  });
  it('distinguishes enforced menu and table prerequisites from ordering policy and other plan features', () => {
    expect(entitlementGateInventory.find(row=>row.label==='QR table ordering')?.gate).toContain('menu entitlement');
    expect(entitlementGateInventory.find(row=>row.label==='Takeaway and delivery handoff')?.gate).toBe('Restaurant configuration');
    expect(entitlementGateInventory.find(row=>row.label==='Other proposed plan features')?.gate).toBe('Package enforcement not verified');
  });
});
