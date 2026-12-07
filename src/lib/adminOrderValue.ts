import { operatorReport, withOperatorCheckTimeout } from './operator';

export type OrderValueDays = 7 | 30;
const states=['submitted','confirmed','served','cancelled'] as const;
type BatchState=typeof states[number];
type OrderValueAmount=Record<Exclude<BatchState,'cancelled'>,string>&{currency:string};
export type OrderValueReport={counts:Record<BatchState,number>;amounts:OrderValueAmount[];start:string;end:string};
type Client=Parameters<typeof operatorReport>[0];
const obj=(x:unknown):x is Record<string,unknown>=>x!==null && typeof x==='object' && !Array.isArray(x);
const money=(x:unknown):x is string=>typeof x==='string' && /^(0|[1-9]\d{0,27})\.\d{2}$/.test(x);
export function parseOrderValueReport(raw:unknown,restaurant:string,days:OrderValueDays):OrderValueReport {
  const invalid=()=>Error('Invalid restaurant order value report.');
  if(!obj(raw)||typeof raw.restaurant_id!=='string'||raw.restaurant_id.toLowerCase()!==restaurant.toLowerCase()||
    raw.days!==days||!obj(raw.counts)||!Array.isArray(raw.amounts)||
    typeof raw.start_exclusive!=='string'||typeof raw.end_inclusive!=='string'||
    Date.parse(raw.end_inclusive)-Date.parse(raw.start_exclusive)!==days*86400000)throw invalid();
  const counts={} as Record<BatchState,number>;
  for(const state of states){
    const n=raw.counts[state];
    if(typeof n!=='number'||!Number.isSafeInteger(n)||n<0)throw invalid();
    counts[state]=n;
  }
  const seen=new Set<string>();
  const amounts=raw.amounts.map((row:unknown):OrderValueAmount=>{
    if(!obj(row)||typeof row.currency!=='string'||!/^[A-Z]{3}$/.test(row.currency)||seen.has(row.currency)||
      !money(row.submitted)||!money(row.confirmed)||!money(row.served)||
      (!counts.submitted&&row.submitted!=='0.00')||(!counts.confirmed&&row.confirmed!=='0.00')||
      (!counts.served&&row.served!=='0.00'))throw invalid();
    seen.add(row.currency);
    return {currency:row.currency,submitted:row.submitted,confirmed:row.confirmed,served:row.served};
  });
  return {counts,amounts,start:raw.start_exclusive,end:raw.end_inclusive};
}

export async function readOrderValueReport(client:Client,restaurant:string,days:OrderValueDays){
  return parseOrderValueReport(await withOperatorCheckTimeout(()=>operatorReport(client,'get_operator_order_value',{
    p_restaurant:restaurant,p_days:days,
  })),restaurant,days);
}
