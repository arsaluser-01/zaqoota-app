import { capture, snapshotMetadata } from './backup.mjs';
const events = new Set(['backup_succeeded', 'backup_failed', 'backup_stale', 'backup_missing']);
/** Only a fixed operational envelope leaves the runner. Never exception text, URLs, records or keys. */
export async function notifyBackup(event, env = process.env, fetchImpl = fetch) {
  if (!events.has(event)) throw Error('Unsupported operational event');
  if (!env.ZAQOOTA_ALERT_WEBHOOK) return { configured: false };
  if (env.ZAQOOTA_ALERTS_APPROVED !== 'YES')
    throw Error('Alert destination activation requires approval');
  const url = new URL(env.ZAQOOTA_ALERT_WEBHOOK);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.origin !== env.ZAQOOTA_ALERT_ORIGIN
  )
    throw Error('Unapproved alert destination');
  const response = await fetchImpl(url, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
      ...(env.ZAQOOTA_ALERT_BEARER ? { Authorization: 'Bearer ' + env.ZAQOOTA_ALERT_BEARER } : {}),
    },
    body: JSON.stringify({ application: 'zaqoota-backups', event, at: new Date().toISOString() }),
  });
  if (!response.ok) throw Error('Operational alert delivery failed');
  return { configured: true, delivered: true };
}
export async function backupHealth(repo, hours = 26, env = process.env) {
  if (!Number.isFinite(hours) || hours < 1 || hours > 168)
    throw Error('Invalid backup freshness window');
  let m;
  try {
    m = await snapshotMetadata(repo, env);
  } catch {
    await notifyBackup('backup_missing', env);
    throw Error('No authenticated latest snapshot available');
  }
  const age = (Date.now() - Date.parse(m.captured_at)) / 3600000;
  if (!Number.isFinite(age) || age < -0.1 || age > hours) {
    await notifyBackup('backup_stale', env);
    throw Error('Backup freshness check failed');
  }
  return { snapshot: m.id, age_hours: Math.round(age * 100) / 100, authenticated: true };
}
export async function runBackup(repo, env = process.env) {
  let result;
  try {
    result = await capture(repo, { ...env, ZAQOOTA_BACKUP_MODE: 'supabase' });
  } catch {
    try {
      await notifyBackup('backup_failed', env);
    } catch {
      throw Error('Backup failed and operational alert was not delivered');
    }
    throw Error('Backup failed; latest recovery pointer was not advanced');
  }
  // Off-site durability is established by the uploader, not a successful local capture.
  return { ...result, offsite_verified: false };
}
