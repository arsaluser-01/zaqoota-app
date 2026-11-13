import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createHash, randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  recipient,
  wrapKey,
  unwrapKey,
  heartbeat,
  sealedConfiguration,
  sealedBackup,
  signEnvelope,
  verifyEnvelope,
} from './sealed.mjs';
import { protectRecipient, openRecipient } from './sealed-recovery.mjs';
const pair = generateKeyPairSync('rsa', { modulusLength: 3072 });
const signer = generateKeyPairSync('ed25519');
const pub = pair.publicKey.export({ type: 'spki', format: 'pem' });
const fingerprint = createHash('sha256')
  .update(pair.publicKey.export({ type: 'spki', format: 'der' }))
  .digest('hex');
const id = '2026-11-13T00-00-00-000Z-0123456789abcdef';
const env = {
  ZAQOOTA_SEALED_SCHEDULE_APPROVED: 'YES',
  ZAQOOTA_SOURCE_PROJECT_REF: 'abcdefghijklmnopqrst',
  ZAQOOTA_RECIPIENT_PUBLIC_KEY: pub,
  ZAQOOTA_RECIPIENT_SHA256: fingerprint,
  ZAQOOTA_R2_ACCOUNT_ID: 'a'.repeat(32),
  RCLONE_CONFIG_BACKUP_ENDPOINT:
    'https://' + 'a'.repeat(32) + '.r2.cloudflarestorage.com',
  RCLONE_CONFIG_BACKUP_TYPE: 's3',
  RCLONE_CONFIG_BACKUP_PROVIDER: 'Cloudflare',
  RCLONE_CONFIG_BACKUP_ACCESS_KEY_ID: 'synthetic',
  RCLONE_CONFIG_BACKUP_SECRET_ACCESS_KEY: 'synthetic',
  ZAQOOTA_MONITOR_APPROVED: 'YES',
  ZAQOOTA_MONITOR_URL:
    'https://hc-ping.com/00000000-0000-4000-8000-000000000000',
};
env.ZAQOOTA_SIGNER_PRIVATE_KEY = signer.privateKey.export({
  type: 'pkcs8',
  format: 'pem',
});
test('offline producer signature rejects a replacement envelope or ciphertext', () => {
  const e = wrapKey(randomBytes(32), pub, fingerprint, id),
    p = signEnvelope(e, 'a'.repeat(64), env.ZAQOOTA_SIGNER_PRIVATE_KEY),
    trusted = signer.publicKey.export({ type: 'spki', format: 'pem' });
  assert.deepEqual(verifyEnvelope(p, 'a'.repeat(64), trusted), e);
  assert.throws(() => verifyEnvelope(p, 'b'.repeat(64), trusted));
  assert.throws(() =>
    verifyEnvelope(
      { ...p, body: p.body.replace(id, id.replace('13', '14')) },
      'a'.repeat(64),
      trusted,
    ),
  );
  const wrong = generateKeyPairSync('ed25519');
  assert.throws(() =>
    verifyEnvelope(
      p,
      'a'.repeat(64),
      wrong.publicKey.export({ type: 'spki', format: 'pem' }),
    ),
  );
});
test('offline key export authenticates passphrase and corruption', () => {
  const pem = Buffer.from('synthetic private bytes'),
    pass = 'synthetic password-manager passphrase';
  const packet = protectRecipient(pem, pass);
  assert.deepEqual(openRecipient(packet, pass), pem);
  assert.throws(() => openRecipient(packet, pass + 'wrong'));
  assert.throws(() => openRecipient({ ...packet, iterations: 1 }, pass));
  assert.throws(() => protectRecipient(pem, 'short'));
});
test('offline private key opens per-run key; modified snapshot, ciphertext and recipient fail', () => {
  const key = randomBytes(32),
    e = wrapKey(key, pub, fingerprint, id);
  const privatePem = pair.privateKey.export({
    type: 'pkcs8',
    format: 'pem',
    cipher: 'aes-256-cbc',
    passphrase: 'synthetic-only-long-passphrase',
  });
  assert.deepEqual(
    unwrapKey(e, privatePem, 'synthetic-only-long-passphrase'),
    key,
  );
  assert.throws(() =>
    unwrapKey(
      { ...e, snapshot: id.replace('13', '14') },
      privatePem,
      'synthetic-only-long-passphrase',
    ),
  );
  assert.throws(() =>
    unwrapKey(
      { ...e, wrapped_key: Buffer.alloc(384).toString('base64') },
      privatePem,
      'synthetic-only-long-passphrase',
    ),
  );
  assert.throws(() =>
    unwrapKey(
      { ...e, recipient: '0'.repeat(64) },
      privatePem,
      'synthetic-only-long-passphrase',
    ),
  );
});
test('runner refuses absent approval, wrong recipient, decryption keys and local overrides', () => {
  for (const patch of [
    { ZAQOOTA_SEALED_SCHEDULE_APPROVED: '' },
    { ZAQOOTA_RECIPIENT_SHA256: '0'.repeat(64) },
    { ZAQOOTA_BACKUP_KEY: 'forbidden' },
    { ZAQOOTA_RECOVERY_PRIVATE_KEY: 'forbidden' },
    { ZAQOOTA_LOCAL_FIXTURE: 'YES' },
    { RCLONE_CONFIG_BACKUP_ENDPOINT: 'https://evil.invalid' },
  ])
    assert.throws(() => sealedConfiguration({ ...env, ...patch }));
  const weak = generateKeyPairSync('rsa', { modulusLength: 2048 });
  assert.throws(() =>
    recipient(
      weak.publicKey.export({ type: 'spki', format: 'pem' }),
      fingerprint,
    ),
  );
});
test('heartbeat sends empty status only to approved HTTPS monitor; no redirects', async () => {
  const calls = [];
  for (const e of ['start', 'success', 'fail'])
    await heartbeat(e, env, async (url, args) => {
      calls.push({ url, args });
      return { ok: true };
    });
  assert.deepEqual(
    calls.map((c) => c.args.body),
    ['', '', ''],
  );
  assert.ok(calls.every((c) => c.args.redirect === 'error'));
  await assert.rejects(
    heartbeat(
      'success',
      { ...env, ZAQOOTA_MONITOR_URL: 'https://evil.invalid' },
      async () => {
        throw Error('must not call');
      },
    ),
  );
  await assert.rejects(heartbeat('success', env, async () => ({ ok: false })));
});
test('upload verification precedes success and transport never receives per-run key', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'zaqoota-sealed-'));
  const repo = path.join(root, 'run');
  const calls = [];
  try {
    let ephemeral;
    const result = await sealedBackup(repo, env, {
      capture: async (_r, e) => {
        ephemeral = e.ZAQOOTA_BACKUP_KEY;
        assert.equal(e.ZAQOOTA_BACKUP_MODE, 'supabase');
        await mkdir(path.join(repo, 'snapshots'));
        await writeFile(
          path.join(repo, 'snapshots', id + '.manifest.enc'),
          'synthetic',
        );
        calls.push('capture');
        return { id, files: 1, bytes: 4 };
      },
      health: async () => calls.push('health'),
      heartbeat: async (e) => calls.push(e),
      command: async (_binary, args, e) => {
        assert.equal(e.ZAQOOTA_BACKUP_KEY, undefined);
        assert.ok(!args.includes(ephemeral));
        calls.push(args[0]);
      },
    });
    assert.equal(result.offsite_verified, true);
    assert.deepEqual(calls, [
      'start',
      'capture',
      'health',
      'copy',
      'check',
      'success',
    ]);
    const packet = JSON.parse(
      await readFile(path.join(repo, 'RECOVERY-ENVELOPE.json'), 'utf8'),
    );
    const e = verifyEnvelope(
      packet,
      createHash('sha256').update('synthetic').digest('hex'),
      signer.publicKey.export({ type: 'spki', format: 'pem' }),
    );
    assert.ok(!JSON.stringify(e).includes(ephemeral));
    assert.equal(
      unwrapKey(
        e,
        pair.privateKey.export({ type: 'pkcs8', format: 'pem' }),
      ).toString('base64'),
      ephemeral,
    );
    await assert.rejects(sealedBackup(repo, env, {}));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test('failed capture, upload or readback never reports success', async () => {
  for (const failure of ['capture', 'copy', 'check']) {
    const root = await mkdtemp(path.join(os.tmpdir(), 'zaqoota-sealed-'));
    const events = [];
    try {
      await assert.rejects(
        sealedBackup(path.join(root, 'run'), env, {
          capture: async (repo) => {
            if (failure === 'capture') throw Error('secret');
            await mkdir(path.join(repo, 'snapshots'));
            await writeFile(
              path.join(repo, 'snapshots', id + '.manifest.enc'),
              'synthetic',
            );
            return { id };
          },
          health: async () => {},
          command: async (_b, a) => {
            if (a[0] === failure) throw Error('secret');
          },
          heartbeat: async (e) => events.push(e),
        }),
      );
      assert.deepEqual(events, ['start', 'fail']);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }
});
