import { defineConfig } from 'vite';

// Project Pages site lives at https://djessemann.github.io/delvekeep/
export default defineConfig({
  base: '/delvekeep/',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
