// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { enactChanges, setAssumption, stepWorld } from './engine';
import { channelShare, distributionImpact, formatDistribution, householdSegments } from './distribution';
import { changeImpact } from './legislation';
import { latestExplanation } from './explain';

const base = (): World => governmentState(2, 4).world!;
const months = (world: World, count: number) => { let current = world; for (let i = 0; i < count; i++) current = stepWorld(current); return current; };
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const impact = (world: World, ...changes: WorldChange[]) => Object.fromEntries(distributionImpact(world, changeImpact(world, changes).parameters).map(entry => [entry.segment, entry]));
const weighted = (world: World, values: Record<string, { euros: number }>) => householdSegments(world).reduce((sum, segment) => sum + segment.weight * values[segment.id].euros, 0);

describe('who wins and who loses (vision Section 7, L2)', () => {
  it('shares a channel among households by their exposure, averaging one', () => {
    const world = base();
    const shares = channelShare(world, 'wealth');
    expect(householdSegments(world).reduce((sum, segment) => sum + segment.weight * shares[segment.id], 0)).toBeCloseTo(1, 9);
    expect(shares.precarious).toBe(0);
    expect(shares.self_employed).toBeGreaterThan(3);
  });

  it('lets a VAT increase reach every household, the total matching the revenue', () => {
    const world = base();
    const vat = impact(world, set('vat', 'ratePct', 20));
    for (const entry of Object.values(vat)) expect(entry.euros).toBeLessThan(0);
    // 13 bn € a year over 41.3 million households.
    expect(weighted(world, vat)).toBeCloseTo(-13e9 / 41.3e6 / 12, 6);
    // Relative to income, lower-income households lose a larger share than the self-employed.
    expect(vat.precarious.percent).toBeLessThan(vat.self_employed.percent);
  });

  it('lets a wealth tax fall on the wealthy, with a yield that depends on its design and on avoidance', () => {
    const world = base();
    const tax = impact(world, set('wealth_tax', 'ratePct', 1));
    expect(tax.precarious.euros).toBe(0);
    expect(Math.min(...Object.values(tax).map(entry => entry.euros))).toBe(tax.self_employed.euros);
    const full = impact(setAssumption(world, 'wealth_tax_yield', 'high'), set('wealth_tax', 'ratePct', 1));
    expect(full.self_employed.euros).toBeLessThan(tax.self_employed.euros);
    // A higher personal allowance and more relief for business assets shrink the base.
    const generous = impact(world, set('wealth_tax', 'ratePct', 1), set('wealth_tax', 'exemptionMEur', 5), set('wealth_tax', 'businessRelief', 0.9));
    expect(generous.self_employed.euros).toBeGreaterThan(tax.self_employed.euros);
  });

  it('lets a higher minimum wage reach low-wage households most', () => {
    const wage = impact(base(), set('minimum_wage', 'hourlyEur', 15));
    expect(wage.precarious.euros).toBeGreaterThan(wage.urban_academics.euros);
    expect(wage.young_adults.percent).toBeGreaterThan(wage.middle_families.percent);
    expect(formatDistribution(Object.values(wage))).toMatch(/^Pro Haushalt und Monat gewinnt am meisten: Prekär Beschäftigte & Geringverdienende \+\d+ €/);
  });

  it('moves incomes once rules are in force, and voters judge the government by them (pocketbook assumption)', () => {
    const vatWorld = (option: string, count = 4) => months(enactChanges(setAssumption(base(), 'pocketbook_voting', option), [set('budget_law', 'enactedForYear', 2026), set('vat', 'ratePct', 21)], { id: 'test', title: 'Test' }).world, count);
    const strong = vatWorld('strong');
    const weak = vatWorld('weak');
    expect(strong.variables['income.precarious']).toBeLessThan(0);
    expect(strong.variables['incomeShare.precarious']).toBeCloseTo(strong.variables['income.precarious'] / 1900 * 100, 9);
    expect(strong.variables['gov.approval']).toBeLessThan(weak.variables['gov.approval']);
    // While the higher rate is phased in, the explanation names household incomes and the assumption behind them.
    const driver = latestExplanation(vatWorld('strong', 2), 'gov.approval')!.drivers.find(entry => entry.id === 'income');
    expect(driver).toMatchObject({ label: 'Einkommen der Haushalte' });
    expect(driver!.value).toBeLessThan(0);
    expect(driver!.assumptions.map(assumption => assumption.id)).toEqual(['pocketbook_voting']);
  });
});
