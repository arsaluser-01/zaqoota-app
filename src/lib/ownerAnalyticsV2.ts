export const metricKeys = [
  'menu_opens','dish_views','ar_starts','ar_failures','batches','served','cancelled','submitted','confirmed','confirm_samples','confirm_minutes','serve_samples','serve_minutes','units','offer_units','offer_savings_pkr','offer_savings_samples','visits','closed_visits','visit_samples','visit_minutes','bills','bill_minor','discount_minor','tax_minor','payments','attested_minor','bill_requests','unresolved_mismatches','requests','completed_requests','pending_requests','escalated_requests','request_samples','request_minutes','feedback','low_ratings','rating_sum','reviewed','awards','redemptions','points_awarded','points_redeemed','reward_tickets','completed_rewards','activity_count','order_value_pkr','cancelled_value_pkr','offer_value_pkr','offer_orders','daily_median_confirm','daily_median_serve',
] as const;
export type MetricKey=typeof metricKeys[number];
export type Days=7|30|90;
export type Daily=Record<MetricKey,number>&{day:string};
export type Point={label:string;value:number};
export const breakdownKeys=['items','categories','viewed','ar_dishes','offers','options','hours','tables','requests','events','ratings','reward_dishes','category_values','cancellation_reasons','sizes','modifiers','request_medians','dish_serve_medians','bill_mix'] as const;
export type BreakdownKey=typeof breakdownKeys[number];
export type Visit={visit_id:string;table_key:string;status:'open'|'closed';opened_at:string;closed_at:string|null;batches:number;bill_minor:number|null};
export type ActivityEvent={action:string;created_at:string};
type Timing={median_confirm:number|null;median_serve:number|null;p90_serve:number|null};
export type Report={timing:Timing;prior_timing:Timing;restaurant_id:string;days:Days;start_date:string;end_date:string;previous_start:string;time_zone:'Asia/Karachi';generated_at:string;today_included:boolean;daily:Daily[];breakdowns:Record<BreakdownKey,Point[]>;team:{confirmers:number;servers:number;responders:number};promotions:{active:number;total:number};visit_explorer:Visit[];recent_activity:ActivityEvent[];rating_dimensions:{label:string;samples:number;value:number|null}[]};

function object(x:unknown):Record<string,unknown>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid analytics report');return x as Record<string,unknown>}
function str(x:unknown,max=240):string{if(typeof x!=='string'||!x.trim()||x.length>max)throw Error('Invalid report label');return x}
function number(x:unknown,integer=false):number{if(typeof x!=='number'||!Number.isFinite(x)||x<0||x>Number.MAX_SAFE_INTEGER||(integer&&!Number.isSafeInteger(x)))throw Error('Invalid report value');return x}
function date(x:unknown):string{const s=str(x,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw Error('Invalid report date');return s}
function timestamp(x:unknown):string{const s=str(x,64);if(!Number.isFinite(Date.parse(s)))throw Error('Invalid report timestamp');return s}
function plusDays(s:string,n:number){return new Date(Date.parse(s+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)}
function rows(x:unknown,max:number):unknown[]{if(!Array.isArray(x)||x.length>max)throw Error('Invalid report rows');return x}
const fractionalKeys=new Set<MetricKey>(['confirm_minutes','serve_minutes','visit_minutes','request_minutes','offer_savings_pkr','order_value_pkr','cancelled_value_pkr','offer_value_pkr','daily_median_confirm','daily_median_serve']);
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
  const breakdowns=Object.fromEntries(breakdownKeys.map(k=>[k,rows(rawBreakdowns[k],30).map(r=>{const e=object(r);return {label:str(e.label,400),value:number(e.value,!['category_values','request_medians','dish_serve_medians','bill_mix'].includes(k))}})])) as Record<BreakdownKey,Point[]>;
  const t=object(x.team),p=object(x.promotions);
  const promotions={active:number(p.active,true),total:number(p.total,true)};if(promotions.active>promotions.total)throw Error('Invalid promotion inventory');
  const visits=rows(x.visit_explorer,100).map(r=>{const v=object(r);if(v.status!=='open'&&v.status!=='closed')throw Error('Invalid visit');const opened=timestamp(v.opened_at),closed=v.closed_at===null?null:timestamp(v.closed_at);if((v.status==='closed')!==!!closed||(closed&&Date.parse(closed)<Date.parse(opened)))throw Error('Invalid visit timestamps');return {visit_id:str(v.visit_id,64),table_key:str(v.table_key,64),status:v.status,opened_at:opened,closed_at:closed,batches:number(v.batches,true),bill_minor:v.bill_minor===null?null:number(v.bill_minor,true)} as Visit});
  const recent=rows(x.recent_activity,100).map(r=>{const e=object(r);return {action:str(e.action),created_at:timestamp(e.created_at)}});
  const dimensions=rows(x.rating_dimensions,5).map(r=>{const v=object(r),samples=number(v.samples,true),value=v.value===null?null:number(v.value);if((samples===0)!==(value===null)||(value!==null&&(value<1||value>5)))throw Error('Invalid rating dimension');return {label:str(v.label),samples,value}});
  const timing=(v:unknown):Timing=>{const z=object(v);const nullable=(n:unknown)=>n===null?null:number(n);return {median_confirm:nullable(z.median_confirm),median_serve:nullable(z.median_serve),p90_serve:nullable(z.p90_serve)}};
  return {timing:timing(x.timing),prior_timing:timing(x.prior_timing),restaurant_id:restaurantId,days,start_date:start,end_date:last,previous_start:previous,time_zone:'Asia/Karachi',generated_at:timestamp(x.generated_at),today_included:x.today_included,daily,breakdowns,team:{confirmers:number(t.confirmers,true),servers:number(t.servers,true),responders:number(t.responders,true)},promotions,visit_explorer:visits,recent_activity:recent,rating_dimensions:dimensions};
}

export const overviewMetricKeys=['batches','served','cancelled','submitted','confirmed','order_value_pkr','attested_minor'] as const;
export type OverviewMetricKey=typeof overviewMetricKeys[number];
export type OverviewDaily=Record<OverviewMetricKey,number>&{day:string};
export type OverviewReport=Pick<Report,'restaurant_id'|'days'|'start_date'|'end_date'|'previous_start'|'time_zone'|'generated_at'|'today_included'>&{daily:OverviewDaily[];breakdowns:Pick<Report['breakdowns'],'hours'|'items'|'tables'>};
const exactKeys=(x:Record<string,unknown>,keys:readonly string[])=>Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function parseAnalyticsOverview(raw:unknown,restaurantId:string,days:Days,end:string):OverviewReport{
 const x=object(raw);
 if(!exactKeys(x,['restaurant_id','days','start_date','end_date','previous_start','time_zone','generated_at','today_included','daily','breakdowns'])||x.restaurant_id!==restaurantId||x.days!==days||x.time_zone!=='Asia/Karachi'||typeof x.today_included!=='boolean')throw Error('Mismatched Overview report');
 const start=date(x.start_date),last=date(x.end_date),previous=date(x.previous_start);
 if(last!==end||start!==plusDays(last,1-days)||previous!==plusDays(start,-days))throw Error('Mismatched dates');
 const daily=rows(x.daily,2*days).map((raw,i)=>{
  const r=object(raw),day=date(r.day);if(!exactKeys(r,['day',...overviewMetricKeys])||day!==plusDays(previous,i))throw Error('Invalid Overview bucket');
  const counts=Object.fromEntries(overviewMetricKeys.map(k=>[k,number(r[k],k!=='order_value_pkr')])) as Record<OverviewMetricKey,number>;
  if(counts.batches!==counts.served+counts.cancelled+counts.submitted+counts.confirmed)throw Error('Inconsistent Overview counts');
  return {day,...counts};
 });
 if(daily.length!==2*days)throw Error('Incomplete Overview dates');
 const rawBreakdowns=object(x.breakdowns);if(!exactKeys(rawBreakdowns,['hours','items','tables']))throw Error('Invalid Overview breakdown');
 const breakdowns=Object.fromEntries(['hours','items','tables'].map(k=>[k,rows(rawBreakdowns[k],30).map(p=>{const value=object(p);if(!exactKeys(value,['label','value']))throw Error('Invalid Overview group');return {label:str(value.label,400),value:number(value.value,true)}})])) as OverviewReport['breakdowns'];
 return {restaurant_id:restaurantId,days,start_date:start,end_date:last,previous_start:previous,time_zone:'Asia/Karachi',generated_at:timestamp(x.generated_at),today_included:x.today_included,daily,breakdowns};
}
export async function fetchAnalyticsOverview(restaurantId:string,days:Days,end:string,signal:AbortSignal){
 const {supabase}=await import('./supabase');if(!supabase)throw Error('Analytics unavailable');
 const {data,error}=await supabase.rpc('get_owner_analytics_overview',{p_restaurant:restaurantId,p_days:days,p_end:end}).abortSignal(signal);
 if(error)throw Error(error.code==='42501'?'You do not have access to Analytics Overview.':'Overview could not be loaded.');
 return parseAnalyticsOverview(data,restaurantId,days,end);
}
export function overviewReportView(report:OverviewReport):View{
 const now=report.daily.slice(report.days),before=report.daily.slice(0,report.days);
 const sum=(rows:OverviewDaily[],key:OverviewMetricKey)=>rows.reduce((acc,r)=>acc+r[key],0);
 const m=(label:string,key:OverviewMetricKey,unit:Measure['unit']='count',scale=1):Measure=>({label,value:sum(now,key)/scale,previous:sum(before,key)/scale,unit});
 return {metrics:[m('Recorded order value','order_value_pkr','PKR'),m('Order batches','batches'),m('Served batches','served'),m('Staff-attested bill value','attested_minor','PKR',100)],
 charts:[
 {title:'Order performance over time',unit:'PKR',style:'line',points:now.map(r=>({label:r.day,value:r.order_value_pkr})),prior:before.map(r=>({label:r.day,value:r.order_value_pkr}))},
 {title:'Current batch status',unit:'count',style:'donut',points:([{label:'Awaiting confirmation',key:'submitted'},{label:'Confirmed',key:'confirmed'},{label:'Served',key:'served'},{label:'Cancelled',key:'cancelled'}] as const).map(k=>({label:k.label,value:sum(now,k.key)}))},
 {title:'Demand by hour',unit:'count',style:'heat',points:Array.from({length:24},(_,i)=>{const label=String(i).padStart(2,'0')+':00';return {label,value:report.breakdowns.hours.find(p=>p.label===label)?.value??0}})},
 {title:'Most ordered dishes',unit:'count',points:report.breakdowns.items}],
 note:'Counts refer to records in Daavaro, not cash in the POS. Bill values are recorded amounts; order statuses show the current state of batches created in the selected period.'};
}
export function analyticsOverviewCsv(report:OverviewReport){
 const view=overviewReportView(report),all:unknown[][]=[['Report','overview'],['Restaurant',report.restaurant_id],['Period',report.start_date,report.end_date,'Asia/Karachi'],['Coverage',view.note],['Metric','Current','Previous','Unit'],...view.metrics.map(m=>[m.label,m.value,m.previous,m.unit])];
 for(const chart of view.charts)all.push([],['Chart',chart.title],['Label','Value','Unit'],...chart.points.map(p=>[p.label,p.value,chart.unit]));
 all.push([],['Table','Visits opened'],...report.breakdowns.tables.slice(0,5).map(x=>[x.label,x.value]));
 return all.map(row=>row.map(csvField).join(',')).join('\r\n');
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
  {label:'Menu Intelligence',reports:[{id:'dishes',label:'Dish & category performance'},{id:'variants',label:'Variants & modifiers'},{id:'engagement',label:'Menu engagement'},{id:'3d',label:'3D experience'}]},
  {label:'Kitchen & Tables',reports:[{id:'kitchen',label:'Kitchen speed'},{id:'tables',label:'Tables & visits'},{id:'requests',label:'Guest requests'},{id:'team',label:'Team operations'}]},
  {label:'Guest Growth',reports:[{id:'feedback',label:'Feedback'},{id:'loyalty',label:'Loyalty'},{id:'promotions',label:'Promotion performance'}]},
  {label:'Control',reports:[{id:'audit',label:'Activity & audit'}]},
] as const;
export type ReportId=typeof reportGroups[number]['reports'][number]['id'];
export type Measure={label:string;value:number|null;previous:number|null;unit:'count'|'PKR'|'minutes'|'rating'|'percent'};
export type Chart={title:string;points:Point[];unit:Measure['unit'];style?:'line'|'donut'|'heat';prior?:Point[]};
export type View={metrics:Measure[];charts:Chart[];note:string;detail?:'orders'|'activity'};
export function reportView(report:Report,id:ReportId):View{
  const now=currentRows(report),before=previousRows(report);
  const m=(label:string,key:MetricKey,unit:Measure['unit']='count',scale=1):Measure=>({label,value:total(now,key)/scale,previous:total(before,key)/scale,unit});
  const avg=(label:string,a:MetricKey,b:MetricKey,unit:Measure['unit']='minutes',scale=1):Measure=>({label,value:average(now,a,b)===null?null:average(now,a,b)!*scale,previous:average(before,a,b)===null?null:average(before,a,b)!*scale,unit});
  const val=(label:string,value:number):Measure=>({label,value,previous:null,unit:'count'});
  const trend=(title:string,k:MetricKey,unit:Measure['unit']='count',scale=1):Chart=>({title,unit,style:'line',points:now.map(r=>({label:r.day,value:r[k]/scale})),prior:before.map(r=>({label:r.day,value:r[k]/scale}))});
  const rank=(title:string,key:BreakdownKey,unit:Measure['unit']='count',style?:Chart['style']):Chart=>({title,unit,style,points:report.breakdowns[key]});
  const heat:Chart={title:'Demand by hour',unit:'count',style:'heat',points:Array.from({length:24},(_,i)=>{const label=String(i).padStart(2,'0')+':00';return {label,value:report.breakdowns.hours.find(p=>p.label===label)?.value??0}})};
  const mix=(title:string,keys:{label:string;key:MetricKey}[]):Chart=>({title,unit:'count',style:'donut',points:keys.map(k=>({label:k.label,value:total(now,k.key)}))});
  const common='Counts refer to records in Daavaro, not cash in the POS. ';
  const statuses=mix('Current batch status',[{label:'Awaiting confirmation',key:'submitted'},{label:'Confirmed',key:'confirmed'},{label:'Served',key:'served'},{label:'Cancelled',key:'cancelled'}]);
  switch(id){
    case 'overview':return overviewReportView(report);
    case 'bills':return {metrics:[m('Recorded order value','order_value_pkr','PKR'),m('Billed total','bill_minor','PKR',100),m('Staff-confirmed value','attested_minor','PKR',100),m('Recorded tax','tax_minor','PKR',100)],charts:[trend('Daily recorded order value','order_value_pkr','PKR'),rank('Billed value breakdown','bill_mix','PKR','donut')],note:'Staff attestation is not independently verified payment, bank settlement, official receipts or POS revenue. The bill and payment cohorts use different dates.'};
    case 'visits':return {metrics:[m('All orders','batches'),m('Served','served'),m('Cancelled','cancelled'),{label:'Open orders',value:total(now,'submitted')+total(now,'confirmed'),previous:total(before,'submitted')+total(before,'confirmed'),unit:'count'}],charts:[{...trend('Orders by day','batches'),style:'line',prior:before.map(r=>({label:r.day,value:r.batches}))},{...statuses,title:'Status mix',style:'donut'}],note:'Orders are recorded batches, grouped by creation date. Status is current; historical line values are not POS payments. Order numbers repeat across visits, so table and time distinguish each order.',detail:'orders'};
    case 'cancellations':return {metrics:[m('Cancelled batches','cancelled'),avg('Cancellation share','cancelled','batches','percent',100),m('Excluded order value','cancelled_value_pkr','PKR'),],charts:[trend('Cancelled batches by creation date','cancelled'),rank('Cancellation reasons','cancellation_reasons','count','donut')],note:'Cancelled batches are not refunded payments; status is current for the creation-date cohort. Review operational activity for recorded events.'};
    case 'offers':return {metrics:[m('Offer orders','offer_orders'),m('Served offer savings (recorded)','offer_savings_pkr','PKR'),m('Offer order value','offer_value_pkr','PKR'),avg('Share of orders','offer_orders','batches','percent',100)],charts:[trend('Offer uptake by day','offer_orders'),rank('Offer popularity by units','offers')],note:'Savings use stored listed price minus charged line price for served PKR offer lines with a listed price. Missing historical prices are not estimated.'};
    case 'dishes':return {metrics:[m('Units ordered','units'),m('Recorded order value','order_value_pkr','PKR'),m('Dish views','dish_views')],charts:[rank('Top items by ordered quantity','items'),rank('Ordered value by current primary category','category_values','PKR','donut')],note:'Order demand includes submitted, confirmed and served lines, excluding cancellations. Category attribution uses the current primary category, not historical category assignments.'};
    case 'variants':return {metrics:[m('Units ordered','units'),m('Order batches','batches')],charts:[rank('Preferred serving sizes','sizes','count','donut'),rank('Modifier choices','modifiers')],note:'Only stored size/modifier components are counted. Size selections use recorded line quantity; modifiers count each stored selection once. Older nonstandard bundle components are excluded.'};
    case 'engagement':return {metrics:[m('Menu opens','menu_opens'),m('Dish detail views','dish_views')],charts:[trend('Menu opens by day','menu_opens'),rank('Most-viewed dishes','viewed')],note:'Repeat opens and views count. Unique visitors, conversion and dwell time are not measured by the current events.'};
    case '3d':return {metrics:[m('AR starts','ar_starts'),m('AR failures','ar_failures')],charts:[trend('AR starts','ar_starts'),rank('Dishes with recorded AR starts','ar_dishes')],note:'Inline 3D views are shown separately from AR starts. Total AR launch attempts are not recorded, so do not infer an AR failure percentage or sales uplift.'};
    case 'kitchen':return {metrics:[{label:'Median confirmation',value:report.timing.median_confirm,previous:report.prior_timing.median_confirm,unit:'minutes'},{label:'Median confirm-to-serve',value:report.timing.median_serve,previous:report.prior_timing.median_serve,unit:'minutes'},{label:'90th percentile serve',value:report.timing.p90_serve,previous:report.prior_timing.p90_serve,unit:'minutes'},m('Serving samples','serve_samples')],charts:[{title:'Median confirmation → served (days with samples)',unit:'minutes',style:'line',points:now.filter(r=>r.serve_samples>0).map(r=>({label:r.day,value:r.daily_median_serve}))},rank('Median serve by dish (batch timing)','dish_serve_medians','minutes')],note:'Times use valid recorded timestamps, not every order. Unconfirmed or unserved batches are excluded from the applicable timing samples. No dedicated prep-start timestamp.'};
    case 'tables':return {metrics:[m('Visits opened','visits'),m('Closed visits','closed_visits'),avg('Mean visit duration','visit_minutes','visit_samples')],charts:[],note:'Table visits are grouped by opening date. No occupancy percentage is inferred without an accurate availability denominator.'};
    case 'requests':return {metrics:[m('Guest requests','requests'),m('Completed requests','completed_requests'),m('Pending requests','pending_requests'),avg('Mean time to accept','request_minutes','request_samples')],charts:[rank('Request type mix','requests','count','donut'),rank('Median response by type','request_medians','minutes')],note:'The mean excludes unanswered requests; response samples and escalations reflect recorded events. Bill requests in the separate checkout system are not counted here.'};
    case 'team':return {metrics:[val('People confirming batches',report.team.confirmers),val('People serving batches',report.team.servers),val('People accepting requests',report.team.responders),m('Served batches','served')],charts:[],note:'Team display names come from current restaurant profiles; unnamed actors are labelled without exposing identities. Recorded batch timing is not an individual staff performance judgement.'};
    case 'feedback':return {metrics:[m('Private feedback responses','feedback'),avg('Mean overall rating','rating_sum','feedback','rating'),m('1–2 star responses','low_ratings'),m('Reviewed responses','reviewed')],charts:[rank('Overall rating distribution','ratings'),{title:'Average by feedback dimension (sample count shown)',unit:'rating',points:report.rating_dimensions.flatMap(d=>d.value===null?[]:[{label:d.label+' (n='+d.samples+')',value:d.value}])}],note:'Private submitted responses are not representative of every guest. This report does not expose private comments, names or contact information.'};
    case 'loyalty':return {metrics:[m('Award events','awards'),m('Redemption events','redemptions'),m('Points awarded','points_awarded'),m('Reward dishes served','completed_rewards')],charts:[trend('Awards by day','awards'),mix('Loyalty event mix',[{label:'Awards',key:'awards'},{label:'Redemptions',key:'redemptions'}])],note:'Award and redemption ledger events are gross activity; cancellations or adjustments may reverse a redemption. Reward tickets shown by creation date.'};
    case 'promotions':return {metrics:[val('Active banners now',report.promotions.active),val('Configured banners now',report.promotions.total)],charts:[],note:'Configuration counts reflect current settings. Visibility tracking below is separate; clicks and attributed orders are not recorded.'};
    case 'audit':return {metrics:[m('Recorded activity events','activity_count'),m('Cancelled batches','cancelled'),m('Staff-attested payments','payments')],charts:[trend('Order activity by day','activity_count'),rank('Action breakdown','events','count','donut')],note:'The charts above cover the selected reporting period. The complete recorded order-event history below can be viewed across all time or the same period. This is not an audit of every platform action.',detail:'activity'};
  }
}
// Quote every CSV field and neutralize spreadsheet formulas, including leading whitespace.
export function csvField(value:unknown):string{let s=String(value??'');if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
export function analyticsCsv(report:Report,id:ReportId){
  if(id==='overview')return analyticsOverviewCsv(report);
  const view=reportView(report,id);const rows:unknown[][]=[['Report',id],['Restaurant',report.restaurant_id],['Period',report.start_date,report.end_date,'Asia/Karachi'],['Coverage',view.note],['Metric','Current','Previous','Unit'],...view.metrics.map(m=>[m.label,m.value,m.previous,m.unit])];
  for(const chart of view.charts){rows.push([],['Chart',chart.title],['Label','Value','Unit'],...chart.points.map(p=>[p.label,p.value,chart.unit]))}
  if(id==='tables')rows.push([],['Table','Visits opened'],...report.breakdowns.tables.map(v=>[v.label,v.value]));
  if(view.detail==='orders')rows.push([],['Order history','Export the visible filtered order page separately from the history panel.']);
  if(view.detail==='activity')rows.push([],['Activity history','Export the visible page from the complete history panel.']);
  return rows.map(row=>row.map(csvField).join(',')).join('\r\n');
}

export type OrderStatus='submitted'|'confirmed'|'served'|'cancelled';
export type OrderStatusFilter=OrderStatus|'';
export type OrderHistoryRow={order_id:string;order_no:number;table_key:string;status:OrderStatus;created_at:string;confirmed_at:string|null;served_at:string|null;cancelled_at:string|null;visit_id:string;quantity:number;values:{currency:string;value:number}[];lines:{item_name:string;quantity:number;unit_price:number;currency:string}[]};
export type OrderHistory={total:number;tables:string[];orders:OrderHistoryRow[];page:number};
const orderStatuses=['submitted','confirmed','served','cancelled'] as const;
export function parseOrderHistory(raw:unknown,restaurantId:string,days:Days,end:string,page:number):OrderHistory {
 const x=object(raw);
 if(x.restaurant_id!==restaurantId||x.days!==days||x.end_date!==end||x.page!==page)throw Error('Mismatched order history');
 const orders=rows(x.orders,25).map(r=>{const e=object(r);if(!orderStatuses.includes(e.status as OrderStatus))throw Error('Invalid order status');
 const optionalTime=(v:unknown)=>v===null?null:timestamp(v);
 return {order_id:str(e.order_id,64),order_no:number(e.order_no,true),table_key:str(e.table_key,64),status:e.status as OrderStatus,created_at:timestamp(e.created_at),confirmed_at:optionalTime(e.confirmed_at),served_at:optionalTime(e.served_at),cancelled_at:optionalTime(e.cancelled_at),visit_id:str(e.visit_id,64),quantity:number(e.quantity,true),values:rows(e.values,20).map(v=>{const a=object(v);return {currency:str(a.currency,8),value:number(a.value)}}),lines:rows(e.lines,500).map(v=>{const a=object(v);return {item_name:str(a.item_name,400),quantity:number(a.quantity,true),currency:str(a.currency,8),unit_price:number(a.unit_price)}})};});
 const totalCount=number(x.total,true);if(orders.length>totalCount||new Set(orders.map(r=>r.order_id)).size!==orders.length)throw Error('Invalid order history count');
 return {total:totalCount,tables:rows(x.tables,10000).map(r=>str(r,64)),orders,page};
}
export async function fetchOrderHistory(restaurantId:string,days:Days,end:string,page:number,status:OrderStatusFilter,table:string,orderNo:number|null,signal:AbortSignal){
 const {supabase}=await import('./supabase');if(!supabase)throw Error('Analytics unavailable');
 const {data,error}=await supabase.rpc('get_owner_order_history',{p_restaurant:restaurantId,p_days:days,p_end:end,p_page:page,p_status:status||null,p_table:table||null,p_order_no:orderNo}).abortSignal(signal);
 if(error)throw Error(error.code==='42501'?'You do not have access to order history.':'Order history could not be loaded.');
 return parseOrderHistory(data,restaurantId,days,end,page);
}
export function orderHistoryCsv(history:OrderHistory){return [['Order number','Table','Status','Created at','Order reference','Dish','Quantity','Unit price','Currency'],...history.orders.flatMap(o=>o.lines.length?o.lines.map(l=>[o.order_no,o.table_key,o.status,o.created_at,o.order_id,l.item_name,l.quantity,l.unit_price,l.currency]):[[o.order_no,o.table_key,o.status,o.created_at,o.order_id,'','','','']])].map(row=>row.map(csvField).join(',')).join('\r\n');}

export type EngagementAnalytics={restaurant_id:string;days:Days;end_date:string;coverage_start:string;daily:{day:string;promotions:number|null;models:number|null}[];promotions:Point[];models:Point[]};
export function parseEngagementAnalytics(raw:unknown,restaurantId:string,days:Days,end:string):EngagementAnalytics {
 const x=object(raw);
 if(x.restaurant_id!==restaurantId||x.days!==days||x.end_date!==end||x.time_zone!=='Asia/Karachi')throw Error('Mismatched engagement report');
 const coverage=timestamp(x.coverage_start), coverageDay=localToday(new Date(coverage));
 const daily=rows(x.daily,days*2).map((v,i)=>{
  const r=object(v),day=date(r.day);
  if(day!==plusDays(end,1-days*2+i))throw Error('Mismatched engagement date');
  const check=(value:unknown)=>{if(day<coverageDay){if(value!==null)throw Error('Unexpected pre-coverage views');return null;}return number(value,true);};
  return {day,promotions:check(r.promotions),models:check(r.models)};
 });
 if(daily.length!==days*2)throw Error('Incomplete engagement dates');
 const rank=(v:unknown)=>rows(v,20).map(x=>{const p=object(x);return {label:str(p.label,400),value:number(p.value,true)}});
 return {restaurant_id:restaurantId,days,end_date:end,coverage_start:coverage,daily,promotions:rank(x.promotions),models:rank(x.models)};
}
export async function fetchEngagementAnalytics(restaurantId:string,days:Days,end:string,signal:AbortSignal){
 const {supabase}=await import('./supabase');if(!supabase)throw Error('Analytics unavailable');
 const {data,error}=await supabase.rpc('get_owner_engagement_analytics',{p_restaurant:restaurantId,p_days:days,p_end:end}).abortSignal(signal);
 if(error)throw Error(error.code==='42501'?'You do not have access to engagement analytics.':'Engagement data could not be loaded.');
 return parseEngagementAnalytics(data,restaurantId,days,end);
}

export type ActivityCursor={time:string;id:string};
export type FullActivityRow={activity_id:string;action:string;created_at:string;table_key:string|null;order_no:number|null;order_reference:string|null};
export type ActivityHistory={restaurant_id:string;days:Days;end_date:string;all_time:boolean;snapshot_at:string;total_all_time:number;scope_total:number;filtered_total:number;actions:Point[];events:FullActivityRow[];next_cursor:ActivityCursor|null};
export function parseActivityHistory(raw:unknown,restaurantId:string,days:Days,end:string,allTime:boolean):ActivityHistory {
 const x=object(raw);
 if(x.restaurant_id!==restaurantId||x.days!==days||x.end_date!==end||x.all_time!==allTime)throw Error('Mismatched activity history');
 const snapshot=timestamp(x.snapshot_at);
 const count=number(x.total_all_time,true),scope=number(x.scope_total,true),filtered=number(x.filtered_total,true);
 if(scope>count||filtered>scope||(allTime&&scope!==count))throw Error('Invalid activity totals');
 const id=(x:unknown)=>{const value=str(x,19);if(!/^\d{1,19}$/.test(value)||!/[1-9]/.test(value)||(value.length===19&&value>'9223372036854775807'))throw Error('Invalid activity ID');return value};
 const rowsResult=rows(x.events,25).map(v=>{const r=object(v);const at=timestamp(r.created_at);if(Date.parse(at)>Date.parse(snapshot))throw Error('Unexpected activity date');return {activity_id:id(r.activity_id),action:str(r.action),created_at:at,table_key:r.table_key===null?null:str(r.table_key,64),order_no:r.order_no===null?null:number(r.order_no,true),order_reference:r.order_reference===null?null:str(r.order_reference,64)}});
 const actions=rows(x.actions,100).map(v=>{const r=object(v);return {label:str(r.label),value:number(r.value,true)}});
 if(rowsResult.length>filtered||new Set(rowsResult.map(r=>r.activity_id)).size!==rowsResult.length||actions.reduce((sum,a)=>sum+a.value,0)!==scope)throw Error('Invalid activity breakdown');
 const cursor=x.next_cursor===null?null:(()=>{const r=object(x.next_cursor);return {time:timestamp(r.time),id:id(r.id)}})();
 if(cursor&&(rowsResult.length!==25||cursor.id!==rowsResult.at(-1)?.activity_id||cursor.time!==rowsResult.at(-1)?.created_at))throw Error('Invalid activity cursor');
 return {restaurant_id:restaurantId,days,end_date:end,all_time:allTime,snapshot_at:snapshot,total_all_time:count,scope_total:scope,filtered_total:filtered,actions,events:rowsResult,next_cursor:cursor};
}
export async function fetchActivityHistory(report:Report,allTime:boolean,action:string,snapshot:string|null,before:ActivityCursor|null,signal:AbortSignal){
 const {supabase}=await import('./supabase');if(!supabase)throw Error('Analytics unavailable');
 const {data,error}=await supabase.rpc('get_owner_activity_history',{p_restaurant:report.restaurant_id,p_days:report.days,p_end:report.end_date,p_all_time:allTime,p_action:action||null,p_snapshot:snapshot,p_before_time:before?.time??null,p_before_id:before?.id??null}).abortSignal(signal);
 if(error)throw Error(error.code==='42501'?'You do not have access to activity history.':'Activity history could not be loaded.');
 return parseActivityHistory(data,report.restaurant_id,report.days,report.end_date,allTime);
}
export function activityHistoryCsv(history:ActivityHistory){return [['Activity scope',history.all_time?'All recorded time':history.end_date],['Snapshot',history.snapshot_at],['Matching records',history.filtered_total],['Event ID','Action','Recorded at','Table','Order number','Order reference'],...history.events.map(r=>[r.activity_id,r.action,r.created_at,r.table_key,r.order_no,r.order_reference])].map(row=>row.map(csvField).join(',')).join('\r\n');}

export const reportDetailColumns={
 bills:['Recorded (PKT)','Table','Subtotal (PKR)','Discount (PKR)','Tax (PKR)','Bill (PKR)','Payment'],
 cancellations:['Order #','Created (PKT)','Table','Dishes','Reason','Excluded value (PKR)'],
 offers:['Offer','Order #','Created (PKT)','Table','Qty','Served savings (PKR)','Line value (PKR)'],
 dishes:['Dish','Current category','Units','Recorded value (PKR)','Dish views'],
 variants:['Dish','Option type','Option','Line units','Stored selections'],
 engagement:['Dish','Current category','Recorded views','Days with views'],
 '3d':['Dish','AR starts','AR failures','Dish views','Inline 3D views'],
 kitchen:['Order #','Table','Dishes','Confirm (min)','Serve (min)','Total (min)','Created (PKT)'],
 requests:['Created (PKT)','Table','Request','Status','Accept (min)','Complete (min)'],
 team:['Team member','Role','Served batches','Median serve (min)','Requests completed'],
 feedback:['Recorded (PKT)','Table','Overall','Food','Service','Cleanliness','Value','Status'],
 loyalty:['Recorded (PKT)','Event','Stamp change','Balance after','Source']
} as const;
export type DetailReportId=keyof typeof reportDetailColumns;
export type ReportDetails={id:DetailReportId;page:number;total:number;rows:(string|number|null)[][]};
export function parseReportDetails(raw:unknown,restaurant:string,days:Days,end:string,id:DetailReportId,page:number):ReportDetails{
 const x=object(raw);if(x.restaurant_id!==restaurant||x.days!==days||x.end_date!==end||x.report!==id||x.page!==page)throw Error('Mismatched report details');
 const totalCount=number(x.total,true);
 const result=rows(x.rows,25).map(v=>{const cells=rows(v,reportDetailColumns[id].length);if(cells.length!==reportDetailColumns[id].length)throw Error('Incomplete detail row');
  return cells.map(c=>{if(c===null)return null;if(typeof c==='string')return c.trim()?str(c,1000):null;if(typeof c==='number'&&Number.isFinite(c)&&Math.abs(c)<=Number.MAX_SAFE_INTEGER)return c;throw Error('Invalid detail cell')})
 });
 if(result.length>totalCount)throw Error('Invalid detail count');
 return {id,page,total:totalCount,rows:result};
}
export async function fetchReportDetails(report:Report,id:DetailReportId,page:number,signal:AbortSignal){
 const {supabase}=await import('./supabase');if(!supabase)throw Error('Analytics unavailable');
 const {data,error}=await supabase.rpc('get_owner_report_details',{p_restaurant:report.restaurant_id,p_days:report.days,p_end:report.end_date,p_report:id,p_page:page}).abortSignal(signal);
 if(error)throw Error(error.code==='42501'?'You do not have access to report details.':'Report details could not be loaded.');
 return parseReportDetails(data,report.restaurant_id,report.days,report.end_date,id,page);
}
export function reportDetailsCsv(data:ReportDetails){return [reportDetailColumns[data.id],...data.rows].map(r=>r.map(csvField).join(',')).join('\r\n');}
