import { readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

export function getStartupFiles(manifest, entry = 'index.html') {
  if (!manifest?.[entry]?.isEntry) throw new Error(`Vite manifest missing HTML entry: ${entry}`);
  const pending = [entry], visited = new Set(), js = new Set(), css = new Set();
  while (pending.length) {
    const key = pending.pop();
    if (visited.has(key)) continue;
    const chunk = manifest[key];
    if (!chunk?.file) throw new Error(`Vite manifest missing static chunk: ${key}`);
    visited.add(key);
    if (chunk.file.endsWith('.css')) css.add(chunk.file);
    else if (/\.[cm]?js$/.test(chunk.file)) js.add(chunk.file);
    for (const file of chunk.css ?? []) css.add(file);
    for (const imported of chunk.imports ?? []) pending.push(imported);
  }
  return { js: [...js].sort(), css: [...css].sort() };
}

function assetPath(folder, file) {
  const full = resolve(folder, file);
  const within = relative(folder, full);
  if (isAbsolute(file) || !within || within === '..' || within.startsWith('..' + sep) || isAbsolute(within)) {
    throw new Error(`Vite asset path must be inside its build folder: ${file}`);
  }
  return full;
}

// This is a build-time lower bound. Route-level dynamic chunks, images, fonts,
// network timings and main-thread cost are not represented here.
export function measureStartup(folder) {
  const manifest = JSON.parse(readFileSync(join(folder, '.vite', 'manifest.json'), 'utf8'));
  return Object.fromEntries(Object.entries(getStartupFiles(manifest)).map(([type, files]) => {
    const sizes = files.map(file => {
      const bytes = readFileSync(assetPath(folder, file));
      return { file, raw: bytes.length, gzip: gzipSync(bytes).length };
    });
    return [type, { files: sizes, raw: sizes.reduce((sum, file) => sum + file.raw, 0),
      gzip: sizes.reduce((sum, file) => sum + file.gzip, 0) }];
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(measureStartup(process.argv[2] ?? 'dist'), null, 2));
}
