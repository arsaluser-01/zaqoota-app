import {mkdir,readFile,writeFile,rename,unlink,access} from 'node:fs/promises';
import {createReadStream} from 'node:fs';import {Readable} from 'node:stream';import {spawn} from 'node:child_process';import {randomBytes,createHmac} from 'node:crypto';import path from 'node:path';
import {encrypt,decrypt,keyFromEnvironment,verifyArchive} from './crypto.mjs';import {validateSourceDatabase,validateRestoreTarget,safeSnapshotId,safeObjectHash,inside} from './safety.mjs';import {storageSource,inventoryFingerprint} from './storage.mjs';
import {postgresProcess} from './postgres.mjs';
import {applicationArchiveOptions,capturePlatform,readApplicationSchemas} from './platform.mjs';
export async function command(binary,args,env=process.env){return new Promise((resolve,reject)=>{const child=spawn(binary,args,{env,stdio:['ignore','pipe','pipe'],shell:false});let output='',diagnostics='';child.stdout.on('data',b=>{output+=b;if(output.length>1024*1024){child.kill();reject(Error('Command output exceeded safety bound'));}});child.stderr.on('data',b=>{diagnostics+=b;if(diagnostics.length>65536)diagnostics=diagnostics.slice(-65536);});child.on('error',()=>reject(Error(binary+' is not available')));child.on('close',code=>code===0?resolve(output):reject(Error(binary+' failed; inspect locally without publishing credential-bearing diagnostics')));});}
async function loadManifest(repo,id,key){safeSnapshotId(id);const temp=inside(repo,'snapshots',id+'.read-'+randomBytes(8).toString('hex'));try{await decrypt(inside(repo,'snapshots',id+'.manifest.enc'),temp,key,'manifest:'+id);return JSON.parse(await readFile(temp,'utf8'));}finally{await unlink(temp).catch(()=>{});}}
export async function snapshotMetadata(repo,env=process.env){
 const key=await keyFromEnvironment(env);
 try{
  const id=(await readFile(path.join(repo,'LATEST'),'utf8')).trim();
  const manifest=await loadManifest(repo,id,key);
  if(manifest?.id!==id)throw Error('Snapshot manifest does not match its recovery pointer');
  if(env.ZAQOOTA_SOURCE_PROJECT_REF&&manifest.project_ref!==env.ZAQOOTA_SOURCE_PROJECT_REF)
   throw Error('Backup repository belongs to another project');
  return manifest;
 }finally{key.fill(0);}
}
export async function capture(repo,env=process.env){
 validateSourceDatabase(env);
 const platformMode=env.ZAQOOTA_BACKUP_MODE==='supabase';
 const appSchemas=platformMode?await readApplicationSchemas(env):undefined;
 const source=storageSource(env),key=await keyFromEnvironment(env);await mkdir(inside(repo,'objects'),{recursive:true,mode:0o700});await mkdir(inside(repo,'snapshots'),{recursive:true,mode:0o700});
 const id=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomBytes(8).toString('hex');let previous=[];try{const prior=(await readFile(path.join(repo,'LATEST'),'utf8')).trim();const manifest=await loadManifest(repo,prior,key);if(manifest.project_ref!==env.ZAQOOTA_SOURCE_PROJECT_REF)throw Error('Backup repository belongs to another project');previous=manifest.objects;}catch(error){if(error.code!=='ENOENT')throw error;}
 const inventory=await source.inventory(),objects=[];
 const maxSource=Number(env.ZAQOOTA_BACKUP_MAX_SOURCE_BYTES??2000000000);
 const sourceBytes=inventory.files.reduce((n,f)=>{const size=Number(f.metadata?.size);if(!Number.isSafeInteger(size)||size<0)throw Error('Object size is unavailable; inspect inventory before backup');return n+size;},0);
 if(!Number.isSafeInteger(maxSource)||maxSource<1||sourceBytes>maxSource)throw Error('Source inventory exceeds the approved backup size budget');
 for(const file of inventory.files){
  const fingerprint=JSON.stringify([file.metadata?.eTag??null,file.updated_at??null,file.metadata?.size??null]);
  const old=previous.find(x=>x.bucket===file.bucket&&x.name===file.name&&x.fingerprint===fingerprint&&file.updated_at);
  if(old){safeObjectHash(old.sha256);try{await verifyArchive(inside(repo,'objects',old.sha256+'.enc'),key,'storage-object-v1',old.sha256);objects.push(old);continue;}catch{}}
  const response=await source.download(file.bucket,file.name);const temp=inside(repo,'objects','.capture-'+randomBytes(8).toString('hex'));
  const result=await encrypt(Readable.fromWeb(response.body),temp,key,'storage-object-v1');
  if(file.metadata?.size!=null&&Number(file.metadata.size)!==result.bytes){await unlink(temp);throw Error('Source file changed or download was truncated; retry a fresh snapshot');}
  const final=inside(repo,'objects',result.sha256+'.enc');
  try{await access(final);await verifyArchive(final,key,'storage-object-v1',result.sha256);await unlink(temp);}catch(error){if(error.code!=='ENOENT'){await unlink(temp).catch(()=>{});throw error;}await rename(temp,final);}
  objects.push({...file,...result,fingerprint});
 }
 // PGOPTIONS forces source sessions read-only. No dump password or DSN is passed on the command line.
 const args=['--format=custom','--no-owner',...(appSchemas?applicationArchiveOptions(appSchemas):[])];
 const child=postgresProcess('pg_dump',args,{...env,PGAPPNAME:'zaqoota-readonly-backup',PGOPTIONS:'-c default_transaction_read_only=on'});child.stdin.end();
 let processError;child.stderr.resume();const finished=new Promise((resolve,reject)=>{child.on('error',()=>reject(Error('pg_dump is unavailable')));child.on('close',code=>code===0?resolve():reject(Error('pg_dump failed; no source changes made')));});finished.catch(e=>{processError=e;});
 let database;try{database=await encrypt(child.stdout,inside(repo,'snapshots',id+'.db.enc'),key,'database:'+id);await finished;}catch(error){child.kill();await unlink(inside(repo,'snapshots',id+'.db.enc')).catch(()=>{});throw processError??error;}
 const platform=appSchemas?await capturePlatform(repo,id,key,env,appSchemas):undefined;
 if(appSchemas&&JSON.stringify(appSchemas)!==JSON.stringify(await readApplicationSchemas(env)))
  throw Error('Application schemas changed during capture; snapshot not promoted');
 if(inventoryFingerprint(inventory)!==inventoryFingerprint(await source.inventory()))throw Error('Storage versions changed during capture; snapshot not promoted');
 const manifest={format:platformMode?2:1,backup_kind:platformMode?'supabase':'database',platform,id,project_ref:env.ZAQOOTA_SOURCE_PROJECT_REF,captured_at:new Date().toISOString(),database,objects,buckets:inventory.buckets,consistency:'Database dump is transaction-consistent; Auth and Storage exports require a quiet edit window. Before/after Storage version inventories matched.'};
 await encrypt(Readable.from([JSON.stringify(manifest)]),inside(repo,'snapshots',id+'.manifest.enc'),key,'manifest:'+id);
 await writeFile(path.join(repo,'LATEST.new'),id,{mode:0o600});await rename(path.join(repo,'LATEST.new'),path.join(repo,'LATEST'));key.fill(0);return{id,files:objects.length,bytes:objects.reduce((s,x)=>s+x.bytes,0)};
}
/** Offline extraction is useful for checks; it is not proof of a restored Supabase service. */
export async function extract(repo,id,destination,env=process.env){
 safeSnapshotId(id);const key=await keyFromEnvironment(env);const manifest=await loadManifest(repo,id,key);
 if(![1,2].includes(manifest.format)||manifest.id!==id||!Array.isArray(manifest.objects))throw Error('Unsupported snapshot manifest');
 await mkdir(destination,{recursive:false,mode:0o700});await mkdir(inside(destination,'storage'),{mode:0o700});
 await decrypt(inside(repo,'snapshots',id+'.db.enc'),inside(destination,'database.dump'),key,'database:'+id,manifest.database.sha256);
 const done=new Set();for(const object of manifest.objects){safeObjectHash(object.sha256);if(done.has(object.sha256))continue;await decrypt(inside(repo,'objects',object.sha256+'.enc'),inside(destination,'storage',object.sha256+'.bin'),key,'storage-object-v1',object.sha256);done.add(object.sha256);}
 if(manifest.format===2)await decrypt(inside(repo,'snapshots',id+'.auth.enc'),inside(destination,'auth.dump'),key,'auth:'+id,manifest.platform.archives.auth.sha256);
 const json=JSON.stringify(manifest,null,2);await writeFile(inside(destination,'restore-map.json'),json,{mode:0o600});
 if(manifest.format===2)await writeFile(inside(destination,'restore-map.mac'),createHmac('sha256',key).update('zaqoota-restore-map-v2\0'+json).digest('hex'),{mode:0o600});
 key.fill(0);return manifest;
}
export async function restoreDatabase(archive,env=process.env){
 validateRestoreTarget(env);
 const count=await command(env.ZAQOOTA_PSQL??'psql',['-X','-At','-c',"select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind in ('r','p','v','m') and n.nspname not in ('pg_catalog','information_schema') and n.nspname not like 'pg_toast%'"],env);
 if(count.trim()!=='0')throw Error('Restore refused: target database is not empty');
 // Deliberately no --clean or source-project restore capability.
 await command(env.ZAQOOTA_PG_RESTORE??'pg_restore',['--exit-on-error','--no-owner','--dbname',env.PGDATABASE,archive],env);
}
