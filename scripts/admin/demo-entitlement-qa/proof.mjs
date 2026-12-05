import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const main = await readFile(new URL('../../../supabase/migrations/20261112172019_admin_subscriptions.sql', import.meta.url),'utf8');
const demo = await readFile(new URL('../../../supabase/migrations/20261128174000_preview_demo_entitlement.sql', import.meta.url),'utf8');
function fn(name) {
  const start = main.indexOf('create function '+name+'(');
  assert(start >= 0, name);
  const end = main.indexOf('$$;',main.indexOf('$$',start)+2);
  assert(end > start, name);
  return main.slice(start,end+3);
}
function statement(name) {
  const start=main.indexOf(name);
  assert(start>=0,name);
  return main.slice(start,main.indexOf(';',start)+1);
}
const database=new PGlite();
const proof=[];
const policy=(q,...p)=>database.query(q,p).then(x=>x.rows[0].value);
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const q=(id)=>"'"+uid(id)+"'";
try {
 await database.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema zaqoota_billing;
  create table public.restaurants(id uuid primary key, public_code text unique, is_published boolean not null default false);
  create table public.menu_items(id uuid primary key, restaurant_id uuid references public.restaurants, is_available boolean not null default true, is_archived boolean not null default false, ar_enabled boolean not null default true, active_model_id uuid);
  create table public.models(id uuid primary key, restaurant_id uuid references public.restaurants, item_id uuid references public.menu_items, review_status text);
  create table zaqoota_billing.restaurant_subscriptions(restaurant_id uuid primary key references public.restaurants, plan_version_id uuid, starts_at timestamptz, paid_until timestamptz, grace_until timestamptz, status text, suspension_scope text, custom_dish_limit int, custom_ar_limit int);
  create table zaqoota_billing.plan_versions(id uuid primary key,dish_limit int,ar_limit int);
  create table zaqoota_billing.legacy_access(restaurant_id uuid primary key references public.restaurants);
  create table zaqoota_billing.charges(id uuid primary key);
  create table zaqoota_billing.manual_payments(id uuid primary key);
  create function zaqoota_billing.original_public_menu(p_code text) returns jsonb language sql as $$
    select jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object('id',i.id,'glb_path','synthetic.glb','usdz_path','synthetic.usdz','has_model',true)),'[]'::jsonb))
      from public.restaurants r left join public.menu_items i on i.restaurant_id=r.id and not i.is_archived and i.is_available
      where r.public_code=p_code and i.id is not null
  $$;
  create function zaqoota_billing.original_media_admission(text,uuid,text,text,uuid) returns jsonb language sql as $$select '{"status":"synthetic-downstream-reached"}'::jsonb$$;
 `);
 await database.exec(demo);
 await database.exec([
   ...['zaqoota_billing.capacity_trigger','zaqoota_billing.publish_guard','public.get_public_menu','public.admit_traffic_media'].map(fn),
   ...['create constraint trigger items_capacity','create constraint trigger models_capacity','create trigger restaurant_subscription_publish'].map(statement)
 ].join('\n'));
 await database.exec(`begin;
   insert into public.restaurants(id, public_code) values (${q(1)},'future'),(${q(2)},'active'),(${q(3)},'expires'),(${q(4)},'zeroar'),(${q(5)},'none');
   insert into zaqoota_billing.preview_demo_access(restaurant_id,starts_at,expires_at,dish_limit,ar_limit,reason) values
     (${q(1)},now()+interval '1 microsecond',now()+interval '1 hour',2,1,'synthetic'),
     (${q(2)},now(),now()+interval '1 hour',2,1,'synthetic'),
     (${q(3)},now()-interval '1 hour',now(),2,1,'synthetic'),
     (${q(4)},now(),now()+interval '1 hour',1,0,'synthetic');
   set constraints all immediate;
 `);
 const entitlement=(n)=>policy('select zaqoota_billing.entitlement($1::uuid) value',uid(n));
 const menu=(code)=>policy('select public.get_public_menu($1) value',code);
 const admit=(code,id)=>policy("select public.admit_traffic_media($1,null,null,'model',$2::uuid) value",code,uid(id));
 async function invalid(label,stmt,reason) {
   await database.exec('savepoint expected_failure');
   try {await assert.rejects(database.exec(stmt),e=>e.code==='23514'&&reason.test(e.message),label);}
   finally {await database.exec('rollback to savepoint expected_failure; release savepoint expected_failure');}
   proof.push(label);
 }
 for (const n of [1,3,5]) {
   assert.deepEqual(await entitlement(n),{menu:false,ar:false,status:'unassigned'});
   await invalid(({1:'Future start is blocked',3:'Exact expiry time is blocked',5:'Unassigned restaurant is blocked'})[n],
       `update public.restaurants set is_published=true where id=${q(n)}`,/subscription/);
 }
 assert.deepEqual(await entitlement(2),{menu:true,ar:true,status:'demo',dish_limit:2,ar_limit:1});
 await database.exec(`
   update public.restaurants set is_published=true where id in (${q(2)},${q(4)});
   insert into public.menu_items(id,restaurant_id) values (${q(10)},${q(2)}),(${q(11)},${q(2)}),(${q(12)},${q(4)});
   insert into public.models values (${q(20)},${q(2)},${q(10)},'approved'),(${q(21)},${q(2)},${q(11)},'approved');
   update public.menu_items set active_model_id=${q(20)} where id=${q(10)};
 `);
 assert.equal((await menu('active')).items.length,2);
 assert.equal((await admit('active',10)).status,'synthetic-downstream-reached');
 proof.push('Exact start time permits menu and one approved AR model');
 await invalid('Next available dish is blocked at dish cap',
   `insert into public.menu_items(id,restaurant_id) values (${q(13)},${q(2)})`,/Demo access capacity/);
 await invalid('Second approved active model is blocked at AR cap',
   `update public.menu_items set active_model_id=${q(21)} where id=${q(11)}`,/Demo access capacity/);
 assert.equal(await policy(`select active_model_id value from public.menu_items where id=${q(11)}`),null);
 proof.push('Rejected model activation leaves existing state unchanged');
 assert.equal((await menu('zeroar')).items[0].glb_path,null);
 assert.equal((await admit('zeroar',12)).status,'not_found');
 proof.push('Zero-AR menu still works, with no model data or admission');
 await database.exec(`update zaqoota_billing.preview_demo_access set starts_at=now()-interval '1 hour',expires_at=now() where restaurant_id=${q(2)}`);
 assert.equal(await menu('active'),null);
 assert.equal((await admit('active',10)).status,'not_found');
 assert.equal(await policy(`select is_published value from public.restaurants where id=${q(2)}`),true);
 proof.push('Expiry closes public menu and new model admission without rewriting publication');
 for (const table of ['charges','manual_payments','restaurant_subscriptions']) {
   assert.equal(await policy('select count(*)::int value from zaqoota_billing.'+table),0);
 }
 proof.push('No subscription, charge or payment records created in the fixture');
 await database.exec('rollback');
 assert.equal(await policy('select count(*)::int value from public.restaurants'),0);
 proof.push('Synthetic database state was rolled back');
 console.log(JSON.stringify({postgres:await policy('select current_setting(\'server_version\') value'),passed:proof,limitations:['In-memory PostgreSQL; representative fixture schema', 'Original menu builder and downstream media admission stubbed','No hosted billing, network, device or storage verification']},null,2));
} finally { await database.close(); }
