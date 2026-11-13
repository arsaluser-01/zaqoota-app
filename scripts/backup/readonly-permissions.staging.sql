-- Synthetic staging/disposable database ONLY. Every object and grant rolls back.
-- Never execute against production. No existing application records are changed.
begin;
create schema zaqoota_backup_permission_probe;
create role zaqoota_backup_permission_probe nologin inherit;
grant zaqoota_backup_permission_probe to current_user with set true;
grant pg_read_all_data to zaqoota_backup_permission_probe;
create table zaqoota_backup_permission_probe.records(id integer primary key, value text);
insert into zaqoota_backup_permission_probe.records values(1,'synthetic');
create table zaqoota_backup_permission_probe.rls_records(id integer primary key);
insert into zaqoota_backup_permission_probe.rls_records values(1);
alter table zaqoota_backup_permission_probe.rls_records enable row level security;
create function zaqoota_backup_permission_probe.callable_writer() returns void
language sql security definer set search_path='' as $$
 insert into zaqoota_backup_permission_probe.records values(2,'synthetic definer write');
$$;
create temp table backup_permission_results(check_name text, passed boolean) on commit drop;
grant insert,select on backup_permission_results to zaqoota_backup_permission_probe;
set local role zaqoota_backup_permission_probe;
insert into backup_permission_results select 'read_non_rls',count(*)=1 from zaqoota_backup_permission_probe.records;
insert into backup_permission_results select 'rls_rows_incomplete',count(*)=0 from zaqoota_backup_permission_probe.rls_records;
do $$begin
 begin insert into zaqoota_backup_permission_probe.records values(3,'denied'); raise exception 'INSERT unexpectedly allowed'; exception when insufficient_privilege then insert into backup_permission_results values('direct_insert_denied',true); end;
 begin update zaqoota_backup_permission_probe.records set value='denied'; raise exception 'UPDATE unexpectedly allowed'; exception when insufficient_privilege then insert into backup_permission_results values('direct_update_denied',true); end;
 begin delete from zaqoota_backup_permission_probe.records; raise exception 'DELETE unexpectedly allowed'; exception when insufficient_privilege then insert into backup_permission_results values('direct_delete_denied',true); end;
 begin create table zaqoota_backup_permission_probe.denied_ddl(id int); raise exception 'DDL unexpectedly allowed'; exception when insufficient_privilege then insert into backup_permission_results values('ddl_denied',true); end;
end $$;
-- MCP's original session_user is postgres, so SET ROLE postgres would test the
-- administrator session, not the probe login. Inspect membership honestly;
-- actual login/expiry/escalation checks belong in the disposable psql runner.
insert into backup_permission_results select 'no_postgres_membership',not pg_has_role(current_user,'postgres','SET');
select zaqoota_backup_permission_probe.callable_writer();
insert into backup_permission_results select 'security_definer_write_possible',count(*)=2 from zaqoota_backup_permission_probe.records;
reset role;
select jsonb_object_agg(check_name,passed) as permission_evidence from backup_permission_results;
rollback;
