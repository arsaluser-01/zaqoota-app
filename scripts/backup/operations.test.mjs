import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { encrypt } from './crypto.mjs';
import { backupHealth } from './operations.mjs';

const snapshot = '2026-12-08T05-55-00-000Z-0123456789abcdef';
const otherSnapshot = '2026-12-08T05-56-00-000Z-fedcba9876543210';
const fixtureRef = 'a'.repeat(20);

async function withLatest(testCase, override = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'foodlantern-health-'));
  try {
    const key = randomBytes(32);
    const env = { ZAQOOTA_BACKUP_KEY: key.toString('base64'), ZAQOOTA_SOURCE_PROJECT_REF: fixtureRef };
    const manifest = { format: 2, id: snapshot, project_ref: fixtureRef, captured_at: new Date().toISOString(), ...override };
    const encryptedPath = path.join(dir, 'snapshots', snapshot + '.manifest.enc');
    await mkdir(path.dirname(encryptedPath));
    await writeFile(path.join(dir, 'LATEST'), snapshot + '\n');
    await encrypt(Readable.from([JSON.stringify(manifest)]), encryptedPath, key, 'manifest:' + snapshot);
    key.fill(0);
    await testCase({ dir, env, encryptedPath });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('fresh authenticated latest metadata must identify the snapshot named by the pointer', async () => {
  await withLatest(async ({ dir, env }) => {
    await assert.rejects(() => backupHealth(dir, 26, env), /No authenticated latest snapshot available/);
  }, { id: otherSnapshot });
});

test('the health check does not certify a different project when the runner has an explicit scope', async () => {
  await withLatest(async ({ dir, env }) => {
    await assert.rejects(() => backupHealth(dir, 26, env), /No authenticated latest snapshot available/);
  }, { project_ref: 'b'.repeat(20) });
});

test('fresh correctly scoped metadata is a manifest check, not a verified archive restore', async () => {
  await withLatest(async ({ dir, env }) => {
    const result = await backupHealth(dir, 26, env);
    assert.equal(result.snapshot, snapshot);
    assert.equal(result.authenticated, true);
    const { ZAQOOTA_BACKUP_KEY } = env;
    assert.equal((await backupHealth(dir, 26, { ZAQOOTA_BACKUP_KEY })).snapshot, snapshot);
  });
});

test('wrong recovery key or a truncated encrypted manifest cannot certify a fresh checkpoint', async () => {
  await withLatest(async ({ dir, env, encryptedPath }) => {
    const wrongKey = { ...env, ZAQOOTA_BACKUP_KEY: randomBytes(32).toString('base64') };
    await assert.rejects(() => backupHealth(dir, 26, wrongKey), /No authenticated latest snapshot available/);
    const ciphertext = await readFile(encryptedPath);
    await writeFile(encryptedPath, ciphertext.subarray(0, -3));
    await assert.rejects(() => backupHealth(dir, 26, env), /No authenticated latest snapshot available/);
  });
});
