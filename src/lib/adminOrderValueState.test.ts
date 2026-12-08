import { describe, expect, it } from 'vitest';
import { initialOrderValue, updateOrderValue, visibleOrderValue } from './adminOrderValueState';
const sample={ counts:{submitted:0,confirmed:0,served:1,cancelled:0}, amounts:[], start:'period-start', end:'period-end' };

describe('order-value period and recovery',()=>{
  const start=()=>updateOrderValue(initialOrderValue,{type:'load',days:7});
  const ready=()=>updateOrderValue(start(),{type:'success',id:1,report:sample});
  it('keeps a verified report for the same window after a failed refresh',()=>{
    const pending=updateOrderValue(ready(),{type:'load',days:7});
    const failed=updateOrderValue(pending,{type:'failure',id:2});
    expect(visibleOrderValue(pending)).toBe(sample);
    expect(visibleOrderValue(failed)).toBe(sample);
    expect(failed.phase).toBe('error');
  });
  it('never substitutes another window while loading or after an error',()=>{
    const pending=updateOrderValue(ready(),{type:'load',days:30});
    expect(visibleOrderValue(pending)).toBeNull();
    expect(visibleOrderValue(updateOrderValue(pending,{type:'failure',id:2}))).toBeNull();
  });
  it('discards an older response and ignores repeated requests for the currently loading period',()=>{
    const pending=updateOrderValue(start(),{type:'load',days:30});
    expect(updateOrderValue(pending,{type:'success',id:1,report:sample})).toBe(pending);
    expect(updateOrderValue(pending,{type:'load',days:30})).toBe(pending);
  });
  it('drops previously verified data when operator access must be checked again',()=>{
    const pending=updateOrderValue(ready(),{type:'load',days:7});
    const denied=updateOrderValue(pending,{type:'denied',id:2});
    expect(visibleOrderValue(denied)).toBeNull();
    expect(denied.snapshot).toBeNull();
  });
});
