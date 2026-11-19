import {
  constants,
  createPublicKey,
  createPrivateKey,
  publicEncrypt,
  privateDecrypt,
  createHash,
  randomBytes,
  sign,
  verify,
} from 'node:crypto';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { capture, command } from './backup.mjs';
import { backupHealth } from './operations.mjs';
import { temporaryExportEnvironment } from './scheduled.mjs';
import { safeSnapshotId } from './safety.mjs';
import { verifyScheduledExporter } from './export-role.mjs';

export function recipient(pem, fingerprint) {
  const key = createPublicKey(pem);
  if (
    key.asymmetricKeyType !== 'rsa' ||
    key.asymmetricKeyDetails.modulusLength < 3072
  )
    throw Error('Recovery recipient must be RSA 3072 bits or stronger');
  const digest = createHash('sha256')
    .update(key.export({ type: 'spki', format: 'der' }))
    .digest('hex');
  if (!/^[a-f0-9]{64}$/.test(fingerprint ?? '') || digest !== fingerprint)
    throw Error('Recovery recipient fingerprint mismatch');
  return key;
}

export function wrapKey(key, pem, fingerprint, snapshot) {
  safeSnapshotId(snapshot);
  return {
    format: 1,
    algorithm: 'RSA-OAEP-SHA256',
    recipient: fingerprint,
    snapshot,
    wrapped_key: publicEncrypt(
      {
        key: recipient(pem, fingerprint),
        oaepHash: 'sha256',
        oaepLabel: Buffer.from('zaqoota-sealed:' + snapshot),
        padding: constants.RSA_PKCS1_OAEP_PADDING,
      },
      key,
    ).toString('base64'),
  };
}

/** Offline recovery only. No private key or passphrase belongs on a scheduled runner. */
export function unwrapKey(envelope, privatePem, passphrase) {
  if (envelope.format !== 1 || envelope.algorithm !== 'RSA-OAEP-SHA256')
    throw Error('Unsupported envelope');
  safeSnapshotId(envelope.snapshot);
  const key = createPrivateKey({ key: privatePem, passphrase });
  const pub = createPublicKey(key).export({ format: 'pem', type: 'spki' });
  recipient(pub, envelope.recipient);
  const decoded = privateDecrypt(
    {
      key,
      oaepHash: 'sha256',
      oaepLabel: Buffer.from('zaqoota-sealed:' + envelope.snapshot),
      padding: constants.RSA_PKCS1_OAEP_PADDING,
    },
    Buffer.from(envelope.wrapped_key, 'base64'),
  );
  if (decoded.length !== 32) throw Error('Invalid recovery key');
  return decoded;
}

export function signEnvelope(envelope, manifestHash, privatePem) {
  const key = createPrivateKey(privatePem);
  if (key.asymmetricKeyType !== 'ed25519')
    throw Error('Use a dedicated Ed25519 signing key');
  const body = JSON.stringify({ envelope, manifest_sha256: manifestHash });
  return {
    format: 2,
    body,
    signature: sign(null, Buffer.from(body), key).toString('base64'),
  };
}
export function verifyEnvelope(packet, manifestHash, trustedPublicPem) {
  const key = createPublicKey(trustedPublicPem);
  if (
    packet.format !== 2 ||
    key.asymmetricKeyType !== 'ed25519' ||
    !verify(
      null,
      Buffer.from(packet.body),
      key,
      Buffer.from(packet.signature, 'base64'),
    )
  )
    throw Error('Backup producer signature failed');
  const body = JSON.parse(packet.body);
  if (body.manifest_sha256 !== manifestHash)
    throw Error('Signed manifest fingerprint mismatch');
  return body.envelope;
}

export async function heartbeat(event, env, fetchImpl = fetch) {
  if (!['start', 'success', 'fail'].includes(event))
    throw Error('Invalid monitor event');
  if (
    env.ZAQOOTA_MONITOR_APPROVED !== 'YES' ||
    !/^https:\/\/hc-ping\.com\/[a-f0-9-]{36}$/.test(
      env.ZAQOOTA_MONITOR_URL ?? '',
    )
  )
    throw Error('Approve the independent heartbeat monitor before activation');
  const url =
    env.ZAQOOTA_MONITOR_URL + (event === 'success' ? '' : '/' + event);
  const r = await fetchImpl(url, {
    method: 'POST',
    body: '',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Error('Backup heartbeat was not accepted');
}

export function sealedConfiguration(env) {
  if (env.ZAQOOTA_SEALED_SCHEDULE_APPROVED !== 'YES')
    throw Error('Sealed scheduler activation requires approval');
  if (!/^[a-z]{20}$/.test(env.ZAQOOTA_SOURCE_PROJECT_REF ?? ''))
    throw Error('Invalid source');
  const budget = Number(env.ZAQOOTA_R2_MAX_BYTES);
  if (!Number.isSafeInteger(budget) || budget < 1 || budget > 8_000_000_000)
    throw Error('Approve an R2 stored-byte budget of at most8GB');
  if (
    env.ZAQOOTA_BACKUP_KEY ||
    env.ZAQOOTA_BACKUP_KEY_FILE ||
    env.ZAQOOTA_RECOVERY_PRIVATE_KEY
  )
    throw Error('Long-lived decryption keys must stay off the runner');
  recipient(env.ZAQOOTA_RECIPIENT_PUBLIC_KEY, env.ZAQOOTA_RECIPIENT_SHA256);
  if (
    createPrivateKey(env.ZAQOOTA_SIGNER_PRIVATE_KEY).asymmetricKeyType !==
    'ed25519'
  )
    throw Error('Dedicated backup signing key required');
  const account = env.ZAQOOTA_R2_ACCOUNT_ID;
  if (
    !/^[a-f0-9]{32}$/.test(account ?? '') ||
    env.RCLONE_CONFIG_BACKUP_ENDPOINT !==
      `https://${account}.r2.cloudflarestorage.com` ||
    env.RCLONE_CONFIG_BACKUP_TYPE !== 's3' ||
    env.RCLONE_CONFIG_BACKUP_PROVIDER !== 'Cloudflare' ||
    !env.RCLONE_CONFIG_BACKUP_ACCESS_KEY_ID ||
    !env.RCLONE_CONFIG_BACKUP_SECRET_ACCESS_KEY
  )
    throw Error('Explicit bucket-scoped R2 credentials and endpoint required');
  if (env.ZAQOOTA_LOCAL_FIXTURE)
    throw Error('Hosted scheduler cannot use a local source override');
  return `backup:restaurant-platform-backups/production-${env.ZAQOOTA_SOURCE_PROJECT_REF}/sealed`;
}

/** Fresh per-run format-2 repository; no old recovery key, plaintext exports or GitHub artifacts. */
export async function sealedBackup(repo, env = process.env, deps = {}) {
  const remote = sealedConfiguration(env),
    run = deps.command ?? command,
    beat = deps.heartbeat ?? heartbeat;
  const key = randomBytes(32);
  let started = false;
  try {
    // A fresh directory is a safety invariant, including manually repeated workflow runs.
    try {
      await stat(repo);
      throw Error('Sealed backup requires a new directory');
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    await beat('start', env);
    started = true;
    await mkdir(repo, { recursive: false, mode: 0o700 });
    const sourceEnv = await temporaryExportEnvironment(env, run);
    await verifyScheduledExporter(sourceEnv, deps.query);
    const captureEnv = {
      ...sourceEnv,
      ZAQOOTA_BACKUP_MODE: 'supabase',
      ZAQOOTA_BACKUP_KEY: key.toString('base64'),
    };
    const result = await (deps.capture ?? capture)(repo, captureEnv);
    safeSnapshotId(result.id);
    await (deps.health ?? backupHealth)(repo, 26, captureEnv);
    const envelope = wrapKey(
      key,
      env.ZAQOOTA_RECIPIENT_PUBLIC_KEY,
      env.ZAQOOTA_RECIPIENT_SHA256,
      result.id,
    );
    const manifestHash = createHash('sha256')
      .update(
        await readFile(
          path.join(repo, 'snapshots', result.id + '.manifest.enc'),
        ),
      )
      .digest('hex');
    const signed = signEnvelope(
      envelope,
      manifestHash,
      env.ZAQOOTA_SIGNER_PRIVATE_KEY,
    );
    await writeFile(
      path.join(repo, 'RECOVERY-ENVELOPE.json'),
      JSON.stringify(signed),
      { flag: 'wx', mode: 0o600 },
    );
    const destination = remote + '/' + result.id;
    const common = [
      '--config',
      process.platform === 'win32' ? 'NUL' : '/dev/null',
      '--s3-no-check-bucket',
      '--log-level',
      'ERROR',
    ];
    const transportEnv = Object.fromEntries(
      Object.entries(env).filter(
        ([name]) =>
          /^RCLONE_CONFIG_BACKUP_/.test(name) ||
          /^(path|systemroot|temp|tmp)$/i.test(name),
      ),
    );
    const maxRemoteBytes = Number(env.ZAQOOTA_R2_MAX_BYTES);
    const remoteSize = JSON.parse(await run(env.ZAQOOTA_RCLONE ?? 'rclone',
      ['size', 'backup:restaurant-platform-backups', '--json', ...common], transportEnv));
    async function localBytes(dir) {
      const { readdir, lstat } = await import('node:fs/promises');
      let size = 0;
      for (const name of await readdir(dir)) {
        const p = path.join(dir, name), s = await lstat(p);
        if (s.isSymbolicLink()) throw Error('Unexpected link in backup');
        size += s.isDirectory() ? await localBytes(p) : s.size;
      }
      return size;
    }
    if (!Number.isSafeInteger(remoteSize.bytes) || remoteSize.bytes < 0 ||
        remoteSize.bytes + await localBytes(repo) > maxRemoteBytes)
      throw Error('Off-site byte budget exceeded; no deletion or paid fallback');
    await run(
      env.ZAQOOTA_RCLONE ?? 'rclone',
      ['copy', repo, destination, '--immutable', ...common],
      transportEnv,
    );
    await run(
      env.ZAQOOTA_RCLONE ?? 'rclone',
      ['check', repo, destination, '--download', ...common],
      transportEnv,
    );
    await beat('success', env);
    return {
      snapshot: result.id,
      files: result.files,
      bytes: result.bytes,
      offsite_verified: true,
      private_key_on_runner: false,
    };
  } catch {
    if (started) await beat('fail', env).catch(() => {});
    throw Error(
      'Sealed backup failed; inspect protected runner and independent monitor',
    );
  } finally {
    key.fill(0);
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const result = await sealedBackup(process.argv[2]);
    console.log(JSON.stringify(result));
  } catch {
    console.error(
      'Backup failed. No data, credentials or diagnostics are published.',
    );
    process.exitCode = 1;
  }
}
