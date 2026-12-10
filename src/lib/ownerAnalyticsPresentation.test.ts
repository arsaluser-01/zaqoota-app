import { expect, it } from 'vitest';
import { activityPeak, orderShares, sortGuestService, sortNamesAndValues } from './ownerAnalyticsPresentation';
import type { AnalyticsDay } from './ownerAnalytics';
import type { ServiceKindMetric } from './ownerOperationsAnalytics';

it('does not assign a peak to zero and retains equally active days',()=>{
 const daily=[0,3,3,1].map((menu_open,i):AnalyticsDay=>({date:`2026-12-0${i+1}`,menu_open,item_view:0,ar_start:0,ar_failed:0}));
 expect(activityPeak(daily,'menu_open')).toEqual({count:3,dates:['2026-12-02','2026-12-03']});
 expect(activityPeak(daily,'item_view')).toBeNull();
});
it('uses batches, not dish quantities or sales, as the distribution denominator',()=>{
 const values={batches:10,submitted:2,confirmed:1,served:6,cancelled:1};
 expect(orderShares(values).map(x=>x.fraction)).toEqual([.2,.1,.6,.1]);
 expect(orderShares({batches:0,submitted:0,confirmed:0,served:0,cancelled:0}).every(x=>x.fraction===null)).toBe(true);
});
it('sorts only returned dish rows, without mutating the source ranking',()=>{
 const rows=[{name:'Zinger',views:30},{name:'Tea',views:10}];
 expect(sortNamesAndValues(rows,'name',x=>x.views).map(x=>x.name)).toEqual(['Tea','Zinger']);
 expect(rows[0].name).toBe('Zinger');
});
it('puts unavailable service response samples after measured zero and uses known volume independently',()=>{
 const make=(kind:ServiceKindMetric['kind'],requests:number,average_acceptance_minutes:number|null):ServiceKindMetric=>({kind,requests,average_acceptance_minutes,accepted:0,awaiting_acceptance:0,completed:0,response_sample_count:average_acceptance_minutes===null?0:1});
 const rows=[make('water',8,null),make('bill',2,0),make('waiter',5,3.5)];
 expect(sortGuestService(rows,'response').map(x=>x.kind)).toEqual(['waiter','bill','water']);
 expect(sortGuestService(rows,'volume').map(x=>x.kind)).toEqual(['water','waiter','bill']);
});
