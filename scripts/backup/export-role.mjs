import { postgresQuery } from './postgres.mjs';
import { validateSourceDatabase } from './safety.mjs';

export const exportRole = 'zaqoota_backup_reader';
// Metadata only: never select a password hash or return table contents.
export const exportRoleAuditSql = `select json_build_object(
 'session_user',session_user,'current_user',current_user,
 'database',current_database(),'readonly',current_setting('default_transaction_read_only'),
 'role',(select row_to_json(r) from (select rolname,rolcanlogin,rolinherit,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,rolvaliduntil from pg_roles where rolname='zaqoota_backup_reader')r),
 'memberships',(select coalesce(json_agg(json_build_object('role',p.rolname,'admin',m.admin_option,'inherit',m.inherit_option,'set',m.set_option)),'[]') from pg_auth_members m join pg_roles p on p.oid=m.roleid join pg_roles r on r.oid=m.member where r.rolname='zaqoota_backup_reader'),
 'base',(select row_to_json(r) from (select rolname,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls from pg_roles where rolname='supabase_read_only_user')r),
 'base_memberships',(select coalesce(json_agg(p.rolname order by p.rolname),'[]') from pg_auth_members m join pg_roles p on p.oid=m.roleid join pg_roles r on r.oid=m.member where r.rolname='supabase_read_only_user'),
 'owned_objects',(select count(*) from pg_shdepend d join pg_roles r on r.oid=d.refobjid where d.refclassid='pg_authid'::regclass and r.rolname='zaqoota_backup_reader' and d.deptype='o'),
 'database_create',has_database_privilege('zaqoota_backup_reader',current_database(),'CREATE'),
 'creatable_schemas',(select count(*) from pg_namespace n where n.nspname in ('public','auth','storage','zaqoota_analytics','zaqoota_traffic','zaqoota_billing') and (has_schema_privilege('zaqoota_backup_reader',n.oid,'CREATE') or has_schema_privilege('supabase_read_only_user',n.oid,'CREATE'))),
 'writable_tables',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind in ('r','p','v','m','f') and n.nspname in ('public','auth','storage','zaqoota_analytics','zaqoota_traffic','zaqoota_billing') and (has_table_privilege('zaqoota_backup_reader',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE') or has_table_privilege('supabase_read_only_user',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE'))))`;

export function validateExportRoleAudit(a, { requireSession = true, now = Date.now() } = {}) {
  const r = a?.role, b = a?.base;
  if (!r || r.rolname !== exportRole || r.rolinherit !== false ||
      ['rolsuper','rolcreatedb','rolcreaterole','rolreplication','rolbypassrls'].some(k => r[k] !== false) ||
      !b || b.rolname !== 'supabase_read_only_user' || b.rolbypassrls !== true ||
      ['rolsuper','rolcreatedb','rolcreaterole','rolreplication'].some(k => b[k] !== false) ||
      JSON.stringify(a.base_memberships) !== JSON.stringify(['pg_monitor','pg_read_all_data']) ||
      a.memberships?.length !== 1 || a.memberships[0].role !== b.rolname ||
      a.memberships[0].admin !== false || a.memberships[0].inherit !== false || a.memberships[0].set !== true ||
      Number(a.owned_objects) !== 0 || Number(a.writable_tables) !== 0 ||
      a.database_create !== false || Number(a.creatable_schemas) !== 0)
    throw Error('Export identity permissions differ from the reviewed read-only profile');
  if (requireSession) {
    const remaining = Date.parse(r.rolvaliduntil) - now;
    if (!r.rolcanlogin || !Number.isFinite(remaining) || remaining < 31 * 60_000 || remaining > 30 * 86400_000 ||
        a.session_user !== exportRole || a.current_user !== b.rolname || a.database !== 'postgres' || a.readonly !== 'on')
      throw Error('Export session, expiration or selected read-only role failed verification');
  }
  return { role: exportRole, readRole: b.rolname, expiresAt: r.rolvaliduntil };
}

export async function verifyScheduledExporter(env, query = postgresQuery) {
  if (env.ZAQOOTA_EXPORT_IDENTITY_APPROVED !== 'YES' ||
      ![exportRole, exportRole + '.' + env.ZAQOOTA_SOURCE_PROJECT_REF].includes(env.PGUSER) ||
      !env.PGPASSWORD || env.SUPABASE_ACCESS_TOKEN || env.ZAQOOTA_LOCAL_FIXTURE)
    throw Error('Separately approved expiring read-only export identity required; account tokens are forbidden');
  validateSourceDatabase(env);
  return validateExportRoleAudit(JSON.parse(await query(exportRoleAuditSql, env)));
}
