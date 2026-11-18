import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Run the real patched AR mixin with mocked device/rendering boundaries.
    server: { deps: { inline: [/@google\/model-viewer/] } },
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
