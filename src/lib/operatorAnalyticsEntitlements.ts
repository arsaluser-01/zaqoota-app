
export const explicitAnalyticsLevels=['none','limited','full'] as const;
export type ExplicitAnalyticsLevel=typeof explicitAnalyticsLevels[number];
export type PublishedAnalyticsVersion={id:string;level:ExplicitAnalyticsLevel};
export type AnalyticsAssignmentPreview={restaurant_id:string;plan_id:string;level:ExplicitAnalyticsLevel;current_plan_id:string|null;current_revision:number|null;current_assigned_level:ExplicitAnalyticsLevel|'legacy';current_effective_level:ExplicitAnalyticsLevel|'legacy';paid_period_blocks_change:boolean;pending_renewal:boolean};
const object=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Analytics package information could not be verified.');return v as Record<string,unknown>};
const level=(x:unknown):x is ExplicitAnalyticsLevel=>typeof x==='string'&&explicitAnalyticsLevels.includes(x as ExplicitAnalyticsLevel);
export function analyticsLevelLabel(value:ExplicitAnalyticsLevel|'legacy'){
 return value==='legacy'?'Legacy · existing access unchanged':value==='none'?'None':value==='limited'?'Overview only':'Full Analytics';
}
export function parsePublishedAnalyticsVersions(raw:unknown):PublishedAnalyticsVersion[]{
 if(!Array.isArray(raw))throw Error('Analytics package catalog could not be verified.');
 const out=raw.map(value=>{const v=object(value);if(typeof v.id!=='string'||!v.id||!level(v.level))throw Error('Invalid Analytics package catalog.');return {id:v.id,level:v.level};});
 if(new Set(out.map(v=>v.id)).size!==out.length)throw Error('Invalid Analytics package catalog.');
 return out;
}
export function parseAnalyticsAssignmentPreview(raw:unknown,restaurant:string,plan:string,expected:ExplicitAnalyticsLevel):AnalyticsAssignmentPreview{
 const v=object(raw);
 if(v.restaurant_id!==restaurant||v.plan_id!==plan||v.level!==expected||
   !(v.current_plan_id===null||typeof v.current_plan_id==='string')||
   !(v.current_revision===null||(typeof v.current_revision==='number'&&Number.isSafeInteger(v.current_revision)&&v.current_revision>0))||
   (v.current_plan_id===null)!==(v.current_revision===null)||
   !(v.current_assigned_level==='legacy'||level(v.current_assigned_level))||
   !(v.current_effective_level==='legacy'||level(v.current_effective_level))||
   typeof v.paid_period_blocks_change!=='boolean'||typeof v.pending_renewal!=='boolean')throw Error('Analytics assignment preview did not match the selected version.');
 return {restaurant_id:restaurant,plan_id:plan,level:expected,current_plan_id:v.current_plan_id as string|null,current_revision:v.current_revision as number|null,current_assigned_level:v.current_assigned_level as AnalyticsAssignmentPreview['current_assigned_level'],current_effective_level:v.current_effective_level as AnalyticsAssignmentPreview['current_effective_level'],paid_period_blocks_change:v.paid_period_blocks_change,pending_renewal:v.pending_renewal};
}
