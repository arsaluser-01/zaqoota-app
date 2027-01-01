// The release applies every waiting update or none, and refuses a database it does not recognise.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { buildStructure } from '../../scripts/admin/cart-session-qa/structure.mjs';
import { lastApplied, releaseSteps, withoutTransaction } from '../../scripts/admin/cart-session-qa/release-updates.mjs';

const { PGlite } = await import(process.argv[2] ? pathToFileURL(process.argv[2]).href : '@electric-sql/pglite');
const [db, { steps, count }] = await Promise.all([buildStructure(PGlite, { through: lastApplied }), releaseSteps(PGlite, { apply: true })]);
assert.equal(steps.at(-1), 'commit;');
const run = list => db.exec(list.join('\n'));
await db.exec(`create schema supabase_migrations;
  create table supabase_migrations.schema_migrations(version text primary key, statements text[], name text);
  insert into supabase_migrations.schema_migrations values ('20261114125735');
  insert into storage.buckets(id, name, public) values ('menu-assets', 'menu-assets', true);
  insert into public.restaurants(slug, name) values ('kept', 'Kept');`);
const state = async () => (await db.query(`select (select count(*)::int from supabase_migrations.schema_migrations) as history,
  (select count(*)::int from public.restaurants) as restaurants, to_regnamespace('zaqoota_orders') is not null as updated`)).rows[0];
const unchanged = { history: 1, restaurants: 1, updated: false };
const refused = async (list, message) => { await assert.rejects(run(list), message); await db.exec('rollback'); assert.deepEqual(await state(), unchanged); };

await run([...steps.slice(0, -1), 'rollback;']); // what the trial sends
assert.deepEqual(await state(), unchanged);

const last = steps.findLastIndex(step => step.startsWith("select 'Update "));
const withExtra = sql => steps.toSpliced(last, 0, sql);
await refused(withExtra('select 1/0;'), /division by zero/);
await refused(withExtra('delete from public.restaurants;'), /altered the number/);
await refused(withExtra('create table public.surprise();'), /after the updates is not as expected.*surprise/);
await db.exec('create table public.surprise()');
await refused(steps, /before the updates is not as expected.*surprise/);
await db.exec('drop table public.surprise');

await run(steps);
assert.deepEqual(await state(), { history: 1 + count, restaurants: 1, updated: true });
await assert.rejects(run(steps), /already be done/);
await db.close();
assert.throws(() => withoutTransaction({ name: 'x', sql: 'begin;\nselect 1;' }), /unexpected transaction/);
console.log('PASS: the release applies every update or none, and refuses an unknown database');
