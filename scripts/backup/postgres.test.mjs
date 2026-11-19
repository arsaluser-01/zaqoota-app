import test from 'node:test';
import assert from 'node:assert/strict';
import { postgresInvocation } from './postgres.mjs';
import { recoveryArchiveSelection, requireRestoreStorageReady } from './platform.mjs';

test('fixed scheduled exporter selects only the reviewed read role and cannot become a restore identity', () => {
  const env = { PGUSER:'zaqoota_backup_reader.abcdefghijklmnopqrst', PGOPTIONS:'-c role=postgres' };
  const dump = postgresInvocation('pg_dump',['--format=custom'],env);
  assert.equal(dump.args[0],'--role=supabase_read_only_user');
  assert.equal(dump.env.PGOPTIONS,'-c default_transaction_read_only=on');
  const query=postgresInvocation('psql',['-c','select current_user'],env);
  assert(query.args.at(-1).startsWith('SET ROLE supabase_read_only_user; SET default_transaction_read_only=on;'));
  assert.throws(()=>postgresInvocation('pg_restore',[],env));
  assert.throws(()=>postgresInvocation('pg_dump',[],{...env,ZAQOOTA_DOCKER_DB_CONTAINER:'supabase_db_zaqoota_recovery_target'}));
});

test('restore preflight refuses unhealthy or redirected gateways and hosted targets', async () => {
  const env = { PGHOST:'127.0.0.1', PGDATABASE:'postgres', ZAQOOTA_RESTORE_TARGET_IS_DISPOSABLE:'YES',
    ZAQOOTA_RESTORE_URL:'http://127.0.0.1:59321', ZAQOOTA_RESTORE_SERVICE_KEY:'synthetic' };
  let calls=0;
  const failed=async (url, options) => { calls++; assert.equal(url,env.ZAQOOTA_RESTORE_URL+'/storage/v1/bucket');
    assert.equal(options.redirect,'error'); assert.equal(options.method,undefined); return new Response('',{status:503}); };
  await assert.rejects(()=>requireRestoreStorageReady(env,failed),/must be healthy/);
  assert.equal(calls,1);
  await assert.rejects(()=>requireRestoreStorageReady({...env,ZAQOOTA_RESTORE_URL:'https://project.supabase.co'},failed));
  assert.equal(calls,1);
  await requireRestoreStorageReady(env,async()=>new Response('[]'));
});

test('Windows and Unix archive listings preserve platform-owned public defaults', () => {
  const lines = ['1; 1 1 SCHEMA - public postgres',
    '2; 1 1 DEFAULT ACL public DEFAULT PRIVILEGES FOR TABLES supabase_admin',
    '3; 1 1 DEFAULT ACL public DEFAULT PRIVILEGES FOR TABLES postgres',
    '4; 1 1 TABLE public restaurants postgres'];
  for (const separator of ['\n', '\r\n']) {
    assert.equal(recoveryArchiveSelection(lines.join(separator)), lines.slice(2).join('\n'));
  }
});

test('temporary CLI exports explicitly select postgres and remain read-only', () => {
  for (const PGUSER of ['cli_login_postgres', 'cli_login_postgres.project']) {
    for (const tool of ['pg_dump', 'psql']) {
      const env = { PGUSER, PGOPTIONS: '-c default_transaction_read_only=off' };
      const invocation = postgresInvocation(tool, ['--version'], env);
      assert.equal(invocation.env.PGOPTIONS, '-c role=postgres -c default_transaction_read_only=on');
      assert.equal(env.PGOPTIONS, '-c default_transaction_read_only=off');
    }
  }
});

test('temporary CLI credentials cannot be used by the restore or local fixture transport', () => {
  assert.throws(() => postgresInvocation('pg_restore', [], { PGUSER: 'cli_login_postgres' }));
  assert.throws(() => postgresInvocation('psql', [], {
    PGUSER: 'cli_login_postgres', ZAQOOTA_DOCKER_DB_CONTAINER: 'supabase_db_zaqoota_recovery_target',
  }));
  assert.equal(postgresInvocation('psql', [], { PGUSER: 'postgres', PGOPTIONS: 'unchanged' }).env.PGOPTIONS, 'unchanged');
});

test('provider read-only exports select their fixed role explicitly without postgres escalation', () => {
  for (const PGUSER of ['cli_login_supabase_read_only_user', 'cli_login_supabase_read_only_user.project']) {
    const env = { PGUSER, PGOPTIONS: '-c role=postgres -c default_transaction_read_only=off' };
    const dump = postgresInvocation('pg_dump', ['--format=custom'], env);
    assert.deepEqual(dump.args, ['--role=supabase_read_only_user', '--format=custom']);
    assert.equal(dump.env.PGOPTIONS, '-c default_transaction_read_only=on');
    const args = ['-X', '-At', '-c', 'select current_user'];
    const query = postgresInvocation('psql', args, env);
    assert.equal(query.args[0], '--quiet');
    assert.equal(query.args.at(-1), 'SET ROLE supabase_read_only_user; SET default_transaction_read_only=on; select current_user');
    assert.equal(args.at(-1), 'select current_user');
    assert.throws(() => postgresInvocation('psql', [], env));
    assert.throws(() => postgresInvocation('pg_restore', [], env));
    assert.throws(() => postgresInvocation('psql', ['-c', 'select 1'], {...env, ZAQOOTA_DOCKER_DB_CONTAINER:'supabase_db_zaqoota_recovery_target'}));
  }
});
