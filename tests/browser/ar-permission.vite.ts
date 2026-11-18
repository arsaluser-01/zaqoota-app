import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  plugins: [react(), tailwind()],
  resolve: { alias: [
    { find: /^\.\.\/lib\/(?:supabase|useModelDelivery)$/, replacement: fileURLToPath(new URL('./ar-permission-boundaries.ts', import.meta.url)) },
  ] },
  server: { host: '127.0.0.1', port: 3012, strictPort: true },
});
