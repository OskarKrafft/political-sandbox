// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';

const months = (world: World, count: number) => { let current = world; for (let month = 0; month < count; month++) current = stepWorld(current); return current; };
/** The same world with one state variable changed: what the change does, against the world without it. */
const nudged = (world: World, id: string, by: number): World => ({ ...world, variables: { ...world.variables, [id]: world.variables[id] + by } });
/** Without random shocks, so that the comparison isolates the change. */
const calm = (world: World): World => ({ ...world, shocks: [], crises: [] });

describe('trade, the euro and energy prices: a shock that propagates (L6, G8)', () => {
  it('starts neutral: tariffs, the euro and energy prices at their 2025 values, no impulse', () => {
    const world = governmentState(3).world!;
    expect(world.variables['reference.trade.usTariff']).toBe(1.5);
    expect(world.variables['reference.fx.eurUsd']).toBe(1.04);
    expect(world.variables['energy.price']).toBeGreaterThan(0);
    expect(Math.abs(world.variables['trade.exportGap'])).toBeLessThan(0.5);
  });

  it('lets US tariffs propagate: exports, output, jobs, industry, the budget — and fade as talks bring them down (multi-round)', () => {
    const start = calm(governmentState(3).world!);
    const base = months(start, 24);
    const hit = months(nudged(start, 'trade.usTariff', 15), 24);
    expect(hit.variables['trade.exportGap']).toBeLessThan(base.variables['trade.exportGap'] - 1);
    expect(hit.variables['macro.outputGap']).toBeLessThan(base.variables['macro.outputGap'] - 0.2);
    expect(hit.variables['macro.unemployment']).toBeGreaterThan(base.variables['macro.unemployment']);
    expect(hit.variables['problem.economy_industry']).toBeGreaterThan(base.variables['problem.economy_industry']);
    expect(hit.variables['budget.revenue']).toBeLessThan(base.variables['budget.revenue']);
    // About half the tariff is left after two years of talks.
    const left = hit.variables['trade.usTariff'] - start.variables['reference.trade.usTariff'];
    expect(left).toBeGreaterThan(5);
    expect(left).toBeLessThan(10);
    expect(Object.values(hit.variables).every(Number.isFinite)).toBe(true);
  });

  it('lets an energy price spike raise inflation and the energy problem, cost output, and fade', () => {
    const start = calm(governmentState(3).world!);
    const base = months(start, 3);
    const spike = months(nudged(start, 'energy.price', 40), 3);
    expect(spike.variables['macro.inflation']).toBeGreaterThan(base.variables['macro.inflation'] + 1);
    expect(spike.variables['macro.outputGap']).toBeLessThan(base.variables['macro.outputGap']);
    expect(spike.variables['problem.climate_energy']).toBeGreaterThan(base.variables['problem.climate_energy']);
    const later = months(spike, 24);
    expect(later.variables['energy.price'] - 100).toBeLessThan(0.2 * 40);
  });

  it('moves the euro with the ECB: a higher rate appreciates it and costs exports', () => {
    const start = calm(governmentState(3).world!);
    const tight = months(nudged(start, 'ecb.policyRate', 1), 1);
    expect(tight.variables['fx.eurUsd']).toBeGreaterThan(months(start, 1).variables['fx.eurUsd']);
    expect(tight.variables['trade.exportGap']).toBeLessThan(months(start, 1).variables['trade.exportGap']);
  });

  it('draws US tariffs as an act of the United States in the seeded world, and replays them exactly', () => {
    let found: World | null = null;
    for (let seed = 1; seed <= 400 && !found; seed++) {
      let world = governmentState(2, seed).world!;
      for (let month = 0; month < 36 && !found; month++) {
        const before = world.variables['trade.usTariff'];
        world = stepWorld(world);
        if (world.log.some(entry => entry.id === `crisis:us-tariffs:${world.meta.round}`)) {
          expect(world.variables['trade.usTariff']).toBeGreaterThan(before + 5);
          found = world;
        }
      }
    }
    expect(found).not.toBeNull();
    const later = months(found!, 6);
    expect(later.variables['trade.exportGap']).toBeLessThan(0);
    const rebuilt = rebuildWorld(later, SCENARIO_2025)!;
    expect(rebuilt.variables).toEqual(later.variables);
  }, 120_000);
});
