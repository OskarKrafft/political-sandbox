/**
 * Does good governing pay off? (G58) The SPD governs a full term with the same
 * advisers under strategies from passive to forecast-best; the end poll, the
 * approval and the record show whether the player's choices reach the public.
 * REWARD_SEEDS / REWARD_STRATEGIES / REWARD_MONTHS narrow a run.
 */
import { describe, it } from 'vitest';
import { mkdirSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { selfPlay, type Strategy } from './selfplay';

const MONTHS = Number(process.env.REWARD_MONTHS ?? 46);
const SEEDS = (process.env.REWARD_SEEDS ?? '42,7,3,11').split(',').map(Number);
const STRATEGIES = (process.env.REWARD_STRATEGIES ?? 'best,worst,passive,first').split(',') as Strategy[];

describe('reward', () => {
  for (const seed of SEEDS) for (const strategy of STRATEGIES) {
    it(`SPD · ${seed} · ${strategy}`, () => {
      // Poll drivers summed over thirds of the term: where the player's standing comes from.
      const windows: Record<string, number>[] = [{}, {}, {}];
      let month = 0;
      const series: { approval: number[]; stability: number[]; record: number[]; enacted: number[] } = { approval: [], stability: [], record: [], enacted: [] };
      const run = selfPlay({ party: 'SPD', seed, months: MONTHS, strategy, onMonth: state => {
        const w = state.world!;
        series.approval.push(Math.round(w.variables['gov.approval'] * 10) / 10);
        series.stability.push(Math.round((w.variables['coalition.stability'] ?? 0) * 10) / 10);
        series.record.push(Math.round(Object.keys(w.variables).filter(k => k.startsWith('record.')).reduce((sum, k) => sum + w.variables[k], 0) * 1000) / 1000);
        series.enacted.push((w.proposals ?? []).filter(p => p.author === 'SPD' && p.status === 'enacted').length);
        const explanation = w.trace.at(-1)?.metrics['poll.SPD'];
        const bucket = windows[Math.min(2, Math.floor(month++ / 16))];
        for (const driver of explanation?.drivers ?? []) bucket[driver.id] = (bucket[driver.id] ?? 0) + driver.value;
      } });
      const world = run.final!.world!;
      const v = world.variables;
      const own = (world.proposals ?? []).filter(p => p.author === 'SPD');
      const record = Object.keys(v).filter(k => k.startsWith('record.')).reduce((s, k) => s + v[k], 0);
      const drivers = Object.fromEntries(Object.keys(v).filter(k => k.startsWith('problem.')).map(k => [k.slice(8), Math.round((v[k] - (v[`reference.${k}`] ?? v[k])) * 100) / 100]));
      const row = {
        seed, strategy, months: run.monthsPlayed, errors: run.errors.length,
        pollStart: run.poll[0], pollMax: Math.max(...run.poll), pollEnd: run.poll.at(-1),
        approval: Math.round(v['gov.approval'] * 10) / 10, stability: Math.round((v['coalition.stability'] ?? 0) * 10) / 10,
        enacted: own.filter(p => p.status === 'enacted').length, failed: own.filter(p => p.status === 'failed').length,
        record: Math.round(record * 1000) / 1000, elections: run.elections.map(e => Math.round((e.shares as Record<string, number>).SPD * 10) / 10).join('/'),
        problems: drivers,
        drivers: windows.map(w => Object.fromEntries(Object.entries(w).filter(([, v]) => Math.abs(v) > 0.05).map(([k, v]) => [k, Math.round(v * 10) / 10]))),
      };
      console.log('REWARD', JSON.stringify(row));
      const dir = path.resolve(process.cwd(), 'playtest-output');
      mkdirSync(dir, { recursive: true });
      appendFileSync(path.join(dir, `reward-${process.env.REWARD_TAG ?? 'run'}.jsonl`), JSON.stringify({ ...row, poll: run.poll, ...series }) + '\n');
    });
  }
});
