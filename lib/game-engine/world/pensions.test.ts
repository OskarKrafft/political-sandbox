// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { calendarMonth, calendarYear } from './fiscal';
import { model } from './settings';
import { pensionOutlook } from './pensions';

/** Without random shocks, so that the comparison isolates the change. */
const calm = (world: World): World => ({ ...world, shocks: [], crises: [] });
/** A rule set directly (as if enacted and in force), to compare the fund with and without it. */
const withRule = (world: World, institution: string, parameter: string, value: number): World => {
  const current = world.institutions[institution];
  return { ...world, institutions: { ...world.institutions, [institution]: { ...current, parameters: { ...current.parameters, [parameter]: value }, effective: { ...current.effective, [parameter]: value } } } };
};
/** The world month by month to January 2030, with each January's state. */
function run(start: World) {
  let world = start;
  const januaries: Record<number, World> = {};
  const octobers: Record<number, World> = {};
  while (calendarYear(world, world.meta.round) < 2030 || calendarMonth(world.meta.round) !== 1) {
    world = stepWorld(world);
    if (calendarMonth(world.meta.round) === 1) januaries[calendarYear(world, world.meta.round)] = world;
    if (calendarMonth(world.meta.round) === 10) octobers[calendarYear(world, world.meta.round)] = world;
  }
  return { world, januaries, octobers, rate: (year: number) => januaries[year].variables['pension.rate'] };
}

describe('the statutory pension insurance as a fund (G8)', () => {
  const start = calm(governmentState(3).world!);
  const base = run(start);

  it('starts at the 2024 accounts: 305 bn € contributions, 88 bn € federal grants, 397 bn € spending, a reserve of 1.5 months', () => {
    expect(start.variables['pension.rate']).toBe(18.6);
    expect(start.variables['reference.pension.base']).toBeCloseTo(305.34 / 18.6 * 100, 6);
    const month = stepWorld(start);
    expect(month.variables['pension.contributions']).toBeGreaterThan(300);
    expect(month.variables['pension.contributions']).toBeLessThan(330);
    expect(month.variables['pension.spending']).toBeGreaterThan(395);
    expect(month.variables['pension.reserveMonths']).toBeGreaterThan(1);
    expect(month.variables['pension.reserveMonths']).toBeLessThan(1.6);
  });

  it('sets the rate by the formula each January and follows the official projection to 2030 (multi-round)', () => {
    // Rentenversicherungsbericht 2025, with the level held at 48 %: 18.6 % through 2027, 19.8 % in 2028, 20.0 % in 2029, 20.1 % in 2030.
    for (const [year, official] of [[2026, 18.6], [2027, 18.6], [2028, 19.8], [2029, 20.0], [2030, 20.1]] as const) {
      expect(Math.abs(base.rate(year) - official)).toBeLessThanOrEqual(0.3);
    }
    // In steps of a tenth, and the reserve stays within the corridor's floor after the formula has set the year.
    for (const january of Object.values(base.januaries)) {
      const rate = january.variables['pension.rate'];
      expect(Math.abs(rate * 10 - Math.round(rate * 10))).toBeLessThan(1e-6);
      expect(january.variables['pension.reserveMonths']).toBeGreaterThanOrEqual(model(start).pensions.corridorLow);
    }
    const decisions = (world: World) => world.log.flatMap(entry => entry.kind === 'decision' && entry.id.startsWith('pension:') ? [entry] : []);
    const raised = decisions(base.world).find(entry => entry.title.includes('steigt auf'));
    expect(raised?.title).toMatch(/^Rentenbeitrag steigt auf \d+,\d % \(20\d\d\)$/);
    expect(raised?.description).toContain('§ 158 SGB VI');
    expect(Object.values(base.world.variables).every(Number.isFinite)).toBe(true);
  }, 60_000);

  it('estimates in the autumn what the formula will set in January', () => {
    for (const year of [2026, 2027, 2028]) {
      const outlook = pensionOutlook(base.octobers[year])!;
      expect(Math.abs(outlook.rate - base.rate(year + 1))).toBeLessThanOrEqual(0.1 + 1e-9);
    }
    expect(pensionOutlook({ ...start, variables: Object.fromEntries(Object.entries(start.variables).filter(([id]) => !id.startsWith('pension.'))) })).toBeNull();
  });

  it('makes a level of 50 % cost contributions: higher rates every year, less in wages, more for pensioners', () => {
    const level = run(withRule(start, 'pension_level', 'levelPct', 50));
    for (const year of [2027, 2028, 2029, 2030]) expect(level.rate(year)).toBeGreaterThan(base.rate(year));
    expect(level.rate(2030) - base.rate(2030)).toBeGreaterThan(0.3);
    expect(level.world.variables['income.industrial_workers']).toBeLessThan(base.world.variables['income.industrial_workers']);
    expect(level.world.variables['income.pensioners']).toBeGreaterThan(base.world.variables['income.pensioners']);
  }, 60_000);

  it('lets a cap hold the rate at 20 %: the federal budget pays the rest and borrows more', () => {
    const capped = run(withRule(start, 'pension_insurance', 'rateCapActive', 1));
    for (const january of Object.values(capped.januaries)) expect(january.variables['pension.rate']).toBeLessThanOrEqual(20 + 1e-9);
    expect(capped.world.variables['pension.neededRate']).toBeGreaterThan(20);
    expect(capped.world.variables['pension.extraSubsidy']).toBeGreaterThan(1);
    expect(capped.world.variables['budget.borrowing']).toBeGreaterThan(base.world.variables['budget.borrowing']);
    expect(capped.world.log.some(entry => entry.kind === 'decision' && entry.id.startsWith('pension:') && entry.description.includes('den Unterschied zahlt der Bund'))).toBe(true);
  }, 60_000);

  it('phases a later retirement age in two months a year, and the rate rises less', () => {
    const later = run(withRule(start, 'pension_insurance', 'retirementAge', 69));
    expect(later.januaries[2026].variables['pension.retirementAge']).toBeCloseTo(67 + 1 / 6, 9);
    expect(later.januaries[2030].variables['pension.retirementAge']).toBeCloseTo(67 + 5 / 6, 9);
    expect(base.januaries[2030].variables['pension.retirementAge']).toBe(67);
    expect(later.rate(2030)).toBeLessThan(base.rate(2030) - 0.2);
  }, 60_000);

  it('replays the fund exactly', () => {
    let world = governmentState(3, 11).world!;
    for (let month = 0; month < 14; month++) world = stepWorld(world);
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    for (const id of ['pension.rate', 'pension.reserve', 'pension.retirementAge', 'pension.grants']) expect(rebuilt.variables[id]).toBe(world.variables[id]);
  }, 60_000);
});
