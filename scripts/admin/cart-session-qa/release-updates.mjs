// Applies every waiting database update to production as one change: all of them, or none.
// Without --apply it does the same work on the real database and then undoes it.
// Run it through release-updates.ps1, which asks for the connection details. Needs the founder's approval each time.
import { spawn, execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { validateSourceDatabase } from '../../backup/safety.mjs';
import { buildStructure, migrationFiles } from './structure.mjs';

// Production's last applied update. Its own history names it 20261114125735.
export const lastApplied = '20261113042317_admin_operations_reporting.sql';
const lastRecorded = '20261114125735';
const keptTables = ['restaurants', 'restaurant_members', 'categories', 'menu_items', 'item_photos', 'models', 'promotions', 'platform_admins'];

function quote(text) {
  let tag = '$release$';
  while (text.includes(tag)) tag = tag.replace('$release', '$release_');
  return tag + text + tag;
}

/** Takes off a file's own begin/commit, so that the whole release is one transaction. */
export function withoutTransaction({ name, sql }) {
  const marks = [...sql.matchAll(/^(begin|commit);[ \t]*\r?$/gim)].map(mark => mark[1].toLowerCase()).join();
  if (marks !== '' && marks !== 'begin,commit') throw new Error(`${name}: unexpected transaction commands`);
  return sql.replace(/^(begin|commit);/gim, '');
}

/** psql on Windows drops the line endings some updates need, so each step travels encoded and the server decodes it. */
const forPsql = steps => steps.map(step => `select convert_from(decode('${Buffer.from(step).toString('base64')}', 'base64'), 'UTF8') \\gexec\n`).join('');

export async function releaseSteps(PGlite, { apply = false } = {}) {
  const fingerprint = (await readFile(new URL('../../../supabase/baseline/fingerprint.sql', import.meta.url), 'utf8')).trim().replace(/;$/, '');
  const expected = async options => {
    const db = await buildStructure(PGlite, options);
    try { return JSON.stringify((await db.query(fingerprint)).rows[0].fp); } finally { await db.close(); }
  };
  const [before, after] = await Promise.all([expected({ through: lastApplied }), expected()]);
  const waiting = (await migrationFiles()).filter(file => file.name > lastApplied);
  const counts = `(select jsonb_build_object(${keptTables.map(table => `'${table}',(select count(*) from public.${table})`).join()}))`;
  // menu-assets is an old file area that has no migration.
  const checkStructure = (when, wanted) => `do $check$
declare
  found jsonb; wanted jsonb := ${quote(wanted)}::jsonb; differences text;
begin
  select fp::jsonb #- '{buckets,menu-assets}' into found from (${fingerprint}
) q;
  select string_agg(kind || ' ' || name, ', ') into differences from (
    select kind, name from jsonb_object_keys(wanted) kind
    cross join lateral (select jsonb_object_keys(coalesce(nullif(found->kind,'null'),'{}')) union select jsonb_object_keys(coalesce(nullif(wanted->kind,'null'),'{}'))) n(name)
    where found->kind->name is distinct from wanted->kind->name order by 1, 2 limit 20) d;
  if differences is not null then raise exception 'Nothing was changed: the structure ${when} is not as expected: %', differences; end if;
end $check$;`;
  return { count: waiting.length, steps: [
    'begin;',
    "set local lock_timeout = '5s';",
    `do $check$ begin
  if (select max(version) from supabase_migrations.schema_migrations) is distinct from '${lastRecorded}' then
    raise exception 'Nothing was changed: the update history is not as expected. The release may already be done.';
  end if;
end $check$;`,
    checkStructure('before the updates', before),
    `do $check$ begin perform set_config('release.counts', ${counts}::text, true); end $check$;`,
    ...waiting.flatMap(file => {
      const [, version, name] = /^(\d+)_(.+)\.sql$/.exec(file.name);
      return [`select 'Update ${file.name}';`, withoutTransaction(file),
        `insert into supabase_migrations.schema_migrations(version, name, statements) values ('${version}', '${name}', array[${quote(file.sql)}]);`];
    }),
    checkStructure('after the updates', after),
    `do $check$ begin
  if current_setting('release.counts')::jsonb is distinct from ${counts} then raise exception 'Nothing was changed: the updates altered the number of restaurants, dishes or files'; end if;
end $check$;`,
    apply ? 'commit;' : 'rollback;',
  ] };
}

async function main() {
  const apply = process.argv.includes('--apply');
  validateSourceDatabase(process.env);
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const root = git('rev-parse', '--show-toplevel');
  if (git('-C', root, 'status', '--porcelain', '--', 'supabase', 'scripts/admin/cart-session-qa')) throw new Error('Commit or remove local changes in supabase and this folder first');
  const { PGlite } = await import('@electric-sql/pglite');
  const { steps, count } = await releaseSteps(PGlite, { apply });
  console.log(`${apply ? 'APPLYING' : 'TRIAL (will be undone)'}: ${count} updates from commit ${git('rev-parse', '--short', 'HEAD')}`);
  const psql = spawn(process.env.ZAQOOTA_PSQL ?? 'psql', ['-X', '-q', '-At', '--set', 'ON_ERROR_STOP=1', '--set', 'VERBOSITY=terse', '-f', '-'],
    { env: { ...process.env, PGCLIENTENCODING: 'UTF8', PGCONNECT_TIMEOUT: '20' }, stdio: ['pipe', 'inherit', 'inherit'] });
  psql.stdin.on('error', () => {}); // psql stops reading at the first error; its exit code reports that.
  psql.stdin.end(forPsql(steps));
  const code = await new Promise((resolve, reject) => psql.once('error', reject).once('close', resolve));
  if (code === 0) console.log(apply ? `DONE: all ${count} updates are saved.` : `TRIAL PASSED: all ${count} updates work on this database, and all of them were undone.`);
  else throw new Error(apply
    ? 'The release stopped. Unless the connection dropped at the very end, nothing was changed. Run the trial again: it says if the release is already done.'
    : 'The trial stopped. Nothing was changed.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
