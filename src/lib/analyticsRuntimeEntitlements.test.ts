import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {parseAnalyticsAccess,allowsAnalytics} from './ownerAnalyticsAccess';
import {analyticsOverviewCsv,overviewMetricKeys,overviewReportView,parseAnalyticsOverview} from './ownerAnalyticsV2';
import {parsePublishedAnalyticsVersions,parseAnalyticsAssignmentPreview,analyticsLevelLabel} from './operatorAnalyticsEntitlements';
function sample(){
 const base=Object.fromEntries(overviewMetricKeys.map(k=>[k,0]));
 const daily=Array.from({length:14},(_,i)=>({day:new Date(Date.UTC(2026,11,9+i)).toISOString().slice(0,10),...base}));
 Object.assign(daily[13],{batches:1,served:1,order_value_pkr:1000,attested_minor:105000});
 return {restaurant_id:'tenant',days:7,start_date:'2026-12-16',end_date:'2026-12-22',previous_start:'2026-12-09',time_zone:'Asia/Karachi',generated_at:'2026-12-22T07:00:00Z',today_included:true,daily,breakdowns:{hours:[{label:'12:00',value:1}],items:[{label:'Biryani',value:2}],tables:[{label:'1',value:1}]}};
}
describe('explicit analytics owner scope',()=>{
 it('validates exact access tenant and discriminates all four states',()=>{
  expect(parseAnalyticsAccess({restaurant_id:'tenant',level:'legacy'},'tenant')).toBe('legacy');
  expect(allowsAnalytics('legacy','full')).toBe(true);expect(allowsAnalytics('full','full')).toBe(true);
  expect(allowsAnalytics('limited','overview')).toBe(true);expect(allowsAnalytics('limited','full')).toBe(false);
  expect(allowsAnalytics('none','overview')).toBe(false);expect(allowsAnalytics('none','full')).toBe(false);
  expect(()=>parseAnalyticsAccess({restaurant_id:'other',level:'full'},'tenant')).toThrow();
  for(const level of [null,undefined,'overview',['full'],false])expect(()=>parseAnalyticsAccess({restaurant_id:'tenant',level},'tenant')).toThrow();
 });
 it('parses only allowlisted Overview with actual totals and scoped export',()=>{
  const report=parseAnalyticsOverview(sample(),'tenant',7,'2026-12-22');const view=overviewReportView(report);
  expect(view.metrics.map(m=>m.value)).toEqual([1000,1,1,1050]);expect(view.charts.map(c=>c.style)).toEqual(['line','donut','heat',undefined]);
  expect(view.charts[2].points).toHaveLength(24);expect(analyticsOverviewCsv(report)).toContain('Biryani');
  expect(analyticsOverviewCsv(report)).not.toContain('Feedback');
 });
 it('rejects full nested and top-level fields, bad dates, wrong tenant and inconsistent counts',()=>{
  const a=sample();const parse=(x:unknown)=>parseAnalyticsOverview(x,'tenant',7,'2026-12-22');
  expect(()=>parse({...a,rating_dimensions:[]})).toThrow();
  expect(()=>parse({...a,breakdowns:{...a.breakdowns,ratings:[]}})).toThrow();
  expect(()=>parse({...a,daily:a.daily.map(x=>({...x,loyalty:1}))})).toThrow();
  expect(()=>parse({...a,restaurant_id:'other'})).toThrow();
  expect(()=>parse({...a,end_date:'2026-12-21'})).toThrow();
  expect(()=>parse({...a,daily:a.daily.slice(1)})).toThrow();
  expect(()=>parse({...a,daily:a.daily.map(x=>({...x,served:5}))})).toThrow();
 });
});
describe('explicit Admin preview',()=>{
 const preview={restaurant_id:'tenant',plan_id:'published',level:'limited',current_plan_id:null,current_revision:null,current_assigned_level:'legacy',current_effective_level:'legacy',paid_period_blocks_change:false,pending_renewal:false};
 it('distinguishes effective publications from legacy and rejects malformed catalog',()=>{
  expect(parsePublishedAnalyticsVersions([{id:'p',level:'limited'}])).toEqual([{id:'p',level:'limited'}]);
  expect(analyticsLevelLabel('limited')).toBe('Overview only');
  expect(()=>parsePublishedAnalyticsVersions([{id:'p',level:null}])).toThrow();
  expect(()=>parsePublishedAnalyticsVersions([{id:'p',level:'full'},{id:'p',level:'none'}])).toThrow();
 });
 it('requires exact target, level, tenant and consistent preview revision',()=>{
  expect(parseAnalyticsAssignmentPreview(preview,'tenant','published','limited')).toMatchObject(preview);
  expect(()=>parseAnalyticsAssignmentPreview(preview,'tenant','wrong','limited')).toThrow();
  expect(()=>parseAnalyticsAssignmentPreview(preview,'foreign','published','limited')).toThrow();
  expect(()=>parseAnalyticsAssignmentPreview(preview,'tenant','published','full')).toThrow();
  expect(()=>parseAnalyticsAssignmentPreview({...preview,current_revision:1},'tenant','published','limited')).toThrow();
  expect(()=>parseAnalyticsAssignmentPreview({...preview,current_effective_level:null},'tenant','published','limited')).toThrow();
 });
});

describe('runtime SQL boundaries',()=>{
 const source=readFileSync(new URL('../../supabase/migrations/20261223170000_analytics_runtime_entitlements.sql',import.meta.url),'utf8');
 const baseline=readFileSync(new URL('../../supabase/migrations/20261112172019_admin_subscriptions.sql',import.meta.url),'utf8');
 it('holds the same existing billing transaction lock before replay and null-row preconditions',()=>{
  const begin=baseline.slice(baseline.indexOf('create function zaqoota_billing.begin_action'),baseline.indexOf('create function zaqoota_billing.replay'));
  expect(begin).toContain('pg_advisory_xact_lock(619271,1)');
  const assign=source.slice(source.indexOf('create function public.operator_assign_analytics_package'),source.indexOf('-- Private runtime lookup'));
  expect(assign.indexOf('perform zaqoota_billing.begin_action(p_reason)')).toBeLessThan(assign.indexOf('select * into r from zaqoota_billing.analytics_assignment_receipts'));
  expect(assign.indexOf('perform zaqoota_billing.begin_action(p_reason)')).toBeLessThan(assign.indexOf('select * into s from zaqoota_billing.restaurant_subscriptions'));
  expect(assign.indexOf('s.revision is distinct from p_expected_revision')).toBeLessThan(assign.indexOf('result:=zaqoota_billing.assign_package_core'));
 });
 it('only adds a restrictive read policy to analytics telemetry, not operational tables',()=>{
  expect(source).toContain('on public.menu_events as restrictive for select to authenticated');
  expect(source).toContain("if level='legacy' then return true;end if;");
  expect(source).not.toMatch(/create policy .* on zaqoota_(orders|feedback|loyalty|visit_billing)\./i);
 });
});
