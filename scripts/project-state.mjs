import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export const requiredFiles=['AGENTS.md','PROJECT_STATE.md','README.md','docs/ai/WORK_LOG.md','docs/ai/NEXT_STEPS.md','docs/ai/DECISIONS.md','docs/ai/ENVIRONMENTS.md','docs/ai/ACCESS_GUIDE.md','docs/ai/state.json'];
export const handoffFiles=['PROJECT_STATE.md','docs/ai/WORK_LOG.md','docs/ai/NEXT_STEPS.md'];
const sha=/^[a-f0-9]{40}$/;
const timestamp=s=>typeof s==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(s)&&Number.isFinite(Date.parse(s));
export function isCodeChange(file){return /^(src\/|supabase\/|scripts\/|public\/|\.github\/workflows\/)/.test(file)||/^(package\.json|bun\.lock|vercel\.json|(?:vite|vitest|tsconfig)[^/]*\.(?:ts|js|json))$/.test(file);}
export function visibleException(body=''){
  const visible=body.replace(/<!--[\s\S]*?-->/g,'').replace(/```[\s\S]*?```/g,'');
  const match=visible.match(/^Project-State-Exception: ([^\r\n]{20,500})$/m);
  return match?.[1].trim()??null;
}
export function validateChangeCoverage(files,body=''){
  if(!files.some(isCodeChange))return [];
  if(visibleException(body))return [];
  return handoffFiles.filter(f=>!files.includes(f)).map(f=>'Code-changing PR must update '+f+' or provide a visible justified Project-State-Exception.');
}
export function stateSummary(s){return `<!-- state-summary:start -->\n- Verified state date: ${s.updatedAt}\n- Reviewed source baseline: ${s.source.commit}\n- Production release: ${s.release.status}\n- Release approval: ${s.release.approval}\n- Backup scheduling: ${s.backup.scheduling}\n<!-- state-summary:end -->`;}
export function validateState(s){
  const errors=[];const check=(ok,msg)=>{if(!ok)errors.push(msg);};
  check(s.schemaVersion===1,'Unsupported state schemaVersion.');
  check(timestamp(s.updatedAt),'updatedAt must include a valid timezone-aware timestamp.');
  check(sha.test(s.source?.commit??''),'source.commit must be a complete commit SHA.');
  check(sha.test(s.release?.candidateCommit??''),'release.candidateCommit must be a complete SHA.');
  check(['awaiting_approval','in_progress','verified','blocked'].includes(s.release?.status),'Invalid release status.');
  check(['not_granted','granted','expired'].includes(s.release?.approval),'Invalid approval status.');
  check(['inactive','active'].includes(s.backup?.scheduling),'Invalid backup scheduling status.');
  check(['verified','unverified','failed'].includes(s.backup?.recovery),'Invalid backup recovery status.');
  check(Array.isArray(s.evidence)&&s.evidence.length>0,'State requires portable evidence references.');
  const environmentIds=(s.environments??[]).map(e=>e.id);
  check(environmentIds.every(id=>typeof id==='string'&&id.length>0)&&new Set(environmentIds).size===environmentIds.length,'Environment identities must be present and unique.');
  for(const e of s.environments??[]){
    check(['production','staging','local'].includes(e.kind),'Invalid environment kind: '+e.id);
    check(timestamp(e.verifiedAt),'Environment verification requires timestamp: '+e.id);
    if(e.commit!==null)check(sha.test(e.commit??''),'Invalid environment commit: '+e.id);
    check(typeof e.evidence==='string','Missing environment evidence: '+e.id);
  }
  const db=s.environments?.find(e=>e.id==='production-supabase');
  check(Number.isInteger(db?.releaseMigrationsApplied)&&db.releaseMigrationsApplied>=0&&db.releaseMigrationsApplied<=5,'Invalid production release migration count.');
  if(s.release?.status==='awaiting_approval'){
    check(s.release.approval==='not_granted','Awaiting release cannot claim granted approval.');
    check(db?.releaseMigrationsApplied===0,'Awaiting release contradicts applied production release migrations.');
    check(!(s.environments??[]).some(e=>e.kind==='production'&&e.commit===s.release.candidateCommit),'Awaiting release contradicts serving candidate frontend.');
  }
  if(['in_progress','verified'].includes(s.release?.status))check(s.release.approval==='granted','Executing/released state requires recorded approval status.');
  if(s.release?.status==='verified'){
    check(db?.releaseMigrationsApplied===5,'Verified release requires all five production migrations.');
    check(['vercel-production','cloudflare-production'].every(id=>environmentIds.includes(id)),'Verified release requires both frontend records.');
    check((s.environments??[]).filter(e=>['vercel-production','cloudflare-production'].includes(e.id)).every(e=>e.commit===s.release.candidateCommit),'Verified release must serve candidate on both hosts.');
  }
  for(const c of s.capabilities??[]){
    check(['implemented','planned'].includes(c.source),'Invalid source capability status: '+c.id);
    for(const tier of ['local','staging','production'])check(['passed','historical','not_verified','not_deployed','failed'].includes(c[tier]),'Invalid '+tier+' capability status: '+c.id);
    check(typeof c.active==='boolean','Capability activation must be boolean: '+c.id);
    if(c.active)check(c.production==='passed','Active capability needs production evidence: '+c.id);
    check(typeof c.evidence==='string','Capability evidence missing: '+c.id);
  }
  return errors;
}
function localTarget(root,from,href){
  if(/^(https?:|mailto:|#)/i.test(href))return null;
  let value;try{value=decodeURIComponent(href.split('#')[0]);}catch{throw Error('Invalid encoded link');}
  if(!value)return null;
  const target=path.resolve(path.dirname(path.join(root,from)),value);
  if(!target.startsWith(path.resolve(root)+path.sep)||/^[a-z]+:/i.test(value)||value.startsWith('/')||value.includes('\\'))throw Error('Link must stay within repository: '+href);
  return target;
}
export async function checkRepository(root){
  const errors=[];
  for(const f of requiredFiles)try{await fs.access(path.join(root,f));}catch{errors.push('Missing required file: '+f);}
  let state;try{state=JSON.parse(await fs.readFile(path.join(root,'docs/ai/state.json'),'utf8'));errors.push(...validateState(state));}catch{errors.push('State JSON cannot be read/parsed.');}
  if(state){
    for(const ref of [...(state.evidence??[]),...(state.environments??[]).map(e=>e.evidence),...(state.capabilities??[]).map(c=>c.evidence)]){
      if(typeof ref!=='string'||!ref.startsWith('docs/ai/evidence/')){errors.push('Evidence must be a portable docs/ai/evidence file.');continue;}
      try{const target=localTarget(root,'README.md',ref);await fs.access(target);}catch{errors.push('Missing or unsafe evidence: '+ref);}
    }
    try{const text=(await fs.readFile(path.join(root,'PROJECT_STATE.md'),'utf8')).replace(/\r\n/g,'\n');if(!text.includes(stateSummary(state)))errors.push('PROJECT_STATE summary differs from state.json; run node scripts/project-state.mjs render.');}catch{}
  }
  const docs=requiredFiles.filter(f=>f.endsWith('.md'));
  async function aiDocs(dir){try{for(const e of await fs.readdir(path.join(root,dir),{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())await aiDocs(p);else if(p.endsWith('.md')&&!docs.includes(p))docs.push(p);}}catch{}}
  await aiDocs('docs/ai');
  for(const f of docs){
    let text;try{text=await fs.readFile(path.join(root,f),'utf8');}catch{continue;}
    for(const m of text.matchAll(/\[[^\]]*\]\(([^\s)]+)\)/g)){
      try{const target=localTarget(root,f,m[1]);if(target)await fs.access(target);}catch{errors.push('Missing or unsafe internal link in '+f+': '+m[1]);}
    }
  }
  return errors;
}
export function changedFiles(root,base){
  if(!sha.test(base??''))throw Error('Comparison base must be a full Git SHA.');
  const ancestor=execFileSync('git',['merge-base',base,'HEAD'],{cwd:root,encoding:'utf8'}).trim();
  return execFileSync('git',['diff','--name-only','-z',ancestor,'HEAD'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
}
async function main(){
  const root=process.cwd(),command=process.argv[2]??'check';
  if(command==='render'){
    const s=JSON.parse(await fs.readFile('docs/ai/state.json','utf8'));const errors=validateState(s);if(errors.length)throw Error(errors.join('\n'));
    const file='PROJECT_STATE.md',text=await fs.readFile(file,'utf8'),summary=stateSummary(s);
    const next=text.includes('<!-- state-summary:start -->')?text.replace(/<!-- state-summary:start -->[\s\S]*?<!-- state-summary:end -->/,summary):text.replace(/\n/,'\n\n'+summary+'\n');await fs.writeFile(file,next);return;
  }
  if(command!=='check')throw Error('Use check or render.');
  const errors=await checkRepository(root);let event={};if(process.env.GITHUB_EVENT_PATH)event=JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH,'utf8'));
  const base=process.env.PROJECT_STATE_BASE_SHA??event.pull_request?.base?.sha;
  if(base){const files=changedFiles(root,base);errors.push(...validateChangeCoverage(files,event.pull_request?.body??''));if(files.some(isCodeChange)&&visibleException(event.pull_request?.body))console.log('Visible project-state exception detected; maintainers must review its justification.');}
  if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}else console.log('Project-state files, evidence, links, structured claims and applicable handoff coverage passed.');
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===path.resolve(process.argv[1]))main().catch(()=>{console.error('Project-state validation failed; check required files, state data and comparison base.');process.exitCode=1;});
