import {expect,it,vi} from 'vitest';
import {parseOrderValueReport,readOrderValueReport} from './adminOrderValue';
const restaurant='50000000-0000-4000-8000-000000000002';
const result={
  restaurant_id:restaurant,days:7,start_exclusive:'2026-11-30T19:00:00Z',end_inclusive:'2026-12-07T19:00:00Z',
  counts:{submitted:1,confirmed:0,served:1,cancelled:2},
  amounts:[{currency:'PKR',submitted:'12.51',confirmed:'0.00',served:'9999999999999999.99'}],
};
it('retains exact decimal amounts without guessing settlement, and strips unrelated keys',()=>{
  const report=parseOrderValueReport({...result,guest:'ignored'},restaurant,7);
  expect(report).toEqual({counts:result.counts,amounts:result.amounts,start:result.start_exclusive,end:result.end_inclusive});
});
it('rejects stale restaurant, stale period, and invalid date windows',()=>{
  expect(()=>parseOrderValueReport(result,'different',7)).toThrow();
  expect(()=>parseOrderValueReport(result,restaurant,30)).toThrow();
  expect(()=>parseOrderValueReport({...result,end_inclusive:'bad'},restaurant,7)).toThrow();
});
it('rejects duplicate currencies, unmatched counts, and ambiguous money data',()=>{
  const row=result.amounts[0];
  for(const amounts of [[row,row],[{...row,confirmed:'1.00'}],[{...row,served:3}],[{...row,submitted:'1.0'}]]){
    expect(()=>parseOrderValueReport({...result,amounts},restaurant,7)).toThrow();
  }
});
it('uses a scoped read without requiring order or payment identifiers',async()=>{
  const rpc=vi.fn().mockResolvedValue({data:result});
  await expect(readOrderValueReport({rpc},restaurant,7)).resolves.toMatchObject({counts:result.counts,amounts:result.amounts});
  expect(rpc).toHaveBeenCalledWith('get_operator_order_value',{p_restaurant:restaurant,p_days:7});
});
