export const metricKeys = [
  'menu_opens','dish_views','ar_starts','ar_failures','batches','served','cancelled','submitted','confirmed','confirm_samples','confirm_minutes','serve_samples','serve_minutes','units','offer_units','offer_savings_pkr','offer_savings_samples','visits','closed_visits','visit_samples','visit_minutes','bills','bill_minor','discount_minor','tax_minor','payments','attested_minor','bill_requests','unresolved_mismatches','requests','completed_requests','pending_requests','escalated_requests','request_samples','request_minutes','feedback','low_ratings','rating_sum','reviewed','awards','redemptions','points_awarded','points_redeemed','reward_tickets','completed_rewards','activity_count',
] as const;
export type MetricKey=typeof metricKeys[number];
export type Days=7|30|90;
export type Daily=Record<MetricKey,number>&{day:string};
export type Point={label:string;value:number};
export const breakdownKeys=['items','categories','viewed','ar_dishes','offers','options','hours','tables','requests','events','ratings','reward_dishes'] as const;
export type BreakdownKey=typeof breakdownKeys[number];
export type Visit={visit_id:string;table_key:string;status:'open'|'closed';opened_at:string;closed_at:string|null;batches:number;bill_minor:number|null};
export type ActivityEvent={action:string;created_at:string};
export type Report={restaurant_id:string;days:Days;start_date:string;end_date:string;previous_start:string;time_zone:'Asia/Karachi';generated_at:string;today_included:boolean;daily:Daily[];breakdowns:Record<BreakdownKey,Point[]>;team:{confirmers:number;servers:number;responders:number};promotions:{active:number;total:number};visit_explorer:Visit[];recent_activity:ActivityEvent[];rating_dimensions:{label:string;samples:number;value:number|null}[]};

function object(x:unknown):Record<string,unknown>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid analytics report');return x as Record<string,unknown>}
function str(x:unknown,max=240):string{if(typeof x!=='string'||!x.trim()||x.length>max)throw Error('Invalid report label');return x}
function number(x:unknown,integer=false):number{if(typeof x!=='number'||!Number.isFinite(x)||x<0||x>Number.MAX_SAFE_INTEGER||(integer&&!Number.isSafeInteger(x)))throw Error('Invalid report value');return x}
function date(x:unknown):string{const s=str(x,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw Error('Invalid report date');return s}
function timestamp(x:unknown):string{const s=str(x,64);if(!Number.isFinite(Date.parse(s)))throw Error('Invalid report timestamp');return s}
function plusDays(s:string,n:number){return new Date(Date.parse(s+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)}
function rows(x:unknown,max:number):unknown[]{if(!Array.isArray(x)||x.length>max)throw Error('Invalid report rows');return x}
const fractionalKeys=new Set<MetricKey>(['confirm_minutes','serve_minutes','visit_minutes','request_minutes','offer_savings_pkr']);
export function parseAnalyticsV2(raw:unknown,restaurantId:string,days:Days,end:string):Report{
  const x=object(raw);
  if(x.restaurant_id!==restaurantId||x.days!==days||x.time_zone!=='Asia/Karachi'||typeof x.today_included!=='boolean')throw Error('Mismatched report');
  const start=date(x.start_date),last=date(x.end_date),previous=date(x.previous_start);
  if(last!==end||start!==plusDays(last,1-days)||previous!==plusDays(start,-days))throw Error('Mismatched dates');
  const daily=rows(x.daily,2*days).map((entry,i)=>{
    const row=object(entry),day=date(row.day);if(day!==plusDays(previous,i))throw Error('Invalid daily bucket');
    const counts=Object.fromEntries(metricKeys.map(k=>[k,number(row[k],!fractionalKeys.has(k))])) as Record<MetricKey,number>;
    if(counts.batches!==counts.served+counts.cancelled+counts.submitted+counts.confirmed||counts.closed_visits>counts.visits||counts.offer_units>counts.units||counts.confirm_samples>counts.batches||counts.serve_samples>counts.batches||counts.visit_samples>counts.visits||counts.request_samples>counts.requests||counts.completed_requests+counts.pending_requests>counts.requests||counts.low_ratings>counts.feedback||counts.reviewed>counts.feedback||counts.rating_sum>counts.feedback*5||counts.rating_sum<counts.feedback||counts.completed_rewards>counts.reward_tickets)throw Error('Inconsistent analytics counts');
    return {day,...counts};
  });
  if(daily.length!==days*2)throw Error('Incomplete analytics dates');
  const rawBreakdowns=object(x.breakdowns);
  const breakdowns=Object.fromEntries(breakdownKeys.map(k=>[k,rows(rawBreakdowns[k],30).map(r=>{const e=object(r);return {label:str(e.label,400),value:number(e.value,true)}})])) as Record<BreakdownKey,Point[]>;
  const t=object(x.team),p=object(x.promotions);
  const promotions={active:number(p.active,true),total:number(p.total,true)};if(promotions.active>promotions.total)throw Error('Invalid promotion inventory');
  const visits=rows(x.visit_explorer,100).map(r=>{const v=object(r);if(v.status!=='open'&&v.status!=='closed')throw Error('Invalid visit');const opened=timestamp(v.opened_at),closed=v.closed_at===null?null:timestamp(v.closed_at);if((v.status==='closed')!==!!closed||(closed&&Date.parse(closed)<Date.parse(opened)))throw Error('Invalid visit timestamps');return {visit_id:str(v.visit_id,64),table_key:str(v.table_key,64),status:v.status,opened_at:opened,closed_at:closed,batches:number(v.batches,true),bill_minor:v.bill_minor===null?null:number(v.bill_minor,true)} as Visit});
  const recent=rows(x.recent_activity,100).map(r=>{const e=object(r);return {action:str(e.action),created_at:timestamp(e.created_at)}});
  const dimensions=rows(x.rating_dimensions,5).map(r=>{const v=object(r),samples=number(v.samples,true),value=v.value===null?null:number(v.value);if((samples===0)!==(value===null)||(value!==null&&(value<1||value>5)))throw Error('Invalid rating dimension');return {label:str(v.label),samples,value}});
  return {restaurant_id:restaurantId,days,start_date:start,end_date:last,previous_start:previous,time_zone:'Asia/Karachi',generated_at:timestamp(x.generated_at),today_included:x.today_included,daily,breakdowns,team:{confirmers:number(t.confirmers,true),servers:number(t.servers,true),responders:number(t.responders,true)},promotions,visit_explorer:visits,recent_activity:recent,rating_dimensions:dimensions};
}
export function localToday(now=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}
export function currentRows(report:Report){return report.daily.slice(report.days)}
export function previousRows(report:Report){return report.daily.slice(0,report.days)}
export function total(rows:Daily[],key:MetricKey){return rows.reduce((a,b)=>a+b[key],0)}
export function average(rows:Daily[],numerator:MetricKey,denominator:MetricKey){const n=total(rows,denominator);return n>0?total(rows,numerator)/n:null}
export async function fetchAnalyticsV2(restaurantId:string,days:Days,end:string,signal:AbortSignal){
  const {supabase}=await import('./supabase');
  if(!supabase)throw Error('Analytics is unavailable');
  const {data,error}=await supabase.rpc('get_owner_analytics_v2',{p_restaurant:restaurantId,p_days:days,p_end:end}).abortSignal(signal);
  if(error)throw Error(error.code==='42501'?'You do not have access to analytics for this restaurant.':'Analytics data could not be loaded.');
  return parseAnalyticsV2(data,restaurantId,days,end);
}
export const reportGroups=[
  {label:'Overview',reports:[{id:'overview',label:'Performance overview'}]},
  {label:'Orders & Billing',reports:[{id:'bills',label:'Order value & bills'},{id:'visits',label:'Order & visit explorer'},{id:'cancellations',label:'Cancellations & exceptions'},{id:'offers',label:'Offers & savings'}]},
  {label:'Menu',reports:[{id:'dishes',label:'Dish & category performance'},{id:'variants',label:'Variants & modifiers'},{id:'engagement',label:'Menu engagement'},{id:'3d',label:'3D experience'}]},
  {label:'Operations',reports:[{id:'kitchen',label:'Kitchen speed'},{id:'tables',label:'Tables & visits'},{id:'requests',label:'Guest requests'},{id:'team',label:'Team operations'}]},
  {label:'Customers',reports:[{id:'feedback',label:'Feedback'},{id:'loyalty',label:'Loyalty'},{id:'promotions',label:'Promotion performance'}]},
  {label:'Audit',reports:[{id:'audit',label:'Activity & audit'}]},
] as const;
export type ReportId=typeof reportGroups[number]['reports'][number]['id'];
export type Measure={label:string;value:number|null;previous:number|null;unit:'count'|'PKR'|'minutes'|'rating'|'percent'};
export type Chart={title:string;points:Point[];unit:Measure['unit'];};
export type View={metrics:Measure[];charts:Chart[];note:string;detail?:'visits'|'activity'};
export function reportView(report:Report,id:ReportId):View{
  const now=currentRows(report),before=previousRows(report);
  const m=(label:string,key:MetricKey,unit:Measure['unit']='count',scale=1):Measure=>({label,value:total(now,key)/scale,previous:total(before,key)/scale,unit});
  const avg=(label:string,a:MetricKey,b:MetricKey,unit:Measure['unit']='minutes',scale=1):Measure=>({label,value:average(now,a,b)===null?null:average(now,a,b)!*scale,previous:average(before,a,b)===null?null:average(before,a,b)!*scale,unit});
  const val=(label:string,value:number):Measure=>({label,value,previous:null,unit:'count'});
  const trend=(title:string,k:MetricKey,unit:Measure['unit']='count',scale=1):Chart=>({title,unit,points:now.map(r=>({label:r.day,value:r[k]/scale}))});
  const rank=(title:string,key:BreakdownKey):Chart=>({title,unit:'count',points:report.breakdowns[key]});
  const mix=(title:string,keys:{label:string;key:MetricKey}[]):Chart=>({title,unit:'count',points:keys.map(k=>({label:k.label,value:total(now,k.key)}))});
  const common='Counts refer to records in Daavaro, not cash in the POS. ';
  const statuses=mix('Current batch status',[{label:'Awaiting confirmation',key:'submitted'},{label:'Confirmed',key:'confirmed'},{label:'Served',key:'served'},{label:'Cancelled',key:'cancelled'}]);
  switch(id){
    case 'overview':return {metrics:[m('Recorded bill value','bill_minor','PKR',100),m('Order batches','batches'),m('Menu opens','menu_opens'),m('Visits opened','visits')],charts:[trend('Recorded bill value by day','bill_minor','PKR',100),trend('Order batches by day','batches'),statuses,rank('Most ordered dishes','items')],note:common+'Bill values are recorded amounts; order statuses show the current state of batches created in the selected period.'};
    case 'bills':return {metrics:[m('Bills recorded','bills'),m('Recorded bill value','bill_minor','PKR',100),m('Staff-attested payments','payments'),m('Staff-attested value','attested_minor','PKR',100)],charts:[trend('Bill value by recording date','bill_minor','PKR',100),trend('Staff-attested value by confirmation date','attested_minor','PKR',100),trend('Recorded discounts','discount_minor','PKR',100),trend('Recorded tax','tax_minor','PKR',100),trend('Bill requests','bill_requests')],note:'Staff attestation is not independently verified payment, bank settlement, official receipts or POS revenue. The bill and payment cohorts use different dates.'};
    case 'visits':return {metrics:[m('Visits opened','visits'),m('Closed visits','closed_visits'),m('Order batches','batches'),m('Served batches','served')],charts:[trend('Visits opened','visits'),statuses],note:'Visit and batch cohorts use creation dates. Status and closing time reflect the latest recorded state. Latest 100 visits only.',detail:'visits'};
    case 'cancellations':return {metrics:[m('Cancelled batches','cancelled'),avg('Cancellation share','cancelled','batches','percent',100),m('Total batches','batches'),m('Unresolved bill mismatches','unresolved_mismatches')],charts:[trend('Cancelled batches by creation date','cancelled'),statuses],note:'Cancelled batches are not refunded payments; status is current for the creation-date cohort. Review operational activity for recorded events.'};
    case 'offers':return {metrics:[m('Offer units ordered','offer_units'),m('Served offer savings (recorded)','offer_savings_pkr','PKR'),m('Savings-bearing line records','offer_savings_samples'),m('All units ordered','units')],charts:[rank('Top offers by ordered units','offers'),trend('Recorded served offer savings','offer_savings_pkr','PKR')],note:'Savings use stored listed price minus charged line price for served PKR offer lines with a listed price. Missing historical prices are not estimated.'};
    case 'dishes':return {metrics:[m('Units ordered','units'),m('Dish views','dish_views'),m('Served batches','served'),m('Order batches','batches')],charts:[rank('Top items by ordered quantity','items'),rank('Current primary categories by ordered quantity','categories'),rank('Most viewed dishes','viewed')],note:'Order demand includes submitted, confirmed and served lines, excluding cancellations. Category attribution uses the current primary category, not historical category assignments.'};
    case 'variants':return {metrics:[m('Units ordered','units'),m('Order batches','batches'),m('Offer units','offer_units')],charts:[rank('Recorded size & modifier selections','options'),trend('Units ordered by day','units')],note:'Only stored size/modifier components are counted. Each component record counts once, not multiplied by line quantity. Older nonstandard bundle components are excluded.'};
    case 'engagement':return {metrics:[m('Menu opens','menu_opens'),m('Dish detail views','dish_views'),m('AR starts','ar_starts'),m('AR errors','ar_failures')],charts:[trend('Menu opens by day','menu_opens'),trend('Dish views by day','dish_views'),rank('Most-viewed dishes','viewed')],note:'Repeat opens and views count. Unique visitors, conversion and dwell time are not measured by the current events.'};
    case '3d':return {metrics:[m('Recorded AR starts','ar_starts'),m('Recorded AR failures','ar_failures'),m('Dish views','dish_views')],charts:[trend('AR starts','ar_starts'),trend('AR failures','ar_failures'),rank('Dishes with recorded AR starts','ar_dishes')],note:'Inline 3D interactions and total AR launch attempts are not recorded yet. Do not infer an AR failure percentage or sales uplift.'};
    case 'kitchen':return {metrics:[avg('Mean time to confirm','confirm_minutes','confirm_samples'),avg('Mean confirm-to-serve','serve_minutes','serve_samples'),m('Confirmation samples','confirm_samples'),m('Serving samples','serve_samples')],charts:[trend('Order batches by day','batches'),rank('Busy hours — batches created','hours'),statuses],note:'Times use valid recorded timestamps, not every order. Unconfirmed or unserved batches are excluded from the applicable average. No dedicated prep-start timestamp.'};
    case 'tables':return {metrics:[m('Visits opened','visits'),m('Closed visits','closed_visits'),avg('Mean visit duration','visit_minutes','visit_samples'),m('Duration samples','visit_samples')],charts:[rank('Top tables by visits opened','tables'),trend('Visits by day','visits')],note:'Visits are grouped by opening date. No occupancy percentage is inferred without an accurate availability denominator.',detail:'visits'};
    case 'requests':return {metrics:[m('Guest requests','requests'),m('Completed requests','completed_requests'),m('Pending requests','pending_requests'),avg('Mean time to accept','request_minutes','request_samples')],charts:[rank('Requests by type','requests'),trend('Requests by creation date','requests'),trend('Escalated requests','escalated_requests')],note:'The mean excludes unanswered requests; response samples and escalations reflect recorded events. Bill requests in the separate checkout system are not counted here.'};
    case 'team':return {metrics:[val('People confirming batches',report.team.confirmers),val('People serving batches',report.team.servers),val('People accepting requests',report.team.responders),m('Served batches','served')],charts:[trend('Confirmed-stage batches by day','confirmed'),trend('Served-stage batches by day','served'),trend('Completed requests','completed_requests')],note:'Distinct recorded actors are not payroll shifts or individual staff sales. Status graphs show current states of records created on each day.'};
    case 'feedback':return {metrics:[m('Private feedback responses','feedback'),avg('Mean overall rating','rating_sum','feedback','rating'),m('1–2 star responses','low_ratings'),m('Reviewed responses','reviewed')],charts:[rank('Overall rating distribution','ratings'),trend('Feedback responses','feedback'),trend('Low ratings','low_ratings'),{title:'Average by feedback dimension (sample count shown)',unit:'rating',points:report.rating_dimensions.flatMap(d=>d.value===null?[]:[{label:d.label+' (n='+d.samples+')',value:d.value}])}],note:'Private submitted responses are not representative of every guest. This report does not expose private comments, names or contact information.'};
    case 'loyalty':return {metrics:[m('Award events','awards'),m('Redemption events','redemptions'),m('Points awarded','points_awarded'),m('Reward dishes served','completed_rewards')],charts:[trend('Awards by day','awards'),trend('Redemptions by day','redemptions'),rank('Requested reward dishes','reward_dishes')],note:'Award and redemption ledger events are gross activity; cancellations or adjustments may reverse a redemption. Reward tickets shown by creation date.'};
    case 'promotions':return {metrics:[val('Active banners now',report.promotions.active),val('Configured banners now',report.promotions.total)],charts:[],note:'Banner impressions, clicks, and attributable orders are not recorded. This is a current configuration count, not historical promotion performance.'};
    case 'audit':return {metrics:[m('Recorded order activity events','activity_count'),m('Cancelled batches','cancelled'),m('Staff-attested payments','payments'),m('Escalated requests','escalated_requests')],charts:[rank('Order activity by action','events'),trend('Order activity by day','activity_count')],note:'Order activity audit only; not an immutable complete audit of every platform action. Latest 100 recorded order events.',detail:'activity'};
  }
}
// Quote every CSV field and neutralize spreadsheet formulas, including leading whitespace.
export function csvField(value:unknown):string{let s=String(value??'');if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
export function analyticsCsv(report:Report,id:ReportId){
  const view=reportView(report,id);const rows:unknown[][]=[['Report',id],['Restaurant',report.restaurant_id],['Period',report.start_date,report.end_date,'Asia/Karachi'],['Coverage',view.note],['Metric','Current','Previous','Unit'],...view.metrics.map(m=>[m.label,m.value,m.previous,m.unit])];
  for(const chart of view.charts){rows.push([],['Chart',chart.title],['Label','Value','Unit'],...chart.points.map(p=>[p.label,p.value,chart.unit]))}
  if(view.detail==='visits')rows.push([],['Visit ID','Table','Status','Opened','Closed','Batches','Bill minor units'],...report.visit_explorer.map(v=>[v.visit_id,v.table_key,v.status,v.opened_at,v.closed_at,v.batches,v.bill_minor]));
  if(view.detail==='activity')rows.push([],['Action','Recorded at'],...report.recent_activity.map(e=>[e.action,e.created_at]));
  return rows.map(row=>row.map(csvField).join(',')).join('\r\n');
}
