import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectIsolatedRehearsal, usesIsolatedRehearsal } from './isolated-rehearsal.mjs';
const id = '4'.repeat(64), nonce = '2'.repeat(20), now = 1_900_000_000_000;
const env = { ZAQOOTA_DOCKER_DB_CONTAINER: id, ZAQOOTA_REHEARSAL_RUN: nonce,
  ZAQOOTA_REHEARSAL_ROLE: 'target', ZAQOOTA_LOCAL_FIXTURE: 'YES',
  PGHOST: '127.0.0.1', PGUSER: 'postgres', PGDATABASE: 'postgres' };
const values = [id, '/flqa-proof-'+nonce+'-target-db', new Date(now-1000).toISOString(),
  'public.ecr.aws/supabase/postgres:17.11.0.011', 'flqa-proof-'+nonce, true,
  'none', true, false, {}, null, [], {'/var/lib/postgresql/data':'rw'}];
const response = rows => () => ({ status: 0, stdout: rows.map(i => JSON.stringify(i)).join('\n') });
test('valid candidate uses only the explicit local Docker endpoint and immutable ID', () => {
 const verified = inspectIsolatedRehearsal(env, 'target', (bin, args, options) => {
   assert.equal(bin, 'docker'); assert.deepEqual(args.slice(0,5),
     ['--host','npipe:////./pipe/dockerDesktopLinuxEngine','inspect','--type','container']);
   assert.equal(args.at(-1), id); assert.equal(options.shell, false);
   return response(values)();
 }, now);
 assert.equal(verified.id, id);
});
test('invalid inputs never start a docker inspection', () => {
 for (const patch of [
    { PGHOST: 'staging.invalid' }, { PGHOSTADDR:'1.2.3.4' }, { PGSERVICE: 'named-service' },
    { PGUSER:'supabase_admin' }, { ZAQOOTA_DOCKER: 'other' },
    { ZAQOOTA_DOCKER_DB_CONTAINER: 'supabase_db_zaqoota_recovery_target' },
    { ZAQOOTA_REHEARSAL_ROLE:'source' }, { ZAQOOTA_REHEARSAL_RUN: undefined }
 ]) assert.throws(() => inspectIsolatedRehearsal({...env,...patch},'target', () => assert.fail('must not inspect'),now), /Unapproved/);
 assert.equal(usesIsolatedRehearsal({}), false);
 assert.equal(usesIsolatedRehearsal({ZAQOOTA_REHEARSAL_RUN:''}),true);
});
test('unowned, reused, externally reachable and high privilege targets are refused', () => {
 for (const [index,value] of [
   [0,'5'.repeat(64)], [1,'/flqa-proof-'+nonce+'-source-db'], [2,new Date(now-100*60*1000).toISOString()],
   [3,'postgres:latest'], [4,'other-run'], [5,false], [6,'host'], [7,false], [8,true],
   [9,{'5432/tcp':[{'HostIp':'0.0.0.0'}]}], [10,['C:/foo:/tmp']], [11,[{Type:'bind'}]], [12,{}]
 ]) {
   const altered=[...values]; altered[index]=value;
   assert.throws(() => inspectIsolatedRehearsal(env, 'target', response(altered), now), /Unapproved/);
 }
 assert.throws(() => inspectIsolatedRehearsal(env, 'target',()=>({status:1}),now), /Unapproved/);
});
