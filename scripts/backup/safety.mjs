import path from 'node:path';
export function sourceUrl(env){
 const url=new URL(env.ZAQOOTA_SOURCE_URL??'');
 const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&env.ZAQOOTA_LOCAL_FIXTURE==='YES';
 if(url.username||url.password||url.search||url.hash||url.pathname!=='/'||(!local&&(url.protocol!=='https:'||url.hostname!==`${env.ZAQOOTA_SOURCE_PROJECT_REF}.supabase.co`)))throw Error('Unexpected source project URL');
 return url.origin;
}
export function validateSourceDatabase(env){
 if(env.PGHOSTADDR||env.PGSERVICE||env.PGSERVICEFILE)throw Error('Hidden database connection overrides are not allowed');
 const ref=env.ZAQOOTA_SOURCE_PROJECT_REF;
 const direct=env.PGHOST===`db.${ref}.supabase.co`;
 const pooler=/^[a-z0-9.-]+\.pooler\.supabase\.com$/.test(env.PGHOST??'')&&env.PGUSER?.endsWith('.'+ref);
 const local=env.ZAQOOTA_LOCAL_FIXTURE==='YES'&&['127.0.0.1','localhost','::1'].includes(env.PGHOST);
 if(!ref||(!direct&&!pooler&&!local)||env.PGDATABASE!=='postgres'&&!local)throw Error('Database source does not match the approved project');
 if(!local&&env.PGSSLMODE!=='verify-full'&&env.PGSSLMODE!=='require')throw Error('Source database TLS is required');
}
export function validateRestoreTarget(env){
 if(env.PGHOSTADDR||env.PGSERVICE||env.PGSERVICEFILE)throw Error('Hidden database connection overrides are not allowed');
 if(env.ZAQOOTA_RESTORE_TARGET_IS_DISPOSABLE!=='YES'||!['localhost','127.0.0.1','::1'].includes(env.PGHOST)||!/^zaqoota_restore_[a-z0-9_]+$/.test(env.PGDATABASE??''))throw Error('Restore refused: use an explicitly disposable local database');
 if(env.PGUSER==='supabase_admin')throw Error('Restore refused: unexpected platform administration identity');
}
export function safeSnapshotId(id){if(!/^[0-9TZ-]+-[a-f0-9]{16}$/.test(id))throw Error('Invalid snapshot ID');return id;}
export function safeObjectHash(value){if(!/^[a-f0-9]{64}$/.test(value))throw Error('Invalid object checksum');return value;}
export function inside(root,...parts){const resolved=path.resolve(root,...parts);if(!resolved.startsWith(path.resolve(root)+path.sep))throw Error('Backup path escapes its repository');return resolved;}
export function safeStoragePath(value){if(typeof value!=='string'||!value||value.length>1024||value.split('/').some(p=>!p||p==='.'||p==='..')||/[\\\x00-\x1f\x7f]/.test(value))throw Error('Unexpected Storage object path');return value;}
