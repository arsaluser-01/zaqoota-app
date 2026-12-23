import {describe,expect,it} from 'vitest';
import {parseEngagementAnalytics} from './ownerAnalyticsV2';
function fixture(){
 const daily=Array.from({length:14},(_,i)=>({day:new Date(Date.UTC(2026,11,10+i)).toISOString().slice(0,10),promotions:i===13?1:null,models:i===13?2:null}));
 return {restaurant_id:'tenant-a',days:7,end_date:'2026-12-23',coverage_start:'2026-12-22T23:00:00Z',time_zone:'Asia/Karachi',daily,promotions:[{label:'Special',value:1}],models:[{label:'Biryani',value:2}]};
}
describe('engagement report',()=>{
 it('preserves pre-coverage null and accepts recorded values',()=>{const x=parseEngagementAnalytics(fixture(),'tenant-a',7,'2026-12-23');expect(x.daily[12].promotions).toBeNull();expect(x.daily[13].models).toBe(2);});
 it('rejects false historical zero, tenant mismatch and fractional exposure',()=>{const x=fixture();expect(()=>parseEngagementAnalytics(x,'tenant-b',7,'2026-12-23')).toThrow();x.daily[0].promotions=0;expect(()=>parseEngagementAnalytics(x,'tenant-a',7,'2026-12-23')).toThrow();const y=fixture();y.daily[13].models=.4;expect(()=>parseEngagementAnalytics(y,'tenant-a',7,'2026-12-23')).toThrow();});
});
