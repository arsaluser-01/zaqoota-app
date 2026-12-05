import { spawn } from 'node:child_process';
import { inspectIsolatedRehearsal, usesIsolatedRehearsal } from './isolated-rehearsal.mjs';
/** Container transport is restricted to the two disposable rehearsal stacks. Never a hosted DB. */
export function postgresInvocation(tool, args, env = process.env) {
  // The provider's narrower temporary role can read RLS-protected recovery data
  // without postgres membership. Poolers may ignore startup role parameters,
  // so select this fixed role explicitly using each tool's supported interface.
  if (/^cli_login_supabase_read_only_user(?:\.[a-z0-9]+)?$/.test(env.PGUSER ?? '')) {
    if (env.ZAQOOTA_DOCKER_DB_CONTAINER || !['pg_dump', 'psql'].includes(tool))
      throw Error('Temporary read-only login is supported only for source exports');
    env = { ...env, PGOPTIONS: '-c default_transaction_read_only=on' };
    if (tool === 'pg_dump') args = ['--role=supabase_read_only_user', ...args];
    else {
      const index = args.indexOf('-c');
      if (index < 0 || typeof args[index + 1] !== 'string')
        throw Error('Read-only metadata query must supply explicit SQL');
      args = [...args];
      args[index + 1] = 'SET ROLE supabase_read_only_user; SET default_transaction_read_only=on; ' + args[index + 1];
      args.unshift('--quiet');
    }
  }
  // Supabase's temporary CLI login is a member of postgres, but must explicitly
  // select that role for complete RLS-protected exports. Never accept arbitrary roles.
  if (/^cli_login_postgres(?:\.[a-z0-9]+)?$/.test(env.PGUSER ?? '')) {
    if (env.ZAQOOTA_DOCKER_DB_CONTAINER || !['pg_dump', 'psql'].includes(tool))
      throw Error('Temporary CLI login is supported only for source exports');
    env = { ...env, PGOPTIONS: '-c role=postgres -c default_transaction_read_only=on' };
  }
  const isolated = usesIsolatedRehearsal(env) ? inspectIsolatedRehearsal(env) : null;
  const container = isolated?.id ?? env.ZAQOOTA_DOCKER_DB_CONTAINER;
  if (container) {
    if (
      env.ZAQOOTA_LOCAL_FIXTURE !== 'YES' ||
      (!isolated && !/^supabase_db_zaqoota_recovery_(source|target)$/.test(container)) ||
      !['localhost', '127.0.0.1'].includes(env.PGHOST)
    )
      throw Error('Unapproved local PostgreSQL container');
    return {
      binary: isolated?.binary ?? env.ZAQOOTA_DOCKER ?? 'docker',
      args: [
        ...(isolated?.prefix ?? []),
        'exec',
        '-i',
        '--env',
        'PGPASSWORD',
        '--env',
        'PGOPTIONS',
        '--env',
        'PGHOST=127.0.0.1',
        '--env',
        'PGPORT=5432',
        '--env',
        `PGUSER=${env.PGUSER ?? 'postgres'}`,
        '--env',
        `PGDATABASE=${env.PGDATABASE ?? 'postgres'}`,
        container,
        tool,
        ...args,
      ],
      env,
    };
  }
  return { binary: env['ZAQOOTA_' + tool.toUpperCase()] ?? tool, args, env };
}
export function postgresProcess(tool, args, env) {
  const p = postgresInvocation(tool, args, env);
  return spawn(p.binary, p.args, { env: p.env, stdio: ['pipe', 'pipe', 'pipe'], shell: false });
}
export async function postgresQuery(sql, env) {
  const child = postgresProcess('psql', ['-X', '-At', '--set', 'ON_ERROR_STOP=1', '-c', sql], env);
  let out = '';
  child.stdin.end();
  child.stderr.resume();
  child.stdout.on('data', (b) => {
    out += b;
    if (out.length > 5_000_000) child.kill();
  });
  await processFinished(child, 'Database query');
  if (out.length > 5_000_000) throw Error('Database metadata exceeds safety bound');
  return out.trim();
}
export function processFinished(child, phase) {
  return new Promise((resolve, reject) => {
    child.once('error', () => reject(Error(phase + ' tool unavailable')));
    child.once('close', (code) =>
      code === 0
        ? resolve()
        : reject(Error(phase + ' failed; credentials and SQL diagnostics withheld')),
    );
  });
}
