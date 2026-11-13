import {fileURLToPath} from 'node:url';
import path from 'node:path';
const productionRef='abgyyzuhsupcsvroxpfs';
const stagingRef='xhmjsqpegnmexqasjuvr';
export const protectedBranches=['fix/backup-restore-readiness','feature/admin-portal-foundation','feature/admin-subscriptions','fix/admin-navigation','feature/admin-operations-upgrade','fix/mfa-password-recovery'];
function jwt(value){try{return JSON.parse(Buffer.from(value.split('.')[1],'base64url').toString());}catch{return null;}}
export function previewBuild(env){return env.ZAQOOTA_BUILD_TARGET==='preview'||env.VERCEL_ENV==='preview'||env.CF_PAGES==='1'&&env.CF_PAGES_BRANCH!=='production';}
export function validateBuildEnvironment(env){
 const branch=env.VERCEL_GIT_COMMIT_REF??env.CF_PAGES_BRANCH;
 if(env.VERCEL_ENV==='production'&&protectedBranches.includes(branch))throw Error('Protected review branches cannot build a production deployment.');
 for(const[name,value]of Object.entries(env).filter(([n])=>n.startsWith('VITE_'))){
  if(/secret|password|service.?role|private/i.test(name)||String(value).startsWith('sb_secret_')||['service_role','authenticated'].includes(jwt(String(value))?.role))throw Error('Privileged credentials are forbidden in browser build variables.');
 }
 if(!previewBuild(env))return;
 let url;try{url=new URL(env.VITE_SUPABASE_URL);}catch{throw Error('Preview requires an explicit isolated staging backend.');}
 if(url.origin!==`https://${stagingRef}.supabase.co`||url.pathname!=='/'||url.search||url.hash||url.username||url.password)throw Error('Preview backend must be the isolated staging project.');
 const key=env.VITE_SUPABASE_ANON_KEY??'',claims=jwt(key);
 if(!key.startsWith('sb_publishable_')&&!(claims?.role==='anon'&&claims?.ref===stagingRef))throw Error('Preview requires a staging public key.');
}
export function validateBrowserOutput(contents,env){
 for(const source of contents){
  if(previewBuild(env)&&source.includes(productionRef))throw Error('Preview output contains the production backend reference.');
  if(/sb_secret_[A-Za-z0-9_-]{20,}/.test(source))throw Error('Browser output contains a privileged credential.');
  for(const token of source.matchAll(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g))if(['service_role','authenticated'].includes(jwt(token[0])?.role))throw Error('Browser output contains a privileged token.');
 }
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===path.resolve(process.argv[1])){
 try{
  const {loadEnv}=await import('vite');const env={...loadEnv('production',process.cwd(),'VITE_'),...process.env};validateBuildEnvironment(env);
  if(process.argv[2]==='output'){
   const fs=await import('node:fs/promises');const contents=[];async function walk(dir){for(const f of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.isDirectory())await walk(p);else if(/\.(js|html)$/.test(f.name))contents.push(await fs.readFile(p,'utf8'));}}await walk('dist');validateBrowserOutput(contents,env);
  }
  console.log('Browser build safety checks passed.');
 }catch{console.error('Build blocked: unsafe preview/backend or browser credential configuration. No values disclosed.');process.exitCode=1;}
}

