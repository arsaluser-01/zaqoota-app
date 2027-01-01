import { mkdir, rm } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { capture, command, extract } from './backup.mjs';

/** Takes a backup, then opens it again: every file hash must match and PostgreSQL must be able to read both archives. */
export async function captureVerified(repo, env = process.env) {
  const taken = await capture(repo, { ...env, ZAQOOTA_BACKUP_MODE: 'supabase' });
  const private_ = path.join(repo, 'check-' + randomBytes(8).toString('hex'));
  await mkdir(private_, { mode: 0o700 });
  try {
    const opened = path.join(private_, 'opened');
    const manifest = await extract(repo, taken.id, opened, env);
    const tables = {};
    for (const name of ['database', 'auth']) {
      const list = await command(env.ZAQOOTA_PG_RESTORE ?? 'pg_restore', ['--list', path.join(opened, name + '.dump')], env);
      tables[name] = (list.match(/ TABLE DATA /g) ?? []).length;
      if (!tables[name]) throw Error('Backup was written but its ' + name + ' archive holds no tables');
    }
    return { snapshot: taken.id, captured_at: manifest.captured_at, schemas: manifest.platform.schemas,
      database_tables: tables.database, auth_tables: tables.auth, updates_recorded: manifest.platform.metadata.migration_history.length,
      files: taken.files, file_bytes: taken.bytes, opened_and_checked: true };
  } finally {
    await rm(private_, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
