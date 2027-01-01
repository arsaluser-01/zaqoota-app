// Requires a temporary @electric-sql/pglite installation; does not connect to Supabase.
import {readFile} from 'node:fs/promises';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';
const {PGlite}=await import(pathToFileURL(process.argv[2]).href);const db=new PGlite();
const A='00000000-0000-0000-0000-000000000001',B='00000000-0000-0000-0000-000000000002',I='20000000-0000-0000-0000-000000000001',J='20000000-0000-0000-0000-000000000002',ip='a'.repeat(64);
const call=async(name,args)=>Object.values((await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')})`,args)).rows[0])[0];
try{
 await db.exec(await readFile(new URL('./traffic.fixture.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../migrations/20261112103744_traffic_ingestion.sql',import.meta.url),'utf8'));
 await db.query("insert into restaurants values($1,'a',true),($2,'b',true)",[A,B]);await db.query('insert into menu_items values($1,$2,true,false),($3,$4,true,false)',[I,A,J,B]);
 await db.exec('set role anon');await assert.rejects(()=>call('open_traffic_session',['a',crypto.randomUUID(),ip]),e=>e.code==='42501');
 await assert.rejects(()=>call('log_event',['a','menu_open',null,null]),e=>e.code==='42501');await assert.rejects(()=>call('log_menu_event',['a','menu_open',null,null]),e=>e.code==='42501');
 await db.exec('reset role;set role authenticated');await assert.rejects(()=>call('open_traffic_session',['a',crypto.randomUUID(),ip]),e=>e.code==='42501');
 await db.exec('reset role;set role service_role');const client=crypto.randomUUID();const session=await call('open_traffic_session',['a',client,ip]);assert.equal(session.status,'allowed');
 assert.equal((await call('open_traffic_session',['a',client,ip])).session_token,session.session_token);
 // The limit counts per clock minute, so the events below must not straddle two minutes.
 const left=60_000-Date.now()%60_000;if(left<15_000)await new Promise(done=>setTimeout(done,left+100));
 const event=crypto.randomUUID();const args=['a',session.session_token,ip,event,'item_view','4',I];
 assert.equal((await call('record_traffic_event',args)).status,'recorded');assert.equal((await call('record_traffic_event',args)).status,'duplicate');
 assert.equal((await call('record_traffic_event',[...args.slice(0,4),'ar_start','4',I])).status,'invalid');
 assert.equal((await call('record_traffic_event',['b',session.session_token,ip,crypto.randomUUID(),'item_view','4',J])).status,'session_expired');
 assert.equal((await call('record_traffic_event',['a',session.session_token,'b'.repeat(64),crypto.randomUUID(),'item_view','4',I])).status,'session_expired');
 assert.equal((await call('record_traffic_event',['a',session.session_token,ip,crypto.randomUUID(),'item_view','4',J])).status,'not_found');
 for(let n=1;n<30;n++)assert.equal((await call('record_traffic_event',['a',session.session_token,ip,crypto.randomUUID(),'item_view','4',I])).status,'recorded');
 assert.equal((await call('record_traffic_event',['a',session.session_token,ip,crypto.randomUUID(),'item_view','4',I])).status,'rate_limited');
 const other=await call('open_traffic_session',['a',crypto.randomUUID(),ip]);assert.equal((await call('record_traffic_event',['a',other.session_token,ip,crypto.randomUUID(),'menu_open',null,null])).status,'recorded');
 await db.exec('reset role');assert.equal(Number((await db.query('select count(*) n from menu_events')).rows[0].n),31);
 assert.equal((await db.query("select table_label from menu_events where event_type='item_view' limit 1")).rows[0].table_label,'4');
 await db.query("update zaqoota_traffic.sessions set expires_at=now()-interval '1 minute' where id=$1",[session.session_token]);await db.exec('set role service_role');
 assert.equal((await call('record_traffic_event',['a',session.session_token,ip,crypto.randomUUID(),'menu_open',null,null])).status,'session_expired');
 await db.exec('reset role');await db.query("update menu_items set is_available=false where id=$1",[I]);await db.exec('set role service_role');
 assert.equal((await call('record_traffic_event',['a',other.session_token,ip,crypto.randomUUID(),'item_view','4',I])).status,'not_found');
 await db.exec("reset role;update zaqoota_traffic.receipts set created_at=now()-interval '25 hours';select zaqoota_traffic.prune()");assert.equal(Number((await db.query('select count(*) n from zaqoota_traffic.receipts')).rows[0].n),0);
 assert.equal(Number((await db.query('select count(*) n from menu_events')).rows[0].n),31);
 console.log('PASS: migration, restricted grants, replay/payload conflict, tenant/IP/expiry binding, visibility, per-session fairness, table labels and bounded cleanup; existing event rows preserved.');
}catch(e){console.error(e.code,e.message);process.exitCode=1;}finally{await db.close();}
