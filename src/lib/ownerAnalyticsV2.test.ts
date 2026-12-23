import {describe,expect,it} from 'vitest';
import {analyticsCsv,breakdownKeys,csvField,localToday,metricKeys,parseAnalyticsV2,reportGroups,reportView} from './ownerAnalyticsV2';

function sample(){
 const zero=Object.fromEntries(metricKeys.map(k=>[k,0]));
 const daily=Array.from({length:14},(_,i)=>({day:new Date(Date.UTC(2026,11,9+i)).toISOString().slice(0,10),...zero}));
 Object.assign(daily[13],{batches:1,served:1,bills:1,bill_minor:100000,payments:1,attested_minor:100000,confirm_samples:1,confirm_minutes:2,serve_samples:1,serve_minutes:10,feedback:1,rating_sum:4,visits:1,closed_visits:1,visit_samples:1,visit_minutes:60});
 return {restaurant_id:'tenant-1',days:7,start_date:'2026-12-16',end_date:'2026-12-22',previous_start:'2026-12-09',time_zone:'Asia/Karachi',generated_at:'2026-12-22T07:00:00Z',today_included:true,daily,breakdowns:Object.fromEntries(breakdownKeys.map(k=>[k,[]])),team:{confirmers:1,servers:1,responders:0},promotions:{active:1,total:1},visit_explorer:[],recent_activity:[],rating_dimensions:[]};
}
describe('owner analytics v2',()=>{
 it('uses Karachi midnight rather than UTC',()=>expect(localToday(new Date('2026-12-21T19:00:00Z'))).toBe('2026-12-22'));
 it('validates the exact tenant and period',()=>{const x=sample();expect(parseAnalyticsV2(x,'tenant-1',7,'2026-12-22').daily).toHaveLength(14);expect(()=>parseAnalyticsV2(x,'other',7,'2026-12-22')).toThrow();expect(()=>parseAnalyticsV2(x,'tenant-1',7,'2026-12-21')).toThrow();});
 it('rejects missing and inconsistent records',()=>{const x=sample();expect(()=>parseAnalyticsV2({...x,daily:x.daily.slice(1)},'tenant-1',7,'2026-12-22')).toThrow();Object.assign(x.daily[0],{served:1});expect(()=>parseAnalyticsV2(x,'tenant-1',7,'2026-12-22')).toThrow();});
 it('maps all 17 reports with distinct ids and scoped export',()=>{const r=parseAnalyticsV2(sample(),'tenant-1',7,'2026-12-22');const ids=reportGroups.flatMap(g=>g.reports.map(v=>v.id));expect(new Set(ids).size).toBe(17);for(const id of ids){expect(reportView(r,id).metrics.length).toBeGreaterThan(1);expect(analyticsCsv(r,id)).toContain('Asia/Karachi');}});
 it('preserves actual minor-unit values and sample-based times',()=>{const r=parseAnalyticsV2(sample(),'tenant-1',7,'2026-12-22');expect(reportView(r,'bills').metrics[1].value).toBe(1000);expect(reportView(r,'kitchen').metrics[0].value).toBe(2);expect(reportView(r,'kitchen').metrics[1].value).toBe(10);expect(reportView(r,'feedback').metrics[1].value).toBe(4);expect(reportView(r,'requests').metrics[3].value).toBeNull();});
 it('does not fabricate promo performance',()=>{const r=parseAnalyticsV2(sample(),'tenant-1',7,'2026-12-22');expect(reportView(r,'promotions').charts).toEqual([]);expect(reportView(r,'promotions').note).toContain('not recorded');});
 it('neutralises formula injection and quotes fields',()=>{expect(csvField('  =1+1')).toBe('"\'  =1+1"');expect(csvField('x"y')).toBe('"x""y"');});
});
