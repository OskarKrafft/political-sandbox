// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { landTolerance } from './legislation';
import { model } from './settings';

const months = (world: World, count: number) => { let current = world; for (let month = 0; month < count; month++) current = stepWorld(current); return current; };
const nudged = (world: World, id: string, by: number): World => ({ ...world, variables: { ...world.variables, [id]: world.variables[id] + by } });
/** Without random shocks, so that the comparison isolates the change. */
const calm = (world: World): World => ({ ...world, shocks: [] });
/** A rule set directly (as if enacted and in force), to compare budgets with and without it. */
const withRule = (world: World, institution: string, parameter: string, value: number): World => {
  const current = world.institutions[institution];
  return { ...world, institutions: { ...world.institutions, [institution]: { ...current, parameters: { ...current.parameters, [parameter]: value }, effective: { ...current.effective, [parameter]: value } } } };
};

describe('the Länder and the municipalities as budgets (G8)', () => {
  it('starts at the 2024 accounts: the Länder about 18 bn € short, the municipalities about 24 bn € — no stress yet', () => {
    const world = governmentState(3).world!;
    expect(world.variables['reference.laender.spending']).toBe(562.4);
    expect(world.variables['reference.kommunen.social']).toBe(84.5);
    const start = months(calm(world), 1);
    expect(start.variables['laender.balance']).toBeCloseTo(-18.2, 0);
    expect(start.variables['kommunen.balance']).toBeCloseTo(-24.2, 0);
    expect(Math.abs(start.variables['laender.stress'])).toBeLessThan(0.5);
    expect(Math.abs(start.variables['kommunen.stress'])).toBeLessThan(0.5);
  });

  it('lets a downturn reach them: less revenue, more municipal social spending, fewer repairs and schools (multi-round)', () => {
    const start = calm(governmentState(3).world!);
    const base = months(start, 24);
    const hit = months(nudged(start, 'trade.usTariff', 15), 24);
    expect(hit.variables['laender.revenue']).toBeLessThan(base.variables['laender.revenue']);
    // Budgets do not shrink with the recession: spending follows potential output, revenue the cycle.
    const fell = (id: string) => base.variables[id] - hit.variables[id];
    expect(fell('laender.spending')).toBeLessThan(0.2 * fell('laender.revenue'));
    expect(hit.variables['kommunen.social']).toBeGreaterThan(base.variables['kommunen.social']);
    expect(hit.variables['kommunen.balance']).toBeLessThan(base.variables['kommunen.balance']);
    expect(hit.variables['laender.stress']).toBeGreaterThan(base.variables['laender.stress']);
    expect(hit.variables['kommunen.stress']).toBeGreaterThan(base.variables['kommunen.stress']);
    expect(hit.variables['problem.infrastructure']).toBeGreaterThan(base.variables['problem.infrastructure']);
    expect(hit.variables['problem.education']).toBeGreaterThan(base.variables['problem.education']);
    expect(Object.values(hit.variables).every(Number.isFinite)).toBe(true);
  });

  it('passes what a federal rule raises for the Länder on: a wealth tax fills their budgets, a fifth of it the municipalities\'', () => {
    const start = calm(governmentState(3).world!);
    const base = months(start, 6);
    const taxed = months(withRule(start, 'wealth_tax', 'ratePct', 1), 6);
    const raised = taxed.variables['budget.laenderRevenue'] - base.variables['budget.laenderRevenue'];
    expect(raised).toBeGreaterThan(1);
    const c = model(start).subnational;
    const laender = taxed.variables['laender.revenue'] - base.variables['laender.revenue'];
    const kommunen = taxed.variables['kommunen.revenue'] - base.variables['kommunen.revenue'];
    expect(laender + kommunen).toBeCloseTo(raised, 1);
    expect(kommunen / (laender + kommunen)).toBeCloseTo(c.municipalShare, 1);
    expect(taxed.variables['laender.stress']).toBeLessThan(base.variables['laender.stress']);
  });

  it('makes Land governments less patient in the Bundesrat when their budgets are under stress', () => {
    const world = governmentState(3).world!;
    const base = model(world).legislation.laenderRevenueTolerance;
    expect(landTolerance(world)).toBe(base);
    const stressed = { ...world, variables: { ...world.variables, 'laender.stress': 2 } };
    expect(landTolerance(stressed)).toBeCloseTo(base * (1 - 2 * model(world).subnational.stressTolerance), 10);
    // Never below a fifth, however deep the hole; a surplus does not buy extra patience.
    expect(landTolerance({ ...world, variables: { ...world.variables, 'laender.stress': 50 } })).toBeCloseTo(base * 0.2, 10);
    expect(landTolerance({ ...world, variables: { ...world.variables, 'laender.stress': -3 } })).toBe(base);
  });

  it('replays the budgets exactly', () => {
    const world = months(governmentState(3, 11).world!, 18);
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    for (const id of ['laender.revenue', 'laender.stress', 'kommunen.social', 'kommunen.balance']) expect(rebuilt.variables[id]).toBe(world.variables[id]);
  }, 60_000);
});
