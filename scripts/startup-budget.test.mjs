import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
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
