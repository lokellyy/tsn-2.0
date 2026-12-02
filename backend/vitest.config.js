import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    // Each test file gets its own in-memory MongoDB, so run files one at a time
    // to keep memory use low on laptops and CI runners.
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 120000,
  },
});
