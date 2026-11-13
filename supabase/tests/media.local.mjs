// Disposable PostgreSQL only. Uses the analytics/session prerequisite, never connects to Supabase.
import {readFile} from 'node:fs/promises';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';
const{PGlite}=await import(pathToFileURL(process.argv[2]).href);const db=new PGlite();const r='00000000-0000-0000-0000-000000000001',i='20000000-0000-0000-0000-000000000001',ip='a'.repeat(64);
const call=async(n,args)=>Object.values((await db.query(`select public.${n}(${args.map((_,i)=>'$'+(i+1)).join(',')})`,args)).rows[0])[0];
try{
 for(const f of ['./traffic.fixture.sql','../migrations/20261112103744_traffic_ingestion.sql','../migrations/20261112104646_media_authorization_fairness.sql'])await db.exec(await readFile(new URL(f,import.meta.url),'utf8'));
 await db.query("insert into restaurants values($1,'a',true)",[r]);await db.query('insert into menu_items values($1,$2,true,false)',[i,r]);await db.exec('set role anon');await assert.rejects(()=>call('admit_traffic_media',['a',r,ip,'model',i]),e=>e.code==='42501');await db.exec('reset role;set role service_role');
 const sessions=[];for(let n=0;n<40;n++){const s=await call('open_traffic_session',['a',crypto.randomUUID(),ip]);sessions.push(s.session_token);for(const kind of ['model','gallery'])assert.equal((await call('admit_traffic_media',['a',s.session_token,ip,kind,i])).status,'allowed');}
 const first=sessions[0];for(let n=1;n<12;n++)assert.equal((await call('admit_traffic_media',['a',first,ip,'model',i])).status,'allowed');
 assert.equal((await call('admit_traffic_media',['a',first,ip,'model',i])).status,'rate_limited');assert.equal((await call('admit_traffic_media',['a',first,ip,'gallery',i])).status,'allowed');
 assert.equal((await call('admit_traffic_media',['a',sessions[1],ip,'model',i])).status,'allowed');
 assert.equal((await call('admit_traffic_media',['a',first,'b'.repeat(64),'gallery',i])).status,'session_expired');
 assert.equal((await call('admit_traffic_media',['a',first,ip,'gallery',crypto.randomUUID()])).status,'not_found');
 await db.exec('reset role');assert.equal(Number((await db.query('select count(*) n from menu_events')).rows[0].n),0);
 console.log('PASS: 40 clients on one simulated NAT each authorize model+gallery; endpoint/client independence, bounded per-client denial, session/IP/dish binding and service-only grants. No hosted traffic.');
}catch(e){console.error(e.code,e.message);process.exitCode=1;}finally{await db.close();}
