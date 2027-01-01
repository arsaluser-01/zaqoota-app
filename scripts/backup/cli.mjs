import {writeFile,mkdir} from 'node:fs/promises';import {randomBytes} from 'node:crypto';import path from 'node:path';
import {capture,extract,restoreDatabase} from './backup.mjs';
import {restoreSupabase} from './platform.mjs';
import {captureVerified} from './verified.mjs';
import {runBackup,backupHealth,notifyBackup} from './operations.mjs';
const[action,...args]=process.argv.slice(2);
try{
 if(action==='keygen'){const out=path.resolve(args[0]??'.backups/keys/recovery.key');await mkdir(path.dirname(out),{recursive:true,mode:0o700});await writeFile(out,randomBytes(32).toString('base64')+'\n',{flag:'wx',mode:0o600});console.log('Recovery key created. Keep a second secure copy outside this computer; never commit or upload it with the backup repository.');}
 else if(action==='capture'){const result=await capture(path.resolve(args[0]??'.backups/repository'));console.log(JSON.stringify(result));}
 else if(action==='capture-supabase'){console.log(JSON.stringify(await runBackup(path.resolve(args[0]??'.backups/repository'))));}
 else if(action==='capture-verified'){if(args.length!==1)throw Error('capture-verified requires the backup folder');console.log(JSON.stringify(await captureVerified(path.resolve(args[0])),null,2));}
 else if(action==='health'){console.log(JSON.stringify(await backupHealth(path.resolve(args[0]??'.backups/repository'),Number(args[1]??26))));}
 else if(action==='notify'){console.log(JSON.stringify(await notifyBackup(args[0])));}
 else if(action==='extract'){if(args.length!==3)throw Error('extract requires repository, snapshot ID and a NEW private destination');const m=await extract(path.resolve(args[0]),args[1],path.resolve(args[2]));console.log(JSON.stringify({snapshot:m.id,verified_objects:m.objects.length,database_restored:false,storage_service_restored:false}));}
 else if(action==='restore-local-database'){if(args.length!==1)throw Error('restore-local-database requires the previously verified archive path');await restoreDatabase(path.resolve(args[0]));console.log('Disposable local database archive restored; verify platform services and Storage separately.');}
 else if(action==='restore-supabase-local'){if(args.length!==1)throw Error('Provide the authenticated extracted snapshot directory');console.log(JSON.stringify(await restoreSupabase(path.resolve(args[0]))));}
 else throw Error('Use keygen, capture-supabase, capture-verified, health, extract, restore-supabase-local or the legacy standalone commands. No remote restore command exists.');
}catch(error){console.error(error.message);process.exitCode=1;}
