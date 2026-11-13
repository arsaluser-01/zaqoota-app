import {readFile,writeFile,mkdir} from 'node:fs/promises';import{createHash}from'node:crypto';import path from'node:path';import{pathToFileURL}from'node:url';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function protectLegacy(plan,{apply=false,approval,serviceKey,fetchImpl=fetch,journalPath}={}){
 if(plan.project_ref!=='abgyyzuhsupcsvroxpfs'||plan.source_bucket!=='menu-assets'||plan.private_bucket!=='models'||plan.files?.length!==2)throw Error('Unexpected protection scope');
 for(const f of plan.files)if(!/^uploads\/model-[0-9]+-[0-9]+\.glb$/.test(f.path)||!Number.isSafeInteger(f.bytes)||f.bytes<1||f.bytes>10*1024*1024||!/^[a-f0-9]{64}$/.test(f.sha256)||f.private_path!==`legacy-quarantine/${f.sha256}.glb`)throw Error('Invalid pinned file manifest');
 if(apply&&(!approval||!serviceKey||!journalPath))throw Error('Apply refused: separate recorded access-change approval, server credential and NEW journal path required');
 const base=`https://${plan.project_ref}.supabase.co`;
 const auth={Authorization:`Bearer ${serviceKey}`,apikey:serviceKey};
 const privateRequest=(route,options={})=>fetchImpl(base+route,{...options,headers:{...auth,...options.headers},redirect:'error'});
 const publicCopies=[];
 for(const f of plan.files){const response=await fetchImpl(base+'/storage/v1/object/public/menu-assets/'+f.path,{redirect:'error',cache:'no-store'});if(!response.ok)throw Error('Public source is missing; inspect before proceeding');const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length!==f.bytes||digest(bytes)!==f.sha256)throw Error('Source bytes differ from pinned backup; abort');publicCopies.push({file:f,bytes});}
 if(!apply)return{mode:'dry-run',verified_public_files:publicCopies.length,bytes:publicCopies.reduce((n,x)=>n+x.bytes.length,0),mutations:0,references_rechecked:false};
 const bucket=await privateRequest('/storage/v1/bucket/models');if(!bucket.ok||(await bucket.json()).public!==false)throw Error('Destination bucket must already exist and be private');
 // No blanket bucket privacy change and no guesses about restaurant/dish ownership.
 for(const{file}of publicCopies){const name=file.path.split('/').at(-1);
  for(const[table,columns]of[['models',['glb_path','usdz_path']],['menu_items',['poster_path']],['restaurants',['logo_path','cover_path']],['promotions',['image_path']]]){
   const filters=columns.map(c=>`${c}.like.*${name}*`).join(',');const r=await privateRequest(`/rest/v1/${table}?select=id&or=${encodeURIComponent('('+filters+')')}&limit=1`);if(!r.ok)throw Error('Reference lookup failed; abort');if((await r.json()).length)throw Error('Current database reference exists; do not change access');
  }
 }
 const journal={approval,project_ref:plan.project_ref,started_at:new Date().toISOString(),source_bucket:plan.source_bucket,private_bucket:plan.private_bucket,files:plan.files,copied_and_verified:[],public_removal_requested:false,complete:false};
 await mkdir(path.dirname(journalPath),{recursive:true,mode:0o700});await writeFile(journalPath,JSON.stringify(journal,null,2),{flag:'wx',mode:0o600});
 const save=()=>writeFile(journalPath,JSON.stringify(journal,null,2),{mode:0o600});
 // Every private copy must verify BEFORE either public source is removed.
 for(const{file,bytes}of publicCopies){
  const route='/storage/v1/object/authenticated/models/'+file.private_path;
  let r=await privateRequest(route);
  if(r.status===400||r.status===404){const upload=await privateRequest('/storage/v1/object/models/'+file.private_path,{method:'POST',headers:{'Content-Type':'model/gltf-binary','x-upsert':'false'},body:bytes});if(!upload.ok)throw Error('Private copy failed; public files were not removed');r=await privateRequest(route);}
  if(!r.ok||digest(Buffer.from(await r.arrayBuffer()))!==file.sha256)throw Error('Private copy verification failed; public files were not removed');
  journal.copied_and_verified.push(file.path);await save();
 }
 journal.public_removal_requested=true;await save();
 const removed=await privateRequest('/storage/v1/object/menu-assets',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefixes:plan.files.map(f=>f.path)})});
 if(!removed.ok)throw Error('Public removal failed or was partial; preserve journal and inspect both copies');
 journal.complete=true;await save();return{mode:'applied',private_copies_verified:2,public_removal_requested:true,journal:journalPath,anonymous_cache_verification_pending:true};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 try{const plan=JSON.parse(await readFile(new URL('../../docs/prelaunch/legacy-glbs.json',import.meta.url),'utf8'));const result=await protectLegacy(plan,{apply:process.argv.includes('--apply'),approval:process.env.ZAQOOTA_LEGACY_CHANGE_APPROVAL,serviceKey:process.env.ZAQOOTA_BACKUP_SERVICE_KEY,journalPath:process.env.ZAQOOTA_LEGACY_JOURNAL});console.log(JSON.stringify(result));}catch(error){console.error(error.message);process.exitCode=1;}
}
