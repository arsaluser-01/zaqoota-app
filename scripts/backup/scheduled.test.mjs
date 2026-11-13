import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  scheduledBackup,
  scheduledConfiguration,
  temporaryExportEnvironment,
} from './scheduled.mjs';
const ref = 'abgyyzuhsupcsvroxpfs',
  id = '2026-11-13T10-00-00-000Z-abcdef0123456789';
const env = {
  ZAQOOTA_SCHEDULE_APPROVED: 'YES',
  ZAQOOTA_SOURCE_PROJECT_REF: ref,
  ZAQOOTA_R2_ACCOUNT_ID: 'a'.repeat(32),
  RCLONE_CONFIG_BACKUP_ENDPOINT:
    'https://' + 'a'.repeat(32) + '.r2.cloudflarestorage.com',
  RCLONE_CONFIG_BACKUP_TYPE: 's3',
  RCLONE_CONFIG_BACKUP_PROVIDER: 'Cloudflare',
  R2_DESTINATION: `backup:restaurant-platform-backups/production-${ref}/scheduled`,
  RCLONE_CONFIG_BACKUP_ACCESS_KEY_ID: 'synthetic',
  RCLONE_CONFIG_BACKUP_SECRET_ACCESS_KEY: 'synthetic',
  ZAQOOTA_ALERTS_APPROVED: 'YES',
  ZAQOOTA_ALERT_WEBHOOK: 'https://alerts.example.invalid',
  ZAQOOTA_ALERT_ORIGIN: 'https://alerts.example.invalid',
};
test('temporary CLI credentials require separate approval and stay off command arguments', async () => {
  const e = {
    ...env,
    ZAQOOTA_USE_TEMPORARY_CLI_LOGIN: 'YES',
    ZAQOOTA_CLI_EXPORT_APPROVED: 'YES',
    SUPABASE_ACCESS_TOKEN: 'synthetic-pat',
  };
  await assert.rejects(
    () => temporaryExportEnvironment({ ...e, ZAQOOTA_CLI_EXPORT_APPROVED: '' }),
    /approval/,
  );
  const fresh = await temporaryExportEnvironment(e, async (_binary, args) => {
    assert(!args.join(' ').includes('synthetic-pat'));
    return `export PGHOST="db.${ref}.supabase.co"\nexport PGPORT="5432"\nexport PGUSER="cli_login_postgres"\nexport PGPASSWORD="synthetic-password"\nexport PGDATABASE="postgres"`;
  });
  assert.equal(fresh.PGUSER, 'cli_login_postgres');
  assert.equal(fresh.PGSSLMODE, 'require');
  assert.equal(fresh.PGCONNECT_TIMEOUT, '15');
  await assert.rejects(
    () => temporaryExportEnvironment(e, async () => 'malformed'),
    /unavailable/,
  );
});
test('schedule requires explicit approval, expected R2 account and private destination', () => {
  for (const patch of [
    { ZAQOOTA_SCHEDULE_APPROVED: '' },
    { R2_DESTINATION: 'backup:other-bucket' },
    { RCLONE_CONFIG_BACKUP_ENDPOINT: 'https://evil.invalid' },
    { ZAQOOTA_ALERTS_APPROVED: '' },
  ])
    assert.throws(() => scheduledConfiguration({ ...env, ...patch }));
});
test('success publishes immutable checkpoint only after downloaded-byte verification', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zaqoota-scheduled-')),
    calls = [];
  try {
    const result = await scheduledBackup(dir, env, {
      command: async (_b, args) => {
        calls.push(args);
        return '';
      },
      capture: async () => {
        calls.push(['capture']);
        return { id };
      },
      health: async () => calls.push(['health']),
      notify: async (e) => calls.push([e]),
    });
    assert(result.offsite_verified);
    assert(
      calls.findIndex((a) => a[0] === 'check') <
        calls.findIndex((a) => a[0] === 'copyto'),
    );
    assert(calls.find((a) => a[0] === 'copyto').includes('--immutable'));
    assert(
      !calls
        .flat()
        .some((s) => ['delete', 'sync', 'purge', 'prune'].includes(s)),
    );
    assert.equal(calls.at(-1)[0], 'backup_succeeded');
  } finally {
    await rm(dir, { recursive: true });
  }
});
test('off-site failure alerts, preserves old points and releases only its own lock', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zaqoota-scheduled-')),
    events = [];
  try {
    await assert.rejects(
      () =>
        scheduledBackup(dir, env, {
          command: async (_b, a) => {
            if (a[0] === 'check')
              throw Error('secret diagnostic must stay private');
            return '';
          },
          capture: async () => ({ id }),
          health: async () => {},
          notify: async (e) => events.push(e),
        }),
      /prior off-site recovery points preserved/,
    );
    assert.deepEqual(events, ['backup_failed']);
    await assert.rejects(
      () =>
        scheduledBackup(dir, env, {
          command: async () => {
            throw Error('network');
          },
          notify: async () => {
            throw Error('alert failure');
          },
        }),
      /alert delivery failed/,
    );
  } finally {
    await rm(dir, { recursive: true });
  }
});
test('overlapping schedule cannot start a second capture', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zaqoota-scheduled-'));
  let release;
  const gate = new Promise((r) => {
    release = r;
  });
  let started;
  const ready = new Promise((r) => {
    started = r;
  });
  try {
    const first = scheduledBackup(dir, env, {
      command: async () => '',
      capture: async () => {
        started();
        await gate;
        return { id };
      },
      health: async () => {},
      notify: async () => {},
    });
    await ready;
    await assert.rejects(() => scheduledBackup(dir, env), /already running/);
    release();
    await first;
  } finally {
    release?.();
    await rm(dir, { recursive: true });
  }
});
