import { defineConfig } from 'vitest/config';
import path from 'path';

/** Self-play (`npm run playtest`): long runs of every party, kept apart from the unit tests. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['playtest/**/*.playtest.ts'],
    testTimeout: 900_000,
    fileParallelism: false,
    sequence: { concurrent: false },
  },
  resolve: { alias: { '@': path.resolve(__dirname, './') } },
});
