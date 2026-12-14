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
const calm = (world: World): World => ({ ...world, shocks: [], crises: [] });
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

  it('lets a downturn reach them: less revenue, more municipal social spending, fewer repairs — but the Länder borrow through it (multi-round)', () => {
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
    // Their debt brake's cyclical component allows what the cycle takes: no cuts, so schools are spared.
    expect(hit.variables['laender.allowed']).toBeGreaterThan(base.variables['laender.allowed']);
    expect(hit.variables['laender.cuts']).toBe(0);
    expect(hit.variables['problem.education']).toBeCloseTo(base.variables['problem.education'], 9);
    expect(Object.values(hit.variables).every(Number.isFinite)).toBe(true);
  });

  it('starts within the Länder debt brake: 0.35 % of GDP and the cyclical component leave about 3 bn € of room', () => {
    const month = months(calm(governmentState(3).world!), 1);
    const room = month.variables['laender.allowed'] + month.variables['laender.balance'];
    expect(month.variables['laender.allowed']).toBeCloseTo(0.35 / 100 * month.variables['macro.gdp'] - 544.2 * month.variables['macro.outputGap'] / 100, 0);
    expect(room).toBeGreaterThan(1);
    expect(room).toBeLessThan(5);
    expect(month.variables['laender.cuts']).toBe(0);
  });

  it('makes the Länder cut within a year what a federal tax cut takes beyond their brake — schools pay, and the Bundesrat feels it (multi-round)', () => {
    const start = calm(governmentState(3).world!);
    const base = months(start, 24);
    const cut = withRule(start, 'corporate_tax', 'ratePct', 25);
    const after = (count: number) => months(cut, count);
    const year = after(12);
    const two = after(24);
    // 12.4 bn € less for the Länder, about 3 bn € of room: most of the rest is cut within the first year, nearly all by the second.
    expect(year.variables['laender.cuts']).toBeGreaterThan(5);
    expect(two.variables['laender.cuts']).toBeGreaterThan(year.variables['laender.cuts']);
    expect(two.variables['laender.cuts']).toBeLessThan(12.4);
    expect(two.variables['laender.spending']).toBeLessThan(base.variables['laender.spending'] - 5);
    expect(-two.variables['laender.balance']).toBeLessThan(two.variables['laender.allowed'] + 2);
    expect(two.variables['problem.education']).toBeGreaterThan(base.variables['problem.education']);
    expect(landTolerance(two)).toBeLessThan(landTolerance(base));
    // A wider Länder component (1 % of GDP) lets them borrow instead; without the debt brake there is nothing to cut.
    expect(months(withRule(cut, 'debt_brake', 'laenderLimitPct', 1), 24).variables['laender.cuts']).toBe(0);
    // A year on, before the Union's bill to restore the brake can pass (an EU deficit procedure speeds it up: October 28).
    const abolished = months(withRule(cut, 'debt_brake', 'inForce', 0), 12);
    expect(abolished.institutions.debt_brake.effective.inForce).toBe(0);
    expect(abolished.variables['laender.cuts']).toBe(0);
    expect(abolished.variables['problem.education']).toBeCloseTo(months(start, 12).variables['problem.education'], 9);
  }, 60_000);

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
    for (const id of ['laender.revenue', 'laender.stress', 'laender.cuts', 'laender.allowed', 'kommunen.social', 'kommunen.balance']) expect(rebuilt.variables[id]).toBe(world.variables[id]);
  }, 60_000);
});
