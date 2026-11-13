import {
  generateKeyPairSync,
  randomBytes,
  pbkdf2Sync,
  createCipheriv,
  createDecipheriv,
  createHash,
} from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unwrapKey, verifyEnvelope } from './sealed.mjs';
import { extract } from './backup.mjs';
import { safeSnapshotId } from './safety.mjs';

export function protectRecipient(privatePem, passphrase) {
  if (typeof passphrase !== 'string' || passphrase.length < 24)
    throw Error(
      'Use a separate password-manager passphrase of at least 24 characters',
    );
  const salt = randomBytes(32),
    iv = randomBytes(12),
    key = pbkdf2Sync(passphrase, salt, 600000, 32, 'sha256');
  try {
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from('zaqoota-offline-recipient-v1'));
    return {
      format: 1,
      kdf: 'PBKDF2-SHA256',
      iterations: 600000,
      salt: salt.toString('base64'),
      iv: iv.toString('base64'),
      tag: (() => {
        const data = Buffer.concat([cipher.update(privatePem), cipher.final()]);
        return {
          data: data.toString('base64'),
          auth: cipher.getAuthTag().toString('base64'),
        };
      })(),
    };
  } finally {
    key.fill(0);
  }
}
export function openRecipient(packet, passphrase) {
  if (
    packet.format !== 1 ||
    packet.kdf !== 'PBKDF2-SHA256' ||
    packet.iterations !== 600000
  )
    throw Error('Unsupported offline key');
  const salt = Buffer.from(packet.salt, 'base64'),
    iv = Buffer.from(packet.iv, 'base64'),
    tag = Buffer.from(packet.tag.auth, 'base64');
  if (salt.length !== 32 || iv.length !== 12 || tag.length !== 16)
    throw Error('Invalid offline key');
  const key = pbkdf2Sync(passphrase, salt, 600000, 32, 'sha256');
  try {
    const cipher = createDecipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from('zaqoota-offline-recipient-v1'));
    cipher.setAuthTag(tag);
    return Buffer.concat([
      cipher.update(Buffer.from(packet.tag.data, 'base64')),
      cipher.final(),
    ]);
  } finally {
    key.fill(0);
  }
}
export async function generateRecipient(directory, passphrase) {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 4096,
  });
  const privatePem = Buffer.from(
    privateKey.export({ format: 'pem', type: 'pkcs8' }),
  );
  try {
    const packet = protectRecipient(privatePem, passphrase);
    const publicPem = publicKey.export({ format: 'pem', type: 'spki' });
    const fingerprint = createHash('sha256')
      .update(publicKey.export({ format: 'der', type: 'spki' }))
      .digest('hex');
    await mkdir(directory, { recursive: false, mode: 0o700 });
    await writeFile(
      path.join(directory, 'recipient-private.encrypted.json'),
      JSON.stringify(packet),
      { flag: 'wx', mode: 0o600 },
    );
    await writeFile(path.join(directory, 'recipient-public.pem'), publicPem, {
      flag: 'wx',
      mode: 0o600,
    });
    await writeFile(path.join(directory, 'recipient-sha256.txt'), fingerprint, {
      flag: 'wx',
      mode: 0o600,
    });
    const signer = generateKeyPairSync('ed25519');
    const signerPrivate = Buffer.from(
      signer.privateKey.export({ format: 'pem', type: 'pkcs8' }),
    );
    try {
      await writeFile(
        path.join(directory, 'signer-private.encrypted.json'),
        JSON.stringify(protectRecipient(signerPrivate, passphrase)),
        { flag: 'wx', mode: 0o600 },
      );
    } finally {
      signerPrivate.fill(0);
    }
    await writeFile(
      path.join(directory, 'signer-public.pem'),
      signer.publicKey.export({ format: 'pem', type: 'spki' }),
      { flag: 'wx', mode: 0o600 },
    );
    const check = openRecipient(
      JSON.parse(
        await readFile(
          path.join(directory, 'recipient-private.encrypted.json'),
          'utf8',
        ),
      ),
      passphrase,
    );
    try {
      if (!check.equals(privatePem)) throw Error('Offline key readback failed');
    } finally {
      check.fill(0);
    }
    return { fingerprint, encrypted_key_readback_verified: true };
  } finally {
    privatePem.fill(0);
  }
}
export async function extractSealed(
  repo,
  destination,
  privateFile,
  passphrase,
  trustedSignerFile,
) {
  const packet = JSON.parse(await readFile(privateFile, 'utf8')),
    privatePem = openRecipient(packet, passphrase);
  let key;
  try {
    const latest = (await readFile(path.join(repo, 'LATEST'), 'utf8')).trim();
    safeSnapshotId(latest);
    const manifestHash = createHash('sha256')
      .update(
        await readFile(path.join(repo, 'snapshots', latest + '.manifest.enc')),
      )
      .digest('hex');
    const signed = JSON.parse(
      await readFile(path.join(repo, 'RECOVERY-ENVELOPE.json'), 'utf8'),
    );
    const envelope = verifyEnvelope(
      signed,
      manifestHash,
      await readFile(trustedSignerFile),
    );
    key = unwrapKey(envelope, privatePem);
    if (latest !== envelope.snapshot)
      throw Error('Envelope does not match snapshot');
    return await extract(repo, latest, destination, {
      ZAQOOTA_BACKUP_KEY: key.toString('base64'),
    });
  } finally {
    privatePem.fill(0);
    key?.fill(0);
  }
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const passphrase = process.env.ZAQOOTA_RECOVERY_PASSPHRASE;
    delete process.env.ZAQOOTA_RECOVERY_PASSPHRASE;
    if (!passphrase || passphrase.length < 24)
      throw Error('Protected passphrase required');
    const [action, ...args] = process.argv.slice(2);
    if (action === 'keygen' && args.length === 1)
      console.log(JSON.stringify(await generateRecipient(args[0], passphrase)));
    else if (action === 'extract' && args.length === 4) {
      const result = await extractSealed(
        args[0],
        args[1],
        args[2],
        passphrase,
        args[3],
      );
      console.log(
        JSON.stringify({
          snapshot: result.id,
          files: result.objects.length,
          authenticated: true,
        }),
      );
    } else
      throw Error(
        'Usage: keygen NEW_DIRECTORY or extract REPOSITORY NEW_DESTINATION ENCRYPTED_PRIVATE_KEY TRUSTED_SIGNER_PUBLIC_KEY',
      );
  } catch {
    console.error(
      'Offline recovery failed. Check protected local configuration; no secrets are printed.',
    );
    process.exitCode = 1;
  }
}
