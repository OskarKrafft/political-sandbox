/**
 * `npm run bench`: the performance guard CI runs on every push. A month's
 * turn is dominated by the advisers' forecasts (about thirty world steps);
 * self-play measured 1.0 s per month before the December 3 optimisation and
 * ~0.45 s after it. The budgets below leave room for slower CI machines and
 * fail a change that brings the old cost back. The report goes to
 * `playtest-output/perf.md` and, on GitHub, to the job summary.
 */
import { describe, expect, it } from 'vitest';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Party } from '@/lib/types/enums';
import { selfPlay, summarize } from './selfplay';

const MONTHS = Number(process.env.BENCH_MONTHS ?? 12);
/** Median month (advisers' moves plus the world step), milliseconds. */
const P50_BUDGET_MS = Number(process.env.BENCH_P50_MS ?? 800);
/** The slow months (budget situations, many bills in flight). */
const P95_BUDGET_MS = Number(process.env.BENCH_P95_MS ?? 1200);

const RUNS: { party: Party; seed: number }[] = [
  { party: 'SPD', seed: 42 },   // in government from the start: the advisers forecast every month
  { party: 'GRUNE', seed: 7 },  // opposition after the election
];

const rows: ReturnType<typeof summarize>[] = [];

describe('performance: a month turn', () => {
  for (const { party, seed } of RUNS) {
    it(`${party} · seed ${seed}: within ${P50_BUDGET_MS} ms (p50) and ${P95_BUDGET_MS} ms (p95) a month`, () => {
      const run = selfPlay({ party, seed, months: MONTHS, strategy: 'varied' });
      expect(run.errors, run.errors.join('\n')).toEqual([]);
      const summary = summarize(run);
      rows.push(summary);
      expect(summary.msP50).toBeLessThan(P50_BUDGET_MS);
      expect(summary.msP95).toBeLessThan(P95_BUDGET_MS);
    });
  }

  it('writes the report', () => {
    const lines = [
      '## Performance: a month turn',
      '',
      `${MONTHS} months per run; budget p50 < ${P50_BUDGET_MS} ms, p95 < ${P95_BUDGET_MS} ms.`,
      '',
      '| party | seed | months | p50 ms | p95 ms | max ms |',
      '| --- | --- | --- | --- | --- | --- |',
      ...rows.map(row => `| ${row.party} | ${row.seed} | ${row.months} | ${row.msP50} | ${row.msP95} | ${row.msMax} |`),
      '',
    ].join('\n');
    const dir = path.resolve(process.cwd(), 'playtest-output');
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'perf.md'), lines);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines);
    console.log(lines);
  });
});
