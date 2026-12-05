import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { capture, extract } from './backup.mjs';
import { restoreSupabase } from './platform.mjs';
import { postgresQuery } from './postgres.mjs';
import { inspectIsolatedRehearsal } from './isolated-rehearsal.mjs';

const run = process.env.FL_NONCE;
const root = process.env.FL_DATA_ROOT;
const key = randomBytes(32).toString('base64');
const origins = {source:'http://127.0.0.1:55410', target:'http://127.0.0.1:55430'};
const makeEnv = (role, id, pw) => ({
  PATH:process.env.PATH, SystemRoot:process.env.SystemRoot, USERPROFILE:process.env.USERPROFILE,
  PGHOST:'127.0.0.1', PGUSER:'postgres', PGDATABASE:'postgres', PGPASSWORD:pw,
  ZAQOOTA_REHEARSAL_RUN:run, ZAQOOTA_REHEARSAL_ROLE:role, ZAQOOTA_LOCAL_FIXTURE:'YES',
  ZAQOOTA_DOCKER_DB_CONTAINER:id, ZAQOOTA_BACKUP_KEY:key,
});
const srcKey=process.env.FL_SRC_SVC, dstKey=process.env.FL_DST_SVC;
const src={...makeEnv('source',process.env.FL_SRC_ID,process.env.FL_SRC_PW),
  ZAQOOTA_SOURCE_PROJECT_REF:'local-foodlantern-fixture', ZAQOOTA_SOURCE_URL:origins.source,
  ZAQOOTA_BACKUP_MODE:'supabase', ZAQOOTA_BACKUP_SERVICE_KEY:srcKey};
const dst={...makeEnv('target',process.env.FL_DST_ID,process.env.FL_DST_PW),
  ZAQOOTA_RESTORE_TARGET_IS_DISPOSABLE:'YES', ZAQOOTA_RESTORE_URL:origins.target,
  ZAQOOTA_RESTORE_SERVICE_KEY:dstKey};
assert.notEqual(src.ZAQOOTA_DOCKER_DB_CONTAINER,dst.ZAQOOTA_DOCKER_DB_CONTAINER);
assert.notEqual(srcKey,dstKey);
assert.notEqual(src.PGPASSWORD,dst.PGPASSWORD);
const owned = new Map([
  [origins.source, inspectIsolatedRehearsal(src, 'source')],
  [origins.target, inspectIsolatedRehearsal(dst, 'target')],
]);

globalThis.fetch = async function offlineFetch(input, opts = {}) {
  const url = new URL(input);
  const own=owned.get(url.origin);
  const method=opts.method ?? 'GET';
  const m=url.pathname.match(/^\/(storage|auth)\/v1\/([A-Za-z0-9_/%.-]+)$/);
  if (!own || url.username || url.password || url.hash || !m || !['GET','POST'].includes(method))
    throw Error('Fixture tunnel refused request outside owned services');
  if (url.search && !(m[1] === 'auth' && m[2] === 'token' && url.search === '?grant_type=password'))
    throw Error('Unexpected fixture query string');
  const servicePort = m[1]==='storage' ? 5000 : 9999;
  const target='http://127.0.0.1:'+servicePort+'/'+m[2]+url.search;
  const headers=new Headers(opts.headers);
  const args=[...own.prefix,'exec','-i',own.id,'curl','--noproxy','*','--silent','--show-error',
    '--max-time','20','--request',method,'--write-out','\n%{http_code}',target];
  for (const name of ['authorization','apikey','content-type','x-upsert']) {
    const val=headers.get(name);
    if(val!==null)args.push('--header',name+': '+val);
  }
  const body=opts.body;
  if(body!==undefined && body!==null)args.push('--data-binary','@-');
  return new Promise((resolve,reject)=>{
    const child=spawn(own.binary,args,{windowsHide:true,stdio:['pipe','pipe','pipe'],shell:false});
    const chunks=[];let bytes=0;
    const cancel=()=>child.kill();
    opts.signal?.addEventListener('abort',cancel,{once:true});
    child.stdout.on('data',chunk=>{bytes+=chunk.length;if(bytes>1024*1024)cancel();else chunks.push(chunk);});
    child.stderr.resume();
    child.stdin.on('error',()=>{});
    child.on('error',()=>reject(Error('Fixture tunnel unavailable')));
    child.on('close',code=>{
      opts.signal?.removeEventListener('abort',cancel);
      if(code!==0||bytes>1024*1024)return reject(Error('Fixture tunnel request failed'));
      const output=Buffer.concat(chunks), status=Number(output.subarray(-3).toString('ascii'));
      if(!Number.isInteger(status)||status<200||status>599)return reject(Error('Invalid local service response'));
      if(status>=300&&status<400)return reject(Error('Fixture refused redirected service request'));
      resolve(new Response([204,205,304].includes(status)?null:output.subarray(0,-4),{status}));
    });
    if(opts.signal?.aborted)cancel();
    child.stdin.end(body??undefined);
  });
};

const jsonPost=(base,route,body,svc)=>fetch(base+route,{method:'POST',
 headers:{'Content-Type':'application/json',...(svc?{Authorization:'Bearer '+svc,apikey:svc}:{})},
 body:JSON.stringify(body),redirect:'error'});
const binary=Buffer.from([0,13,10,255,129,42]);
const email='app-recovery-fixture@example.invalid', password=randomBytes(24).toString('base64url');
const storageRoute='/storage/v1/object/authenticated/models/recovery-fixture.bin';
const signIn=base=>jsonPost(base,'/auth/v1/token?grant_type=password',{email,password});
const getFile=(base,svc)=>fetch(base+storageRoute,{headers:{Authorization:'Bearer '+svc}});
let step='bootstrap fixture';
try{
 await mkdir(root,{recursive:false});
 const create=await jsonPost(origins.source,'/auth/v1/admin/users',{email,password,email_confirm:true},srcKey);
 if(!create.ok)throw Error('Fixture user creation failed: '+create.status);
 const id=(await create.json()).id;
 assert.match(id,/^[a-f0-9-]{36}$/);
 const before=await signIn(origins.source);
 assert.equal(before.status,200);
 assert.equal((await before.json()).user.id,id);
 const put=await fetch(origins.source+'/storage/v1/object/models/recovery-fixture.bin',{
  method:'POST',headers:{Authorization:'Bearer '+srcKey,'Content-Type':'application/octet-stream'},body:binary});
 assert.equal(put.status,200);
 assert.equal(await postgresQuery("select count(*) from public.restaurants where slug='recovery-only'",src),'1');
 step='encrypted capture';
 const snapshot=await capture(join(root,'repository'),src);
 assert.equal(snapshot.files,1);
 console.log('PASS: project format-2 encrypted capture');
 step='authenticated extraction';
 const unpack=join(root,'extracted');
 const manifest=await extract(join(root,'repository'),snapshot.id,unpack,src);
 assert.equal(manifest.format,2);
 assert.equal(manifest.platform.schemas.length,12);
 console.log('PASS: authenticated extraction of app, Auth and Storage sections');
 step='fresh-target restore';
 const result=await restoreSupabase(unpack,dst);
 console.log('PASS: project restore function completed');
 step='application data, account and file verification';
 assert.equal(await postgresQuery("select count(*) from public.restaurants where slug='recovery-only' and name='Synthetic recovery restaurant'",dst),'1');
 const after=await signIn(origins.target);
 assert.equal(after.status,200);
 const signed=await after.json();
 assert.equal(signed.user.id,id); assert.ok(signed.access_token);
 const restored=await getFile(origins.target,dstKey);
 assert.equal(restored.status,200);
 assert.deepEqual(Buffer.from(await restored.arrayBuffer()),binary);
 assert.equal(await postgresQuery("select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname='models_members_read_signed'",dst),'1');
 step='overwrite refusal';
 await assert.rejects(()=>restoreSupabase(unpack,dst),/freshly bootstrapped/);
 console.log('PASS: app record, original-account sign-in, identical binary file and private models policy; second restore refused');
}catch(error){
 console.error('Failed at '+step+': '+String(error.message).split('\n')[0]);
 process.exitCode=1;
}
