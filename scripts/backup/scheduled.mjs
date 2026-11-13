import { mkdir, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { command } from './backup.mjs';
import { runBackup, backupHealth, notifyBackup } from './operations.mjs';
import { safeSnapshotId, validateSourceDatabase } from './safety.mjs';

export async function temporaryExportEnvironment(env, run = command) {
  if (env.ZAQOOTA_USE_TEMPORARY_CLI_LOGIN !== 'YES') return env;
  if (env.ZAQOOTA_CLI_EXPORT_APPROVED !== 'YES' || !env.SUPABASE_ACCESS_TOKEN)
    throw Error(
      'Temporary CLI role activation and protected account credential require approval',
    );
  const output = await run(
    env.ZAQOOTA_SUPABASE_CLI ?? 'supabase',
    [
      'db',
      'dump',
      '--remote=' + env.ZAQOOTA_SOURCE_PROJECT_REF,
      '--dry-run',
      '--agent',
      'yes',
      '--output-format',
      'json',
    ],
    env,
  );
  const next = { ...env, PGSSLMODE: 'require', PGCONNECT_TIMEOUT: '15' };
  for (const name of [
    'PGHOST',
    'PGPORT',
    'PGUSER',
    'PGPASSWORD',
    'PGDATABASE',
  ]) {
    const match = output.match(
      new RegExp('export ' + name + '="([^"\\r\\n]+)"'),
    );
    if (!match) throw Error('Temporary source credentials unavailable');
    next[name] = match[1];
  }
  if (!/^cli_login_postgres(?:\.[a-z]+)?$/.test(next.PGUSER))
    throw Error('Unexpected temporary source identity');
  validateSourceDatabase(next);
  return next;
}

export function scheduledConfiguration(env) {
  if (env.ZAQOOTA_SCHEDULE_APPROVED !== 'YES')
    throw Error('Scheduled backup activation requires approval');
  const ref = env.ZAQOOTA_SOURCE_PROJECT_REF;
  if (!/^[a-z]{20}$/.test(ref ?? '')) throw Error('Invalid source project');
  const account = env.ZAQOOTA_R2_ACCOUNT_ID;
  if (
    !/^[a-f0-9]{32}$/.test(account ?? '') ||
    env.RCLONE_CONFIG_BACKUP_ENDPOINT !==
      `https://${account}.r2.cloudflarestorage.com`
  )
    throw Error('Approved R2 account endpoint is required');
  if (
    env.RCLONE_CONFIG_BACKUP_TYPE !== 's3' ||
    env.RCLONE_CONFIG_BACKUP_PROVIDER !== 'Cloudflare'
  )
    throw Error('Use explicit private R2 configuration');
  const remote = `backup:restaurant-platform-backups/production-${ref}/scheduled`;
  if (env.R2_DESTINATION !== remote)
    throw Error('Unexpected off-site destination');
  if (
    !env.RCLONE_CONFIG_BACKUP_ACCESS_KEY_ID ||
    !env.RCLONE_CONFIG_BACKUP_SECRET_ACCESS_KEY
  )
    throw Error('Off-site credentials are missing');
  if (!env.ZAQOOTA_ALERT_WEBHOOK || env.ZAQOOTA_ALERTS_APPROVED !== 'YES')
    throw Error('Approve an operational alert destination before scheduling');
  const alert = new URL(env.ZAQOOTA_ALERT_WEBHOOK);
  if (
    alert.protocol !== 'https:' ||
    alert.username ||
    alert.password ||
    alert.origin !== env.ZAQOOTA_ALERT_ORIGIN
  )
    throw Error('Approved HTTPS alert origin is required');
  return remote;
}

// All snapshots/objects/checkpoints are immutable. No sync, delete, lifecycle or prune exists.
// Credentials arrive only from the approved runner's protected environment/secret store.
export async function scheduledBackup(repo, env = process.env, deps = {}) {
  const remote = scheduledConfiguration(env),
    run = deps.command ?? command,
    capture = deps.capture ?? runBackup,
    health = deps.health ?? backupHealth,
    notify = deps.notify ?? notifyBackup;
  await mkdir(repo, { recursive: true, mode: 0o700 });
  const lock = path.join(repo, '.scheduled.lock');
  let handle;
  try {
    handle = await open(lock, 'wx', 0o600);
  } catch {
    throw Error(
      'Backup already running or previous lock needs operator review',
    );
  }
  const rclone = env.ZAQOOTA_RCLONE ?? 'rclone';
  const common = [
    '--config',
    process.platform === 'win32' ? 'NUL' : '/dev/null',
    '--s3-no-check-bucket',
    '--log-level',
    'ERROR',
  ];
  try {
    // Restore the latest immutable checkpoint for incremental capture on a replacement runner.
    const prefix = remote.split(':')[1].split('/').slice(1).join('/');
    const checkpoints = (
      await run(
        rclone,
        [
          'lsf',
          'backup:restaurant-platform-backups',
          '--recursive',
          '--files-only',
          '--include',
          '/' + prefix + '/checkpoints/*',
          ...common,
        ],
        env,
      )
    )
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .map((p) => {
        if (!p.startsWith(prefix + '/checkpoints/'))
          throw Error('Unexpected backup checkpoint');
        return p.slice((prefix + '/checkpoints/').length);
      })
      .sort();
    if (checkpoints.length) {
      const latest = checkpoints.at(-1);
      safeSnapshotId(latest);
      await run(
        rclone,
        [
          'copy',
          remote,
          repo,
          '--immutable',
          '--include',
          '/objects/**',
          '--include',
          '/snapshots/**',
          ...common,
        ],
        env,
      );
      await run(
        rclone,
        [
          'copyto',
          remote + '/checkpoints/' + latest,
          path.join(repo, 'LATEST'),
          ...common,
        ],
        env,
      );
    }
    const captureEnv = await temporaryExportEnvironment(env, run);
    const result = await capture(repo, captureEnv);
    safeSnapshotId(result.id);
    await health(repo, 26, env);
    await run(
      rclone,
      [
        'copy',
        repo,
        remote,
        '--immutable',
        '--exclude',
        'LATEST',
        '--exclude',
        '.scheduled.lock',
        ...common,
      ],
      env,
    );
    await run(
      rclone,
      [
        'check',
        repo,
        remote,
        '--one-way',
        '--download',
        '--exclude',
        'LATEST',
        '--exclude',
        '.scheduled.lock',
        ...common,
      ],
      env,
    );
    // A new per-snapshot pointer never overwrites an earlier recovery checkpoint.
    await run(
      rclone,
      [
        'copyto',
        path.join(repo, 'LATEST'),
        remote + '/checkpoints/' + result.id,
        '--immutable',
        ...common,
      ],
      env,
    );
    await notify('backup_succeeded', env);
    return {
      snapshot: result.id,
      offsite_verified: true,
      checkpoint_immutable: true,
    };
  } catch {
    try {
      await notify('backup_failed', env);
    } catch {
      throw Error('Backup failed and operational alert delivery failed');
    }
    throw Error(
      'Scheduled backup failed; prior off-site recovery points preserved',
    );
  } finally {
    await handle.close();
    await unlink(lock);
  }
}
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  try {
    console.log(
      JSON.stringify(
        await scheduledBackup(
          path.resolve(process.argv[2] ?? '.backups/repository'),
        ),
      ),
    );
  } catch {
    console.error(
      'Scheduled backup did not complete. Inspect the protected runner and alert status.',
    );
    process.exitCode = 1;
  }
}
