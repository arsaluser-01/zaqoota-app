import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {defineConfig, type Plugin} from 'vite';

/** Writes /release.json so the live site can show exactly which commit it serves. */
function releaseFile(): Plugin {
  const git = (...args: string[]) => {
    try { return execFileSync('git', args, {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim(); } catch { return null; }
  };
  return {
    name: 'release-file',
    apply: 'build',
    generateBundle() {
      const changes = git('status', '--porcelain', '--untracked-files=no');
      this.emitFile({type: 'asset', fileName: 'release.json', source: JSON.stringify({
        commit: git('rev-parse', 'HEAD') ?? process.env.VERCEL_GIT_COMMIT_SHA ?? 'unknown',
        unsavedChanges: changes === null ? 'unknown' : changes !== '',
        builtAt: new Date().toISOString(),
      }) + '\n'});
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), releaseFile()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('.', import.meta.url)),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

