// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { enactChanges, setAssumption, stepWorld } from './engine';
import { assumptionValue, calendarYear, fiscalImpact, programmeBudget, projectBudget, yieldScenarios, worldAssumptions } from './fiscal';
import { changeImpact } from './legislation';

const base = (round = 2): World => governmentState(round, 4).world!;
const months = (world: World, count: number) => { let current = world; for (let i = 0; i < count; i++) current = stepWorld(current); return current; };
const enact = (world: World, ...changes: WorldChange[]) => enactChanges(world, changes, { id: 'test', title: 'Test' }).world;
const adjust = (institution: string, parameter: string, by: number): WorldChange => ({ kind: 'adjust_parameter', institution, parameter, by });
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const v = (world: World, id: string) => world.variables[id];

describe('public finances and the economy (vision Section 7)', () => {
  it('starts from the 2025 federal budget, which complies with the reformed debt brake', () => {
    const world = base();
    expect(v(world, 'macro.gdp')).toBe(4430);
    // Core budget 502.55 bn € plus the special funds and defence outside the core budget.
    expect(v(world, 'budget.revenue')).toBeCloseTo(386.8 + 33.9, 6);
    expect(v(world, 'budget.spending')).toBeCloseTo(570.4, 6);
    expect(v(world, 'line.interest')).toBeCloseTo(33, 6);
    expect(v(world, 'debt.ratio')).toBeCloseTo(1720 / 4430 * 100, 6);
    expect(v(world, 'budget.gap')).toBe(0);
    expect(v(world, 'budget.room')).toBeCloseTo(0, 6);
    // Defence above 1 % of GDP and the special fund are exempt since March 2025.
    expect(v(world, 'debtBrake.defence')).toBeCloseTo(93 - 44.3, 6);
    expect(v(world, 'debtBrake.specialFund')).toBeCloseTo(37.2, 6);
    expect(v(world, 'debtBrake.structural')).toBeCloseTo(0.0035 * 4430, 6);
    // Spring 2025: no budget law for 2025 yet (provisional budget management, Art. 111 GG).
    expect(calendarYear(world)).toBe(2025);
    expect(v(world, 'budget.provisional')).toBe(1);
  });

  it('accumulates debt from borrowing and refinances it at market yields', () => {
    const start = base();
    const later = months(start, 12);
    const borrowed = later.history['budget.borrowing'].slice(1).reduce((sum, value) => sum + value / 12, 0);
    expect(v(later, 'debt.federal')).toBeCloseTo(v(start, 'debt.federal') + borrowed, 0);
    // The average rate (1.9 %) moves towards the ten-year yield (2.7 %).
    expect(v(later, 'debt.effectiveRate')).toBeGreaterThan(v(start, 'debt.effectiveRate'));
    expect(v(later, 'debt.effectiveRate')).toBeLessThan(v(later, 'macro.bondYield'));
    // Spending grows faster than revenue: without decisions a gap opens.
    expect(v(later, 'budget.gap')).toBeGreaterThan(3);
  });

  it('knows what rules cost and raise, and who receives the revenue (Art. 106 GG)', () => {
    const world = base();
    const after = (changes: WorldChange[]) => programmeBudget(world, institution => {
      const values = { ...institution.parameters };
      for (const change of changes) if (change.institution === institution.id && change.kind === 'set_parameter') values[change.parameter] = change.value;
      return values;
    }, 4430, worldAssumptions(world));
    expect(after([set('wealth_tax', 'ratePct', 1)])).toMatchObject({ federalRevenue: 0, laenderRevenue: 16 * assumptionValue(world, 'wealth_tax_yield') });
    expect(after([set('vat', 'ratePct', 20)])).toMatchObject({ federalRevenue: 6.5, laenderRevenue: 6.5 });
    expect(after([set('defence_budget', 'pctGdp', 3.1)]).spending.defence).toBeCloseTo(44.3, 6);
    expect(after([set('spending_restraint', 'cutsBn', 10)]).spending.other).toBe(-10);
  });

  it('counts what a bill would need under the debt brake, after the exemptions its spending enjoys', () => {
    const world = base();
    const impact = (changes: WorldChange[]) => fiscalImpact(world, changeImpact(world, changes).parameters)!;
    expect(impact([adjust('rail_investment', 'bnPerYear', 10)])).toMatchObject({ counted: 10, allowance: 0 });
    // Defence above 1 % of GDP does not count; neither does the special fund.
    expect(impact([adjust('defence_budget', 'pctGdp', 1)]).counted).toBeCloseTo(0, 6);
    expect(impact([adjust('infrastructure_fund', 'bnPerYear', 10)])).toMatchObject({ counted: 0, specialFund: 10 });
    expect(impact([adjust('top_income_tax', 'topRatePct', 2)]).counted).toBeCloseTo(-1.4, 6);
    // Loosening the rule itself is a change of the allowance, not of spending.
    expect(impact([set('debt_brake', 'investmentShare', 0.5)]).allowance).toBeCloseTo(0.5 * v(world, 'line.investment'), 6);
    expect(impact([set('emergency_borrowing', 'amountBn', 20), set('emergency_borrowing', 'validForYear', 2026)]).allowance).toBe(20);
    expect(impact([set('debt_brake', 'inForce', 0)]).allowance).toBeGreaterThanOrEqual(0.05 * 4430);
  });

  it('lets the debt brake institution decide what borrowing is allowed', () => {
    const reformed = months(enact(base(), set('debt_brake', 'investmentShare', 0.5)), 2);
    expect(v(reformed, 'debtBrake.investment')).toBeCloseTo(0.5 * v(reformed, 'line.investment'), 6);
    const abolished = months(enact(base(), set('debt_brake', 'inForce', 0)), 14);
    expect(v(abolished, 'budget.gap')).toBe(0);
    expect(v(abolished, 'budget.allowed')).toBe(0);
    // An emergency counts only in the year it was authorised for.
    const emergency = enact(base(10), set('emergency_borrowing', 'amountBn', 30), set('emergency_borrowing', 'validForYear', 2026));
    expect(v(months(emergency, 1), 'debtBrake.emergency')).toBe(0);
    expect(v(months(emergency, 2), 'debtBrake.emergency')).toBe(30);
  });

  it('holds back new discretionary spending under a provisional budget, but not legal entitlements', () => {
    const world = enact(base(), adjust('rail_investment', 'bnPerYear', 4), adjust('pension_level', 'levelPct', 1));
    const waiting = months(world, 3);
    expect(waiting.institutions.rail_investment.effective.bnPerYear).toBe(0);
    expect(waiting.institutions.pension_level.effective.levelPct).toBe(49);
    const budgeted = months(enact(waiting, set('budget_law', 'enactedForYear', 2026)), 4);
    expect(v(budgeted, 'budget.provisional')).toBe(0);
    expect(budgeted.institutions.rail_investment.effective.bnPerYear).toBeGreaterThan(0);
  });

  it('falls into provisional budget management when a year begins without a budget law', () => {
    const covered = enact(base(10), set('budget_law', 'enactedForYear', 2025));
    const december = months(covered, 1);
    expect(v(december, 'budget.provisional')).toBe(0);
    const january = months(december, 1);
    expect(calendarYear(january)).toBe(2026);
    expect(v(january, 'budget.provisional')).toBe(1);
    expect(january.log.at(-1)).toMatchObject({ kind: 'decision', title: 'Vorläufige Haushaltsführung: Kein Haushalt für 2026', tone: 'negative' });
    expect(january.narratives.some(narrative => narrative.frame === 'crisis' && narrative.issue === 'budget_taxes')).toBe(true);
  });

  it('lets the multiplier assumption decide how much a spending programme lifts output (L8)', () => {
    const programme = (option: string) => {
      const world = enact(setAssumption(base(), 'fiscal_multiplier', option), set('budget_law', 'enactedForYear', 2026), adjust('retraining', 'bnPerYear', 10));
      return months(world, 8);
    };
    const none = months(enact(base(), set('budget_law', 'enactedForYear', 2026)), 8);
    const low = programme('low');
    const high = programme('high');
    expect(v(high, 'macro.outputGap') - v(none, 'macro.outputGap')).toBeGreaterThan(v(low, 'macro.outputGap') - v(none, 'macro.outputGap'));
    expect(v(low, 'macro.outputGap')).toBeGreaterThan(v(none, 'macro.outputGap'));
    // Part of the cost comes back as tax revenue, more so with a higher multiplier.
    expect(v(high, 'budget.revenue')).toBeGreaterThan(v(low, 'budget.revenue'));
  });

  it('projects next year\'s budget from the enacted rules; consolidation closes the projected gap', () => {
    const world = base(5);
    const projection = projectBudget(world, 13)!;
    expect(projection.year).toBe(2026);
    expect(projection.gap).toBeGreaterThan(5);
    const consolidated = projectBudget(enact(world, adjust('spending_restraint', 'cutsBn', projection.gap + 1)), 13)!;
    expect(consolidated.gap).toBe(0);
    expect(consolidated.room).toBeGreaterThan(0);
  });
});

it('a shared tax transfer moves public receipts without creating household revenue or demand', () => {
  const world = base();
  const change = set('shared_revenue','bnPerYear',10);
  expect(fiscalImpact(world, changeImpact(world,[change]).parameters)).toMatchObject({ federalRevenue: -10, laenderRevenue: 10, borrowing: 10 });
  const a = months(world,3), b = months(enact(world, change),3);
  expect(v(b,'macro.outputGap')).toBeCloseTo(v(a,'macro.outputGap'),8);
  expect(v(b,'kommunen.revenue')-v(a,'kommunen.revenue')).toBeCloseTo(2);
  expect(v(b,'laender.revenue')-v(a,'laender.revenue')).toBeCloseTo(8);
  expect(v(b,'budget.revenue')-v(a,'budget.revenue')).toBeCloseTo(-10);
});

it('prices the same budget under each investor assumption and leaves play alone', () => {
  const w = months(base(), 12);
  const scenarios = yieldScenarios(w);
  expect(scenarios).toHaveLength(3);
  expect(scenarios.find(s => s.selected)?.interest).toBe(projectBudget(w,12)!.lines.interest);
  expect(scenarios[2].interest).toBeGreaterThan(scenarios[0].interest);
  expect(scenarios[2].rate - scenarios[0].rate).toBeLessThan(scenarios[2].yield - scenarios[0].yield);
  expect(w.assumptions.debt_yield_sensitivity.current).toBe('medium');
});
