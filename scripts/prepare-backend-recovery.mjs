// Prepare an EMPTY, separately named recovery workspace. Never runs SQL or
// connects to a database, and never overwrites an existing file.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const source = fileURLToPath(new URL('../supabase/recovered-history/', import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(source, 'manifest.json'), 'utf8'));
if (!process.argv[2]) throw new Error('Supply an empty recovery workspace path, separate from the app.');
const destination = path.resolve(process.argv[2]);
if (fs.existsSync(destination) && (fs.lstatSync(destination).isSymbolicLink() || fs.readdirSync(destination).length)) {
  throw new Error('Recovery workspace must be a new or empty non-symlink directory.');
}
const verified = manifest.migrations.map(entry => {
  if (!/^\d{14}_[a-zA-Z0-9_]+\.sql$/.test(entry.name)) throw new Error('Invalid migration filename.');
  const file = path.join(source, entry.name);
  if (fs.lstatSync(file).isSymbolicLink()) throw new Error('Migration symlinks are not supported.');
  const bytes = fs.readFileSync(file);
  if (createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw new Error(`Hash mismatch: ${entry.name}`);
  return { name: entry.name, bytes };
});
const migrations = path.join(destination, 'supabase', 'migrations');
fs.mkdirSync(migrations, { recursive: true });
for (const entry of verified) fs.writeFileSync(path.join(migrations, entry.name), entry.bytes, { flag: 'wx' });
console.log(`Prepared ${verified.length} verified historical migrations in ${migrations}. No database action was performed.`);
