/**
 * `npm run playtest`: every party, several seeds and strategies, a full term
 * and more. Writes `playtest-output/selfplay.json` and a Markdown summary, and
 * fails on crashes, broken invariants or a month slower than the budget.
 * PLAYTEST_MONTHS, PLAYTEST_SEEDS and PLAYTEST_PARTIES narrow or widen a run.
 */
import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Party } from '@/lib/types/enums';
import { PLAYABLE_PARTIES } from '@/lib/game-data/scenario-2025';
import { selfPlay, summarize, type SelfPlayResult, type Strategy } from './selfplay';

const MONTHS = Number(process.env.PLAYTEST_MONTHS ?? 60);
const SEEDS = (process.env.PLAYTEST_SEEDS ?? '42,7').split(',').map(Number);
const PARTIES = (process.env.PLAYTEST_PARTIES?.split(',') ?? PLAYABLE_PARTIES) as Party[];
const STRATEGIES: Strategy[] = ['varied', 'first'];
/** A month the player waits for longer than this is a performance bug (the month turn's animation hides about a second). */
const MONTH_BUDGET_MS = 2000; // target 1500 once the forecasts run in a worker (now.md)

const runs: SelfPlayResult[] = [];

describe('self-play', () => {
  for (const party of PARTIES) {
    for (const seed of SEEDS) {
      for (const strategy of STRATEGIES) {
        it(`${party} · seed ${seed} · ${strategy}`, () => {
          const run = selfPlay({ party, seed, months: MONTHS, strategy });
          runs.push(run);
          const summary = summarize(run);
          console.log(JSON.stringify(summary));
          expect(run.errors, run.errors.join('\n')).toEqual([]);
          expect(summary.msP95).toBeLessThan(MONTH_BUDGET_MS);
        });
      }
    }
  }

  it('writes the report', () => {
    const dir = path.resolve(process.cwd(), 'playtest-output');
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'selfplay.json'), JSON.stringify(runs, null, 1));
    const rows = runs.map(summarize);
    const head = Object.keys(rows[0] ?? {});
    const table = [
      `| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`,
      ...rows.map(row => `| ${head.map(key => String((row as Record<string, unknown>)[key])).join(' | ')} |`),
    ].join('\n');
    const dilemmas: Record<string, number> = {};
    for (const run of runs) for (const [id, n] of Object.entries(run.dilemmas)) dilemmas[id] = (dilemmas[id] ?? 0) + n;
    const top = Object.entries(dilemmas).sort((a, b) => b[1] - a[1]).map(([id, n]) => `- ${id}: ${n}`).join('\n');
    const errors = runs.flatMap(run => run.errors.map(error => `- ${run.config.party}/${run.config.seed}/${run.config.strategy}: ${error}`)).join('\n') || '- keine';
    writeFileSync(path.join(dir, 'selfplay.md'), `# Self-play\n\n${MONTHS} Monate je Lauf.\n\n${table}\n\n## Situationen (Häufigkeit)\n\n${top}\n\n## Fehler\n\n${errors}\n`);
  });
});
