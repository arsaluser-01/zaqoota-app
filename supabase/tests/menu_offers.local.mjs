import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const { PGlite } = await import(pathToFileURL(process.argv[2]).href);
const db = new PGlite();
const [a,b,owner,other,staff,burger,fries,foreign] = Array.from({length:8},randomUUID);
const call = async (name, ...args) => (await db.query('select '+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result', args)).rows[0].result;
const save = (restaurant, data, id=null) => call('public.save_menu_offer', restaurant, id, JSON.stringify(data));
const quote = code => call('public.get_menu_offers',code);
const snapshot = when => call('zaqoota_offers.snapshot',a,when);
const config = { title:'Lunch', kind:'percent', amount:10, timezone:'Asia/Karachi', components:[{id:burger,quantity:1}] };
const error = code => err => err.code === code;
async function role(name,id='') {
  await db.exec('reset role; set role '+name);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
}
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid
    $$;
    create table public.restaurants (id uuid primary key, public_code text, is_published boolean);
    create table public.restaurant_members (restaurant_id uuid,user_id uuid,role text);
    create table public.menu_items (id uuid primary key,restaurant_id uuid,name text,poster_path text,price numeric,is_available boolean,is_archived boolean);
  `);
  await db.query("insert into public.restaurants values ($1,'alpha',true),($2,'beta',false)",[a,b]);
  await db.query("insert into public.restaurant_members values ($1,$2,'owner'),($3,$4,'owner'),($1,$5,'staff')",[a,owner,b,other,staff]);
  await db.query("insert into public.menu_items values ($1,$2,'Burger','poster.jpg',100,true,false),($3,$2,'Fries',null,40,true,false),($4,$5,'Foreign dish',null,200,true,false)",[burger,a,fries,foreign,b]);
  await db.exec(await readFile(new URL('../migrations/20261125220441_menu_offers.sql',import.meta.url),'utf8'));
  await role('anon');
  await assert.rejects(()=>save(a,config),error('42501'));
  await assert.rejects(()=>db.query('select * from zaqoota_offers.offers'),error('42501'));
  assert.equal(await quote('beta'),null);
  await role('authenticated',staff);
  await assert.rejects(()=>save(a,config),error('42501'));
  await role('authenticated',other);
  await assert.rejects(()=>call('public.owner_menu_offers',a),error('42501'));
  await role('authenticated',owner);
  await assert.rejects(()=>save(a,{...config,components:[{id:foreign,quantity:1}]}),error('22023'));
  await assert.rejects(()=>save(a,{...config,kind:'fixed',amount:101}),error('22023'));
  await assert.rejects(()=>save(a,{...config,amount:101}),error('22023'));
  await assert.rejects(()=>save(a,{...config,daily_from:'12:00'}),error('22023'));
  await assert.rejects(()=>save(a,{...config,start_local:'2026-11-26T14:00',end_local:'2026-11-26T12:00'}),error('22023'));
  await assert.rejects(()=>save(a,{...config,kind:'bundle',components:[{id:burger,quantity:21}]}),error('22023'));
  const percent = await save(a,config);
  assert.deepEqual((await quote('alpha')).discounts,[]);
  assert.equal(await call('public.change_menu_offer',a,percent,'enable'),true);
  const fixed = await save(a,{...config,title:'Fixed',badge:'Lunch price',kind:'fixed',amount:25,enabled:true});
  const combo = await save(a,{...config,title:'Pair',kind:'bundle',amount:130,enabled:true,
    components:[{id:burger,quantity:2},{id:fries,quantity:1}]});
  await save(a,{...config,title:'No effective saving',kind:'bundle',amount:210,enabled:true,
    components:[{id:burger,quantity:2},{id:fries,quantity:1}]});
  await role('anon');
  const active = await quote('alpha');
  assert.deepEqual(active.discounts.map(d=>[d.id,d.price,d.original,d.title]),[[fixed,75,100,'Lunch price']]);
  assert.deepEqual(active.bundles.map(b=>[b.id,b.original,b.separate,b.price,b.contents]),[[combo,240,190,130,[
    {id:burger,name:'Burger',quantity:2},{id:fries,name:'Fries',quantity:1}]]]);
  await db.exec('reset role');
  await db.query('update public.menu_items set price=80 where id=$1',[burger]);
  assert.equal((await quote('alpha')).discounts[0].price,55);
  assert.equal((await quote('alpha')).bundles[0].separate,150);
  await db.query('update public.menu_items set is_available=false where id=$1',[fries]);
  assert.deepEqual((await quote('alpha')).bundles,[]);
  await db.query('delete from public.menu_items where id=$1',[fries]);
  assert.deepEqual((await quote('alpha')).bundles,[]);
  await role('authenticated',owner);
  assert.equal(await call('public.change_menu_offer',a,fixed,'archive'),true);
  assert.equal((await quote('alpha')).discounts[0].id,percent);
  await call('public.change_menu_offer',a,percent,'disable');
  const night = await save(a,{...config,title:'Night',enabled:true,start_local:'2026-11-26T12:00',
    end_local:'2026-11-28T05:00', daily_from:'22:00',daily_until:'02:00'});
  const saved = (await call('public.owner_menu_offers',a)).find(x=>x.id===night);
  assert.equal(saved.start_local,'2026-11-26T12:00');
  await db.exec('reset role');
  const before = await snapshot('2026-11-26T16:59:00Z');
  assert.deepEqual(before.discounts,[]);
  assert.equal(new Date(before.refresh_at).toISOString(),'2026-11-26T17:00:00.000Z');
  assert.equal((await snapshot('2026-11-26T17:00:00Z')).discounts[0].id,night);
  assert.equal((await snapshot('2026-11-26T20:59:59Z')).discounts[0].id,night);
  assert.deepEqual((await snapshot('2026-11-26T21:00:00Z')).discounts,[]);
  assert.deepEqual((await snapshot('2026-11-28T00:00:00Z')).discounts,[]);
  console.log('PASS synthetic PostgreSQL: owner and tenant boundaries, validation, disabled defaults, best-price precedence, bundle savings, unavailable/deleted dishes, overnight timezone and expiry.');
} finally { await db.close(); }
