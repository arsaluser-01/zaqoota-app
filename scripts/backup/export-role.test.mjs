import test from 'node:test';import assert from 'node:assert/strict';
import {exportRoleAuditSql,validateExportRoleAudit,verifyScheduledExporter}from'./export-role.mjs';
const now=Date.now();
const audit=()=>({session_user:'zaqoota_backup_reader',current_user:'supabase_read_only_user',database:'postgres',readonly:'on',owned_objects:0,writable_tables:0,database_create:false,creatable_schemas:0,
 role:{rolname:'zaqoota_backup_reader',rolcanlogin:true,rolinherit:false,rolsuper:false,rolcreatedb:false,rolcreaterole:false,rolreplication:false,rolbypassrls:false,rolvaliduntil:new Date(now+86400000).toISOString()},
 base:{rolname:'supabase_read_only_user',rolsuper:false,rolcreatedb:false,rolcreaterole:false,rolreplication:false,rolbypassrls:true},memberships:[{role:'supabase_read_only_user',admin:false,inherit:false,set:true}],base_memberships:['pg_monitor','pg_read_all_data']});
const env={ZAQOOTA_EXPORT_IDENTITY_APPROVED:'YES',ZAQOOTA_SOURCE_PROJECT_REF:'abcdefghijklmnopqrst',PGUSER:'zaqoota_backup_reader.abcdefghijklmnopqrst',PGPASSWORD:'synthetic',PGHOST:'test.pooler.supabase.com',PGDATABASE:'postgres',PGSSLMODE:'require'};
test('scheduled exporter verifies exact fixed-role metadata before capture; no credentials in query',async()=>{
 let called=false;const r=await verifyScheduledExporter(env,async(sql,e)=>{called=true;assert.equal(sql,exportRoleAuditSql);assert.equal(e,env);assert(!sql.includes('synthetic'));return JSON.stringify(audit());});assert(called);assert.equal(r.role,'zaqoota_backup_reader');
});
test('privileged logins, account tokens, wrong backend and missing approval never connect',async()=>{
 for(const patch of [{PGUSER:'postgres'},{PGUSER:'cli_login_postgres.abcdefghijklmnopqrst'},{SUPABASE_ACCESS_TOKEN:'forbidden'},{ZAQOOTA_EXPORT_IDENTITY_APPROVED:''},{PGHOST:'evil.invalid'},{PGPASSWORD:''},{ZAQOOTA_LOCAL_FIXTURE:'YES'}])await assert.rejects(()=>verifyScheduledExporter({...env,...patch},()=>{throw Error('must not connect');}));
});
test('extra grants, table writes, object ownership and inherited role privileges are rejected',()=>{
 for(const alter of [a=>a.role.rolsuper=true,a=>a.role.rolcreaterole=true,a=>a.role.rolinherit=true,a=>a.role.rolbypassrls=true,a=>a.writable_tables=1,a=>a.owned_objects=1,a=>a.creatable_schemas=1,a=>a.database_create=true,a=>a.memberships.push({role:'postgres'}),a=>a.memberships[0].admin=true,a=>a.memberships[0].inherit=true,a=>a.base_memberships.push('pg_write_all_data'),a=>a.base.rolsuper=true]){const a=audit();alter(a);assert.throws(()=>validateExportRoleAudit(a,{now}));}
});
test('expired, unbounded, near-expiry and wrong selected-role sessions fail closed',()=>{
 for(const patch of [{session_user:'postgres'},{current_user:'postgres'},{readonly:'off'},{database:'other'}])assert.throws(()=>validateExportRoleAudit({...audit(),...patch},{now}));
 for(const expiry of [null,'infinity',new Date(now-1).toISOString(),new Date(now+60000).toISOString(),new Date(now+31*86400000).toISOString()]){const a=audit();a.role.rolvaliduntil=expiry;assert.throws(()=>validateExportRoleAudit(a,{now}));}
});
test('manual recovery metadata can recognize an expired non-owning operational role without recreating it',()=>{
 const a=audit();a.role.rolcanlogin=false;a.role.rolvaliduntil=new Date(now-1).toISOString();a.session_user='cli_login_supabase_read_only_user';assert.equal(validateExportRoleAudit(a,{requireSession:false}).role,'zaqoota_backup_reader');a.owned_objects=1;assert.throws(()=>validateExportRoleAudit(a,{requireSession:false}));
});
