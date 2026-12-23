import {describe,expect,it} from 'vitest';
import {parseActivityHistory,activityHistoryCsv} from './ownerAnalyticsV2';
const now='2026-12-23T01:10:01Z';const event={activity_id:'42',action:'order_served',created_at:'2026-12-23T01:10:00Z',table_key:'1',order_no:7,order_reference:'batch'};
const sample={restaurant_id:'tenant-a',days:7,end_date:'2026-12-23',all_time:true,snapshot_at:now,total_all_time:29,scope_total:29,filtered_total:29,actions:[{label:'order_served',value:29}],events:[event],next_cursor:null};
describe('complete activity report',()=>{
 it('preserves all-time count even for a filtered page',()=>{const p=parseActivityHistory(sample,'tenant-a',7,'2026-12-23',true);expect(p.total_all_time).toBe(29);expect(p.events[0].order_no).toBe(7);expect(activityHistoryCsv(p)).toContain('All recorded time');});
 it('rejects scope mismatch and bogus count/actor shape',()=>{expect(()=>parseActivityHistory(sample,'other',7,'2026-12-23',true)).toThrow();expect(()=>parseActivityHistory({...sample,all_time:false},'tenant-a',7,'2026-12-23',true)).toThrow();expect(()=>parseActivityHistory({...sample,scope_total:28},'tenant-a',7,'2026-12-23',true)).toThrow();});
 it('requires cursor to match page tail and protects CSV cells',()=>{const events=Array.from({length:25},(_,i)=>({...event,activity_id:String(42-i),action:'=unsafe'}));const x={...sample,events,next_cursor:{time:event.created_at,id:'18'}};expect(parseActivityHistory(x,'tenant-a',7,'2026-12-23',true).next_cursor?.id).toBe('18');expect(()=>parseActivityHistory({...x,next_cursor:{time:event.created_at,id:'41'}},'tenant-a',7,'2026-12-23',true)).toThrow();expect(activityHistoryCsv(parseActivityHistory(x,'tenant-a',7,'2026-12-23',true))).toContain("'=unsafe");});
});
