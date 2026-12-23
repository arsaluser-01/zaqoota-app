
import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const migration=path=>readFile(new URL('../../../supabase/migrations/'+path,import.meta.url),'utf8');
function extractFunction(source,name){
 const prefix='function '+name+'(';const start=source.indexOf(prefix);if(start<0)throw Error('Missing exact function '+name);
 const begin=source.lastIndexOf('create',start),end=source.indexOf('$;',start);
 if(begin<0||end<0)throw Error('Malformed exact function '+name);
 return source.slice(begin,end+3);
}
async function loadExactBase(){
 const files={
 billing:'20261112172019_admin_subscriptions.sql',foundation:'20261112161559_admin_portal_foundation.sql',menu:'20261111012254_owner_analytics.sql',operations:'20261201200000_owner_operations_analytics_status_breakdown.sql',reports:'20261223161000_owner_order_history.sql',engagement:'20261223162000_engagement_analytics.sql',audit:'20261223163000_owner_activity_history.sql',details:'20261223164000_owner_report_details.sql'
 };
 const src=Object.fromEntries(await Promise.all(Object.entries(files).map(async ([k,p])=>[k,await migration(p)])));
 const core=[
 ...['zaqoota_billing.begin_action','zaqoota_billing.replay','zaqoota_billing.finish','zaqoota_billing.entitlement','zaqoota_billing.enforce_capacity','zaqoota_billing.deny_history_edit','public.operator_assign_package'].map(n=>extractFunction(src.billing,n)),
 extractFunction(src.foundation,'zaqoota_billing.prevent_history_change'),
 extractFunction(src.menu,'public.get_owner_analytics'),
 extractFunction(src.operations,'public.get_owner_operations_analytics'),
 ...['public.get_owner_order_history','public.get_owner_analytics_v2'].map(n=>extractFunction(src.reports,n)),
 extractFunction(src.engagement,'public.get_owner_engagement_analytics'),
 extractFunction(src.audit,'public.get_owner_activity_history'),
 extractFunction(src.details,'public.get_owner_report_details')];
 return core.join('\n');
}

const db=new PGlite();
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const owner=id(1),operator=id(2),waiter=id(3),foreign=id(4);
const restaurants=[10,11,12,13,14].map(id),legacy=id(20);
const draftIds=[21,22,23].map(id),levels=['none','limited','full'];
const today="(now() at time zone 'Asia/Karachi')::date";
const startSql="((now() at time zone 'Asia/Karachi')::date-2)::timestamp at time zone 'Asia/Karachi'";
const query=async(s,args=[])=> (await db.query(s,args)).rows[0]?.r;
const auth=async(actor,isAdmin=false)=>db.exec(`reset role; select set_config('fixture.actor','${actor}',false), set_config('fixture.is_admin','${isAdmin}',false);set role authenticated;`);
const mode=rid=>query('select public.get_owner_analytics_access($1) r',[rid]);
const fullRpcs=[
 'get_owner_analytics($1,7)',
 'get_owner_operations_analytics($1,7)',
 'get_owner_analytics_v2($1,7,'+today+')',
 'get_owner_order_history($1,7,'+today+')',
 'get_owner_engagement_analytics($1,7,'+today+')',
 'get_owner_activity_history($1,7,'+today+')',
 "get_owner_report_details($1,7,"+today+",'feedback')"
];
const full=(rid,i)=>query('select public.'+fullRpcs[i]+' r',[rid]);
const overview=rid=>query('select public.get_owner_analytics_overview($1,7,'+today+') r',[rid]);
const publish=(i,req=100+i,expected=levels[i],reason='Approved fixture publication')=>query('select public.operator_publish_analytics_package($1,$2,$3,$4) r',[draftIds[i],expected,reason,id(req)]);
const preview=(rid,plan)=>query('select public.operator_preview_analytics_assignment($1,$2) r',[rid,plan]);
const assign=(rid,p,level,prior,rev,req,reason='Approved fixture assignment')=>query('select public.operator_assign_analytics_package($1,$2,$3,$4,$5,'+startSql+',10,0,$6,$7) r',[rid,p,level,prior,rev,reason,id(req)]);
const oldAssign=(rid,p,req)=>query("select public.operator_assign_package($1,$2,"+startSql+",10,0,'legacy fixture assignment',$3) r",[rid,p,id(req)]);
const denied=async(fn,code='42501')=>assert.rejects(fn,e=>e.code===code);
try{
await db.exec(`
create role anon;create role authenticated;create role service_role;
create schema auth;create schema zaqoota_billing;create schema zaqoota_orders;create schema zaqoota_visit_billing;create schema zaqoota_feedback;create schema zaqoota_loyalty;create schema zaqoota_traffic;create schema zaqoota_service;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('fixture.actor',true),'')::uuid$$;
create function public.is_admin() returns boolean language sql stable as $$select coalesce(current_setting('fixture.is_admin',true)='true',false)$$;
create table public.restaurants(id uuid primary key);
create table public.restaurant_members(restaurant_id uuid,user_id uuid,role text);
create function public.is_member(rid uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.restaurant_members where restaurant_id=rid and user_id=auth.uid())$$;
grant usage on schema auth to authenticated;
create table zaqoota_billing.plan_versions(id uuid primary key default gen_random_uuid(),code text not null,version int not null,name text not null,monthly_price_paisa bigint not null,setup_price_paisa bigint not null,standard_model_price_paisa bigint not null,dish_limit integer not null,ar_limit integer not null,features jsonb not null,published_at timestamptz,unique(code,version));
create table zaqoota_billing.restaurant_subscriptions(restaurant_id uuid primary key references public.restaurants(id),plan_version_id uuid not null references zaqoota_billing.plan_versions(id),starts_at timestamptz not null,paid_until timestamptz,grace_until timestamptz,status text not null,custom_dish_limit int,custom_ar_limit int,suspension_scope text,billing_anchor_day int,revision bigint not null default 1);
create table zaqoota_billing.legacy_access(restaurant_id uuid primary key);
create table zaqoota_billing.package_draft_requests(request_id uuid primary key,actor uuid,draft_id uuid references zaqoota_billing.plan_versions(id),payload jsonb,created_at timestamptz default now());
create table zaqoota_billing.command_requests(id uuid primary key,kind text,restaurant_id uuid,payload jsonb,result jsonb,actor uuid,created_at timestamptz);
create table zaqoota_billing.charges(id uuid primary key,restaurant_id uuid,kind text);
create table zaqoota_billing.charge_applications(charge_id uuid);
create table zaqoota_billing.void_charges(charge_id uuid);
create table public.menu_items(id uuid,restaurant_id uuid,name text,category_id uuid,is_available boolean not null default true,is_archived boolean not null default false,ar_enabled boolean not null default false,active_model_id uuid);
create table public.models(id uuid,item_id uuid,restaurant_id uuid,review_status text);
create table public.categories(id uuid,restaurant_id uuid,name text);
create table public.menu_events(restaurant_id uuid,item_id uuid,event_type text,created_at timestamptz);
alter table public.menu_events enable row level security;
create policy tenant_events on public.menu_events for select to authenticated using(public.is_member(restaurant_id) or public.is_admin());
alter table public.menu_items enable row level security;
create policy tenant_items on public.menu_items for select to authenticated using(public.is_member(restaurant_id) or public.is_admin());
grant select on public.menu_events,public.menu_items to authenticated;
grant select,insert on public.menu_events to anon,authenticated;
create function public.fixture_ingest_event(rid uuid) returns void language sql security definer set search_path='' as $$insert into public.menu_events(restaurant_id,event_type,created_at) values(rid,'menu_open',now())$$;
revoke all on function public.fixture_ingest_event(uuid) from public;
grant execute on function public.fixture_ingest_event(uuid) to service_role;
create table public.promotions(restaurant_id uuid,is_active boolean);
create table zaqoota_orders.dining_sessions(id uuid,restaurant_id uuid,table_key text,status text,opened_at timestamptz,closed_at timestamptz);
create table zaqoota_orders.order_batches(id uuid,restaurant_id uuid,session_id uuid,batch_no int,status text,created_at timestamptz,confirmed_at timestamptz,served_at timestamptz,cancelled_at timestamptz,cancellation_reason text,confirmed_by uuid,served_by uuid);
create table zaqoota_orders.order_lines(id uuid,batch_id uuid,restaurant_id uuid,menu_item_id uuid,offer_id uuid,item_name text,quantity int,unit_price numeric,listed_unit_price numeric,currency text,components jsonb);
create table zaqoota_orders.activity_events(id bigint generated always as identity,restaurant_id uuid,session_id uuid,batch_id uuid,actor_user_id uuid,action text,reason text,created_at timestamptz);
create table zaqoota_visit_billing.bills(session_id uuid,restaurant_id uuid,total_minor bigint,menu_subtotal_minor bigint,discounts_minor bigint,tax_minor bigint,recorded_at timestamptz);
create table zaqoota_visit_billing.bill_requests(restaurant_id uuid,requested_at timestamptz,mismatch_at timestamptz,mismatch_resolved_at timestamptz);
create table zaqoota_visit_billing.payments(session_id uuid,restaurant_id uuid,confirmed_at timestamptz);
create table public.table_service_requests(id uuid,restaurant_id uuid,table_key text,kind text,status text,created_at timestamptz,accepted_at timestamptz,completed_at timestamptz,escalated_at timestamptz,accepted_by uuid);
create table zaqoota_service.staff(restaurant_id uuid,user_id uuid,role text,display_name text);
create table zaqoota_feedback.responses(restaurant_id uuid,id uuid,overall int,food int,service int,cleanliness int,value int,table_label text,created_at timestamptz,reviewed_at timestamptz,archived_at timestamptz,waiter_rating int);
create table zaqoota_loyalty.ledger(restaurant_id uuid,id uuid,kind text,delta int,balance_after int,source text,created_at timestamptz);
create table zaqoota_loyalty.reward_tickets(restaurant_id uuid,status text,dish_name text,created_at timestamptz);
create table zaqoota_traffic.engagement_daily(restaurant_id uuid,day date,event_kind text,subject_id uuid,subject_label text,views bigint);
create table zaqoota_traffic.engagement_coverage(singleton boolean,installed_at timestamptz);
insert into zaqoota_traffic.engagement_coverage values(true,now()-interval '10 days');
insert into public.restaurants select unnest(array[${restaurants.map(r=>"'"+r+"'::uuid").join(',')}]);
insert into public.restaurant_members select id,'${owner}','owner' from restaurants;
insert into public.restaurant_members values('${restaurants[0]}','${waiter}','waiter'),('${restaurants[1]}','${waiter}','waiter'),('${restaurants[3]}','${waiter}','waiter'),('${restaurants[4]}','${foreign}','owner');
insert into zaqoota_billing.plan_versions values('${legacy}','legacy',1,'Legacy',100000,0,0,10,0,'{}',now());
insert into zaqoota_billing.legacy_access values('${restaurants[0]}');
insert into zaqoota_billing.restaurant_subscriptions(restaurant_id,plan_version_id,starts_at,paid_until,status,billing_anchor_day) values('${restaurants[4]}','${legacy}',${startSql},now()+interval '10 days','active',1);
`);
for(let i=0;i<3;i++){
 await db.query('insert into zaqoota_billing.plan_versions values($1,$2,1,$2,100000,0,0,10,0,$3::jsonb,null)',[draftIds[i],['menu','service','growth'][i],JSON.stringify({proposed_analytics_level:levels[i],proposed_dish_photo_limit:3,package_checklist:['offers'],ordering:true})]);
 await db.query('insert into zaqoota_billing.package_draft_requests(request_id,actor,draft_id,payload) values($1,$2,$3,$4::jsonb)',[id(60+i),operator,draftIds[i],'{}']);
}
for(let i=0;i<restaurants.length;i++){
 const r=restaurants[i],d=id(200+i),s=id(220+i),b=id(240+i);
 await db.query("insert into menu_items(id,restaurant_id,name) values($1,$2,'Biryani')",[d,r]);
 await db.query("insert into menu_events values($1,$2,'item_view',now()-interval '2 hours')",[r,d]);
 await db.query("insert into zaqoota_orders.dining_sessions values($1,$2,'1','closed',now()-interval '2 hours',now()-interval '1 hour')",[s,r]);
 await db.query("insert into zaqoota_orders.order_batches values($1,$2,$3,1,'served',now()-interval '2 hours',now()-interval '118 minutes',now()-interval '110 minutes',null,null,$4,$4)",[b,r,s,owner]);
 await db.query("insert into zaqoota_orders.order_lines values($1,$2,$3,$4,null,'Biryani',2,500,500,'PKR','[]')",[id(260+i),b,r,d]);
 await db.query("insert into zaqoota_feedback.responses(restaurant_id,id,overall,food,service,cleanliness,value,created_at) values($1,$2,5,5,5,5,5,now()-interval '1 hour')",[r,id(280+i)]);
 await db.query("insert into zaqoota_orders.activity_events(restaurant_id,session_id,batch_id,actor_user_id,action,reason,created_at) values($1,$2,$3,$4,'served','private fixture note',now()-interval '1 hour')",[r,s,b,owner]);
}
await db.exec(await loadExactBase());
await db.exec(await migration('20261128174000_preview_demo_entitlement.sql'));
await db.exec('create trigger plans_immutable before update or delete on zaqoota_billing.plan_versions for each row execute function zaqoota_billing.prevent_history_change()');
await db.exec(await migration('20261223170000_analytics_runtime_entitlements.sql'));
// Legacy and unpublished proposals continue to access all previous report endpoints.
await auth(owner);assert.equal((await mode(restaurants[0])).level,'legacy');
for(let i=0;i<fullRpcs.length;i++)assert.equal((await full(restaurants[0],i)).restaurant_id,restaurants[0]);
await auth(waiter);assert.equal((await full(restaurants[0],0)).restaurant_id,restaurants[0]);await denied(()=>full(restaurants[0],2));await auth(owner);
await denied(()=>publish(0));await denied(()=>query('select public.get_operator_analytics_published_versions() r'));
await auth(operator,true);
await denied(()=>publish(0,190,'full'),'22023');const plans=[];
for(let i=0;i<3;i++){
 const p=await publish(i);assert.equal(p.analytics_level,levels[i]);assert.equal(p.version,2);assert.deepEqual(await publish(i),p);plans.push(p.id);
}
assert.equal((await query('select public.get_operator_analytics_published_versions() r')).length,3);
await denied(()=>publish(0,100,'none','Changed publication reason'),'23514');
await denied(()=>publish(0,199),'40001');
await db.exec("reset role"); assert.equal((await db.query("select count(*)::int from zaqoota_billing.restaurant_subscriptions")).rows[0].count,1);
for(let i=0;i<3;i++){const orig=await db.query('select features,published_at from zaqoota_billing.plan_versions where id=$1',[draftIds[i]]);const published=await db.query('select features,published_at from zaqoota_billing.plan_versions where id=$1',[plans[i]]);assert.equal(orig.rows[0].published_at,null);assert.deepEqual(orig.rows[0].features,published.rows[0].features);assert.equal(published.rows[0].features.proposed_dish_photo_limit,3);await denied(()=>db.query('update zaqoota_billing.plan_versions set name=$2 where id=$1',[plans[i],'Changed']),'23514');}
await auth(operator,true);
for(let i=0;i<3;i++){
 const rid=restaurants[i+1],p=plans[i],pr=await preview(rid,p);
 assert.equal(pr.level,levels[i]);assert.equal(pr.current_revision,null);
 await denied(()=>oldAssign(rid,p,400+i));
 await denied(()=>assign(rid,p,'wrong',null,null,410+i),'22023');
 await denied(()=>assign(rid,p,levels[i],null,99,420+i),'40001');
 const result=await assign(rid,p,levels[i],null,null,430+i);assert.equal(result.analytics_level,levels[i]);assert.deepEqual(await assign(rid,p,levels[i],null,null,430+i),result);
 await denied(()=>assign(rid,p,levels[i],null,null,430+i,'Changed assignment reason'),'23514');await denied(()=>assign(rid,p,levels[i],null,null,460+i),'40001');
 await denied(()=>oldAssign(rid,legacy,440+i));
}
await denied(()=>assign(restaurants[4],plans[0],'none',legacy,1,450),'23514');
await auth(owner);for(let i=1;i<=3;i++){assert.equal((await mode(restaurants[i])).level,'none');await denied(()=>overview(restaurants[i]));}
// Simulate existing verified-payment lifecycle only inside this throwaway DB.
await db.exec("reset role; update zaqoota_billing.restaurant_subscriptions set status='active',paid_until=now()+interval '10 days',revision=revision+1 where restaurant_id in ("+restaurants.slice(1,4).map(r=>"'"+r+"'").join(',')+")");
await db.exec("reset role; insert into zaqoota_billing.preview_demo_access(restaurant_id,starts_at,expires_at,dish_limit,ar_limit,reason) values('"+restaurants[1]+"',now()-interval '1 day',now()+interval '1 day',10,0,'synthetic demo override');");
assert.equal((await db.query('select zaqoota_billing.entitlement($1) r',[restaurants[1]])).rows[0].r.status,'demo');
await auth(owner);
assert.equal((await mode(restaurants[1])).level,'none');assert.equal((await mode(restaurants[2])).level,'limited');assert.equal((await mode(restaurants[3])).level,'full');assert.equal((await mode(restaurants[4])).level,'legacy');
for(const rid of restaurants.slice(1,3))for(let i=0;i<fullRpcs.length;i++)await denied(()=>full(rid,i));
for(const rid of restaurants.slice(1,3))assert.equal((await db.query('select count(*)::int from public.menu_events where restaurant_id=$1',[rid])).rows[0].count,0);
assert.equal((await db.query('select count(*)::int from public.menu_events where restaurant_id=$1',[restaurants[3]])).rows[0].count,1);
assert.equal((await db.query('select count(*)::int from public.menu_events where restaurant_id=$1',[restaurants[0]])).rows[0].count,1);
await denied(()=>query('select zaqoota_billing.analytics_raw_events_allowed($1) r',[restaurants[3]]));
await denied(()=>overview(restaurants[1]));
const ov=await overview(restaurants[2]);
assert.deepEqual(Object.keys(ov).sort(),['restaurant_id','days','start_date','end_date','previous_start','time_zone','generated_at','today_included','daily','breakdowns'].sort());
assert.deepEqual(Object.keys(ov.breakdowns).sort(),['hours','items','tables']);
for(const row of ov.daily)assert.deepEqual(Object.keys(row).sort(),['day','batches','served','cancelled','submitted','confirmed','order_value_pkr','attested_minor'].sort());
assert.equal(ov.daily.reduce((a,b)=>a+b.order_value_pkr,0),1000);
for(let i=0;i<fullRpcs.length;i++)assert.equal((await full(restaurants[3],i)).restaurant_id,restaurants[3]);
await auth(waiter);assert.equal((await db.query('select count(*)::int from public.menu_events where restaurant_id=$1',[restaurants[3]])).rows[0].count,0);assert.equal((await db.query('select count(*)::int from public.menu_events where restaurant_id=$1',[restaurants[0]])).rows[0].count,1);await denied(()=>overview(restaurants[3]));await denied(()=>full(restaurants[3],0));await denied(()=>overview(restaurants[1]));for(let i=0;i<fullRpcs.length;i++)await denied(()=>full(restaurants[1],i));
await auth(foreign);await denied(()=>overview(restaurants[2]));await denied(()=>full(restaurants[3],2));
await auth(operator,true);assert.equal((await mode(restaurants[1])).level,'full');assert.ok(await full(restaurants[1],2));
await auth(owner);await denied(()=>query('select zaqoota_billing.analytics_level($1) r',[restaurants[2]]));
await db.exec('reset role; set role anon');await denied(()=>overview(restaurants[2]));assert.equal((await db.query('select count(*)::int from public.menu_events')).rows[0].count,0);
await denied(()=>db.query("insert into public.menu_events(restaurant_id,event_type,created_at) values($1,'menu_open',now())",[restaurants[1]]));
await db.exec('reset role;set role service_role');await db.query('select public.fixture_ingest_event($1)',[restaurants[1]]);
await db.exec('reset role');assert.equal((await db.query('select count(*)::int from public.menu_events where restaurant_id=$1',[restaurants[1]])).rows[0].count,2);
await db.exec("reset role; update zaqoota_billing.restaurant_subscriptions set paid_until=now()-interval '1 sec',grace_until=now()+interval '1 day' where restaurant_id='"+restaurants[2]+"'");
await auth(owner);assert.equal((await mode(restaurants[2])).level,'limited');
await db.exec("reset role; update zaqoota_billing.restaurant_subscriptions set grace_until=now()-interval '1 sec' where restaurant_id='"+restaurants[2]+"'");
await auth(owner);assert.equal((await mode(restaurants[2])).level,'none');await denied(()=>overview(restaurants[2]));
await db.exec("reset role; update zaqoota_billing.restaurant_subscriptions set paid_until=now()+interval '1 day',grace_until=null,status='suspended',suspension_scope='ar_only' where restaurant_id='"+restaurants[2]+"'");
await auth(owner);assert.equal((await mode(restaurants[2])).level,'limited');
await db.exec("reset role; update zaqoota_billing.restaurant_subscriptions set suspension_scope='full' where restaurant_id='"+restaurants[2]+"'");
await auth(owner);assert.equal((await mode(restaurants[2])).level,'none');
// Direct synthetic corruption without an explicit receipt is fail-closed, not legacy.
await db.exec("reset role; update zaqoota_billing.restaurant_subscriptions set plan_version_id='"+plans[2]+"' where restaurant_id='"+restaurants[4]+"'");await auth(owner);assert.equal((await mode(restaurants[4])).level,'none');await denied(()=>full(restaurants[4],2));
await db.exec("reset role; update zaqoota_billing.restaurant_subscriptions set plan_version_id='"+legacy+"' where restaurant_id='"+restaurants[4]+"'");await auth(owner);assert.equal((await mode(restaurants[4])).level,'legacy');
console.log('PASS: exact-base private cores and seven public RPCs; immutable publish, explicit assignment, replay, stale/role/tenant denial, pending/grace/expire/suspend, legacy unchanged, limited overview payload allowlist and positive order value.');
}catch(e){console.error(e.code,e.message,e.query?.slice(0,100),e.where);throw new Error('Fixture failed');}finally{await db.close();}
