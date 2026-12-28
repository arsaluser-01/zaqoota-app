// Compares the structure this repository builds with a hosted database's fingerprint.
//   node scripts/admin/cart-session-qa/compare-structure.mjs <result of supabase/baseline/fingerprint.sql, as JSON>
// Connects to nothing: run the read-only query yourself and save its "fp" value to a file.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { buildStructure } from './structure.mjs';

if (!process.argv[2]) throw new Error('Pass the saved fingerprint file');
const hosted = JSON.parse(await readFile(process.argv[2], 'utf8'));
const db = await buildStructure(PGlite);
const local = (await db.query(await readFile(new URL('../../../supabase/baseline/fingerprint.sql', import.meta.url), 'utf8'))).rows[0].fp;
let differences = 0;
for (const kind of Object.keys(local)) {
  const [theirs, ours] = [hosted[kind] ?? {}, local[kind] ?? {}];
  for (const name of new Set([...Object.keys(theirs), ...Object.keys(ours)])) {
    if (theirs[name] === ours[name]) continue;
    differences += 1;
    console.log(`${kind}: ${name} ${!(name in theirs) ? 'is missing from the hosted database' : !(name in ours) ? 'exists only in the hosted database' : 'is different'}`);
  }
}
console.log(differences ? `${differences} differences` : 'The structures match');
process.exitCode = differences ? 1 : 0;
