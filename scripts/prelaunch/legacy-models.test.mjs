import test from'node:test';import assert from'node:assert/strict';import{createHash}from'node:crypto';import{mkdtemp,rm}from'node:fs/promises';import os from'node:os';import path from'node:path';import{protectLegacy}from'./legacy-models.mjs';
const bytes=Buffer.from('synthetic legacy model'),sha=createHash('sha256').update(bytes).digest('hex');
const plan={project_ref:'abgyyzuhsupcsvroxpfs',source_bucket:'menu-assets',private_bucket:'models',files:[1,2].map(n=>({path:`uploads/model-${n}-${n}.glb`,bytes:bytes.length,sha256:sha,private_path:`legacy-quarantine/${sha}.glb`}))};
await test('dry-run can only download and does not change asset access',async()=>{const methods=[];const result=await protectLegacy(plan,{fetchImpl:async(_u,o)=>{methods.push(o.method??'GET');return new Response(bytes);}});assert.equal(result.mutations,0);assert.deepEqual(methods,['GET','GET']);});
await test('apply refuses absent approval before any network action',async()=>{let called=false;await assert.rejects(()=>protectLegacy(plan,{apply:true,fetchImpl:async()=>{called=true;}}));assert.equal(called,false);});
await test('checksum mismatch blocks all mutations',async()=>{const methods=[];await assert.rejects(()=>protectLegacy(plan,{fetchImpl:async(_u,o)=>{methods.push(o.method??'GET');return new Response('changed');}}));assert(methods.every(m=>m==='GET'));});
await test('referenced legacy file is never copied or removed',async()=>{const methods=[];await assert.rejects(()=>protectLegacy(plan,{apply:true,approval:'synthetic-test-only',serviceKey:'fake',journalPath:'unused',fetchImpl:async(u,o)=>{methods.push(o.method??'GET');return u.includes('/public/')?new Response(bytes):u.includes('/bucket/')?Response.json({public:false}):Response.json([{id:'reference'}]);}}));assert(methods.every(m=>m==='GET'));});
await test('private validation failure prevents public removal',async()=>{const dir=await mkdtemp(path.join(os.tmpdir(),'zaqoota-legacy-test-'));const methods=[];try{await assert.rejects(()=>protectLegacy(plan,{apply:true,approval:'synthetic-test-only',serviceKey:'fake',journalPath:path.join(dir,'journal.json'),fetchImpl:async(u,o)=>{methods.push(o.method??'GET');if(u.includes('/public/'))return new Response(bytes);if(u.includes('/bucket/'))return Response.json({public:false});if(u.includes('/rest/'))return Response.json([]);return new Response('invalid private bytes');}}));assert(!methods.includes('DELETE'));}finally{assert(path.resolve(dir).startsWith(path.resolve(os.tmpdir())+path.sep+'zaqoota-legacy-test-'));await rm(dir,{recursive:true,force:true});}});
await test('both private copies verify before selective public deletion',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'zaqoota-legacy-test-'));let verified=0,deleted=false;
 try{const result=await protectLegacy(plan,{apply:true,approval:'synthetic-test-only',serviceKey:'fake',journalPath:path.join(dir,'journal.json'),fetchImpl:async(u,o)=>{
  if(u.includes('/public/'))return new Response(bytes);
  if(u.includes('/bucket/'))return Response.json({public:false});
  if(u.includes('/rest/'))return Response.json([]);
  if(o.method==='DELETE'){assert.equal(verified,2);assert.deepEqual(JSON.parse(o.body).prefixes,plan.files.map(f=>f.path));deleted=true;return Response.json([]);}
  if(u.includes('/authenticated/')){verified++;return new Response(bytes);}
  throw Error('Unexpected operation');
 }});assert(deleted);assert.equal(result.anonymous_cache_verification_pending,true);
 }finally{assert(path.resolve(dir).startsWith(path.resolve(os.tmpdir())+path.sep+'zaqoota-legacy-test-'));await rm(dir,{recursive:true,force:true});}
});
