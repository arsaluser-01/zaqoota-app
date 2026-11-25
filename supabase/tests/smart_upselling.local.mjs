import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const { PGlite } = await import(pathToFileURL(process.argv[2]).href);
const db = new PGlite();
const [a,b,owner,foreign,staff,mainCat,sidesCat,otherCat,burger,fries,drink,foreignDish] = Array.from({length:12},randomUUID);
const call = async (name,...args) => (await db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args)).rows[0].result;
const error = code => e => e.code === code;
const dish = id => ({ kind:'dish',id });
const category = id => ({kind:'category',id});
const pair = (from,to,priority=10) => ({from,to,priority});
const save = (enabled,rules,id=a) => call('save_recommendation_settings',id,enabled,JSON.stringify(rules));
const plan = code => call('get_menu_recommendations',code);
async function role(name,user='') {
  await db.exec('reset role; set role '+name);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
}
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    create table public.restaurants (id uuid primary key,public_code text,is_published boolean);
    create table public.restaurant_members (restaurant_id uuid,user_id uuid,role text);
    create table public.categories (id uuid primary key,restaurant_id uuid);
    create table public.menu_items (id uuid primary key,restaurant_id uuid,category_id uuid,is_available boolean,is_archived boolean,price numeric);
  `);
  await db.query("insert into public.restaurants values ($1,'alpha',true),($2,'beta',false)",[a,b]);
  await db.query("insert into public.restaurant_members values ($1,$2,'owner'),($3,$4,'owner'),($1,$5,'staff')",[a,owner,b,foreign,staff]);
  await db.query('insert into public.categories values ($1,$2),($3,$2),($4,$5)',[mainCat,a,sidesCat,otherCat,b]);
  await db.query('insert into public.menu_items values ($1,$2,$3,true,false,150),($4,$2,$5,true,false,60),($6,$2,$5,true,false,40),($7,$8,$9,true,false,180)',
    [burger,a,mainCat,fries,sidesCat,drink,foreignDish,b,otherCat]);
  await db.exec(await readFile(new URL('../migrations/20261125222022_smart_upselling.sql',import.meta.url),'utf8'));
  await role('anon');
  assert.equal(await plan('alpha'),null);
  await assert.rejects(()=>call('owner_recommendation_settings',a),error('42501'));
  await assert.rejects(()=>save(true,[]),error('42501'));
  await assert.rejects(()=>db.query('select * from zaqoota_recommendations.settings'),error('42501'));
  await role('authenticated',staff);
  await assert.rejects(()=>save(true,[]),error('42501'));
  await role('authenticated',foreign);
  await assert.rejects(()=>call('owner_recommendation_settings',a),error('42501'));
  await save(true,[],b);
  assert.equal(await plan('beta'),null);
  await role('authenticated',owner);
  assert.deepEqual(await call('owner_recommendation_settings',a),{enabled:false,rules:[]});
  await assert.rejects(()=>save(true,[pair(dish(burger),dish(foreignDish))]),error('22023'));
  await assert.rejects(()=>save(true,[pair(dish(burger),category(otherCat))]),error('22023'));
  await assert.rejects(()=>save(true,[pair(dish(burger),dish(fries),0)]),error('22023'));
  await assert.rejects(()=>save(true,[pair(dish(burger),dish(burger))]),error('22023'));
  await assert.rejects(()=>save(true,[pair(dish(burger),dish(fries)),pair(dish(burger),dish(fries))]),error('22023'));
  const low = pair(dish(burger),dish(fries),10);
  const high = pair(category(mainCat),dish(drink),1);
  const featured = pair(null,category(sidesCat),4);
  const hidden = {...pair(null,dish(drink)),excluded:true};
  await save(true,[low,high,featured,hidden]);
  assert.equal((await call('owner_recommendation_settings',a)).rules.length,4);
  await role('anon');
  assert.deepEqual(await plan('alpha'),{
    links:[{from:high.from,to:high.to},{from:low.from,to:low.to}], featured:[featured.to],allowed:[burger,fries].sort(),
  });
  await db.exec('reset role');
  await db.query('update public.menu_items set is_available=false where id=$1',[drink]);
  await db.query('delete from public.menu_items where id=$1',[fries]);
  assert.deepEqual(await plan('alpha'),{links:[],featured:[],allowed:[burger]});
  await role('authenticated',owner);
  await save(false,[]);
  assert.equal(await plan('alpha'),null);
  console.log('PASS synthetic PostgreSQL: disabled and published visibility, owner and tenant denial, references, priority, exclusions, unavailable and deleted targets.');
} finally { await db.close(); }
