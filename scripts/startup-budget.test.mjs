import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertDeferredEntry, getStartupFiles, measureStartup } from './startup-budget.mjs';

const fixture = {
  'index.html': { isEntry: true, file: 'assets/index.js', imports: ['shared','vendor'], css: ['assets/main.css'], dynamicImports: ['ar','owner'] },
  shared: { file: 'assets/shared.mjs', imports: ['vendor'], css: ['assets/main.css'] },
  vendor: { file: 'assets/vendor.js', imports: ['shared'], css: ['assets/vendor.css'] },
  ar: { file: 'assets/ar.js' },
  owner: { file: 'assets/owner.js' },
};

test('counts only unique static JS and CSS in the HTML entry closure', () => {
  assert.deepEqual(getStartupFiles(fixture), {
    js: ['assets/index.js','assets/shared.mjs','assets/vendor.js'], css: ['assets/main.css','assets/vendor.css'],
  });
});
test('rejects missing entry and dangling static dependency', () => {
  assert.throws(() => getStartupFiles({}), /missing HTML entry/);
  assert.throws(() => getStartupFiles({ ...fixture, vendor: undefined }), /missing static chunk: vendor/);
});
test('measures actual files in an isolated build folder', () => {
  const folder = mkdtempSync(join(tmpdir(), 'foodlantern-startup-'));
  try {
    mkdirSync(join(folder, '.vite')); mkdirSync(join(folder, 'assets'));
    const bytes = Buffer.from('/* startup fixture */\n');
    const writeManifest = m => writeFileSync(join(folder, '.vite', 'manifest.json'), JSON.stringify(m));
    writeManifest(fixture);
    const files = getStartupFiles(fixture);
    for (const file of [...files.js, ...files.css]) writeFileSync(join(folder, file), bytes);
    const result = measureStartup(folder);
    assert.equal(result.js.raw, 3 * bytes.length);
    assert.equal(result.css.gzip, 2 * gzipSync(bytes).length);
    writeManifest({ 'index.html': { isEntry: true, file: '../other.js' } });
    assert.throws(() => measureStartup(folder), /must be inside/);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});


test('requires dish details to remain a reachable lazy chunk outside the ordinary startup closure', () => {
  const dish = 'src/components/DishDetails.tsx';
  const deferred = {
    ...fixture,
    shared: { ...fixture.shared, dynamicImports: [dish] },
    [dish]: { file: 'assets/dish.js', isDynamicEntry: true },
  };
  assert.doesNotThrow(() => assertDeferredEntry(deferred, dish));
  assert.throws(() => assertDeferredEntry(fixture, dish), /Expected a dynamic entry/);
  assert.throws(() => assertDeferredEntry({ ...deferred, shared: { ...deferred.shared, file: 'assets/dish.js' } }, dish), /in the static startup graph/);
  assert.throws(() => assertDeferredEntry({ ...deferred, shared: { ...deferred.shared, imports: ['vendor', dish] } }, dish), /in the static startup graph/);
  assert.throws(() => assertDeferredEntry({ ...deferred, shared: fixture.shared }, dish), /no lazy import/);
});

test('protected builds require dish details, owner workspace and admin workspace to stay lazy', () => {
  const folder = mkdtempSync(join(tmpdir(), 'foodlantern-protected-startup-'));
  const dish = 'src/components/DishDetails.tsx';
  const owner = 'src/components/owner/OwnerDashboard.tsx';
  const admin = 'src/components/admin/AdminPortal.tsx';
  const minimal = {
    'index.html': { isEntry: true, file: 'assets/index.js', imports: ['shared'], dynamicImports: [owner, admin] },
    shared: { file: 'assets/shared.js', dynamicImports: [dish] },
    [dish]: { file: 'assets/dish.js', isDynamicEntry: true },
    [owner]: { file: 'assets/owner.js', isDynamicEntry: true },
    [admin]: { file: 'assets/admin.js', isDynamicEntry: true },
  };
  try {
    mkdirSync(join(folder, '.vite'));
    mkdirSync(join(folder, 'assets'));
    for (const chunk of Object.values(minimal)) writeFileSync(join(folder, chunk.file), '// fixture\n');
    const run = (manifest, arg = '--require-protected-lazy') => {
      writeFileSync(join(folder, '.vite', 'manifest.json'), JSON.stringify(manifest));
      return spawnSync(process.execPath, [fileURLToPath(new URL('./startup-budget.mjs', import.meta.url)), folder, arg], { encoding: 'utf8' });
    };
    const passing = run(minimal);
    assert.equal(passing.status, 0, passing.stderr);
    assert.deepEqual(JSON.parse(passing.stdout).js.files.map(({file})=>file), ['assets/index.js','assets/shared.js']);
    for (const route of [owner, admin]) {
      const missing = run({ ...minimal, [route]: undefined });
      assert.notEqual(missing.status, 0);
      assert.ok(missing.stderr.includes(route));
      const alias = run({ ...minimal, shared: { ...minimal.shared, file: minimal[route].file } });
      assert.notEqual(alias.status, 0);
      assert.ok(alias.stderr.includes('static startup graph') && alias.stderr.includes(route));
      const noTrigger = run({ ...minimal, 'index.html': { ...minimal['index.html'], dynamicImports: [owner, admin].filter(r => r !== route) } });
      assert.notEqual(noTrigger.status, 0);
      assert.ok(noTrigger.stderr.includes('no lazy import') && noTrigger.stderr.includes(route));
    }
    // Keep the published single-dish repro switch backward compatible.
    const dishOnly = run({ ...minimal, [admin]: undefined, [owner]: undefined }, '--require-lazy-dish');
    assert.equal(dishOnly.status, 0, dishOnly.stderr);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
