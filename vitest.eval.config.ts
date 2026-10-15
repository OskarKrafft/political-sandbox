import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import path from 'path';

/**
 * The Game Master's eval (`npm run eval`, `npm run eval:live`): example ideas
 * played through the client, the route and the parsers. Live with the model
 * when `EVAL_LIVE=1`, otherwise with recorded answers. Kept apart from the
 * unit tests: a live run costs model calls and takes minutes.
 */
const env = loadEnv('development', process.cwd(), '');
const openai = Object.fromEntries(Object.entries(env).filter(([key]) => key.startsWith('OPENAI_')));

export default defineConfig({
  test: {
    environment: 'node',
    include: ['evals/**/*.eval.ts'],
    testTimeout: 400_000,
    hookTimeout: 60_000,
    // One case after another: the report reads in order, and the model is not flooded.
    fileParallelism: false,
    env: openai,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
});
