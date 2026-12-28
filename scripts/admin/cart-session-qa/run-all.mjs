// Runs every self-contained database test against in-memory PostgreSQL (PGlite).
// No network, hosted project or credentials. New tests in the folders below are picked up by name.
//   npm ci --ignore-scripts --prefix scripts/admin/cart-session-qa
//   node scripts/admin/cart-session-qa/run-all.mjs [name filter]
import { spawn } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { basename, dirname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const self = fileURLToPath(import.meta.url);
const pglite = fileURLToPath(import.meta.resolve('@electric-sql/pglite'));
const timeoutMs = 120_000;

if (process.argv[2] === '--one') await runOne(process.argv[3]);
else await runAll(process.argv[2] ?? '');

// Child mode, for tests that are not directly executable.
async function runOne(file) {
  const { PGlite } = await import(pathToFileURL(pglite).href);
  if (file.endsWith('.sql')) {
    const db = new PGlite();
    // PGlite's bundled stack trace hides the PostgreSQL message, so report only that.
    try { await db.exec(await readSql(file)); }
    catch (error) { throw new Error([error.message, error.where].filter(Boolean).join('\n')); }
    await db.close();
    console.log('PASS: script completed without an exception');
    return;
  }
  const checks = Object.entries(await import(pathToFileURL(file).href)).filter(([, value]) => typeof value === 'function');
  if (!checks.length) throw new Error('No exported check to run');
  for (const [, check] of checks) await check(PGlite);
}

// These scripts were written for psql; \ir (include relative file) is the only command they use.
async function readSql(file) {
  const lines = (await readFile(file, 'utf8')).split(/\r?\n/);
  const expanded = await Promise.all(lines.map(line => {
    const include = /^\\ir\s+(\S+)\s*$/.exec(line);
    return include ? readSql(join(dirname(file), include[1])) : line;
  }));
  return expanded.join('\n');
}

async function discover() {
  const list = async (folder, pattern) => (await readdir(join(root, folder)))
    .filter(name => pattern.test(name)).sort().map(name => join(root, folder, name));
  const direct = [
    ...(await list('supabase/tests', /\.local\.mjs$/)).map(file => [file, [file, pglite]]),
    ...(await list('scripts/admin/cart-session-qa', /(\.fixture|proof)\.mjs$/)).map(file => [file, [file]]),
  ];
  // *.fixture.sql files are data loaded by the matching *.local.mjs test.
  const wrapped = [
    ...await list('scripts/admin', /\.fixture\.mjs$/),
    ...(await list('supabase/tests', /\.sql$/)).filter(file => !file.endsWith('.fixture.sql')),
  ].map(file => [file, [self, '--one', file]]);
  return [...direct, ...wrapped];
}

function execute([file, args]) {
  return new Promise(resolve => {
    const started = Date.now();
    let output = '';
    let timedOut = false;
    const child = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    const collect = chunk => { output += chunk; };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('error', error => { output += error.message; });
    child.on('close', code => {
      clearTimeout(timer);
      // A test that prints nothing may have exited before checking anything.
      const reason = timedOut ? 'timed out' : code !== 0 ? `exit ${code}` : !output.trim() ? 'no output' : '';
      resolve({ name: file.slice(root.length).split(sep).join('/'), reason, output, seconds: (Date.now() - started) / 1000 });
    });
  });
}

async function runAll(filter) {
  const queue = (await discover()).filter(([file]) => basename(file).includes(filter));
  if (!queue.length) throw new Error('No database tests found');
  const total = queue.length;
  const failed = [];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const result = await execute(next);
      console.log(`${result.reason ? 'FAIL' : 'ok  '} ${result.name} (${result.seconds.toFixed(1)}s)${result.reason ? ` ${result.reason}` : ''}`);
      if (result.reason) failed.push(result);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker));
  for (const { name, output } of failed) console.error(`\n--- ${name}\n${output.slice(0, 6000)}`);
  console.log(`\n${total - failed.length} of ${total} database tests passed`);
  if (failed.length) process.exitCode = 1;
}
