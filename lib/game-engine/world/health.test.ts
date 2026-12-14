import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { enactChanges, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { healthOutlook } from './health';

/*
 * Health and long-term care insurance as funds (October 28): spending runs
 * ahead of wages, the additional contribution follows each January, the care
 * insurance's rate is in the law and the Bund lends what it lacks.
 */

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const calm = (): World => ({ ...governmentState(2, 42).world!, shocks: [], crises: [] });
const enact = (world: World, changes: WorldChange[]) => enactChanges(world, changes, { id: 'reform', title: 'Reform' }).world;
const until = (world: World, round: number) => { let current = world; while (current.meta.round < round) current = stepWorld(current); return current; };
const v = (world: World, id: string) => world.variables[id];

describe('health and long-term care insurance as funds', () => {
  it('starts from the accounts of 2025: 17.5 % for health with the additional contribution, 3.6 % for care, 42.3 % in all', () => {
    const world = calm();
    expect(v(world, 'health.rate')).toBeCloseTo(17.54, 6);
    expect(v(world, 'care.rate')).toBe(3.6);
    expect(v(world, 'social.contributionRate')).toBeCloseTo(18.6 + 17.54 + 3.6 + 2.6, 6);
    expect(v(world, 'health.balance')).toBe(0);
    expect(v(world, 'care.balance')).toBeCloseTo(72.83 - 73.82, 6);
  });

  it('raises the additional contribution each January as spending outgrows wages, and lends to the care insurance from 2026 (multi-round)', () => {
    const world = calm();
    // The autumn's estimate before the first January.
    const autumn = until(world, 10);
    const expected = healthOutlook(autumn)!.addOn;
    const january = until(autumn, 12);
    expect(v(january, 'health.addOn')).toBeCloseTo(expected, 6);
    // Without the 2026 loan and savings package the needed rise is about four tenths (the funds charged 3.13 % with them).
    expect(v(january, 'health.addOn')).toBeGreaterThan(3.2);
    expect(v(january, 'health.addOn')).toBeLessThan(3.6);
    expect(january.log.find(entry => entry.id === 'health:12')).toMatchObject({ kind: 'decision', tone: 'negative' });
    const later = until(january, 25);
    expect(v(later, 'health.addOn')).toBeGreaterThan(v(january, 'health.addOn'));
    // The care insurance runs down its reserve; below half a month's spending the Bund lends (2026 in reality: 3.2 bn €).
    expect(v(until(world, 11), 'care.loans')).toBe(0);
    expect(later.log.find(entry => entry.id === 'care:24')).toMatchObject({ tone: 'negative' });
    expect(v(later, 'care.loans')).toBeGreaterThan(1.5);
    expect(v(later, 'care.loans')).toBeLessThan(6);
    expect(v(later, 'care.reserve')).toBeCloseTo(0.5 * v(later, 'care.spending') / 12, 6);
  }, 60_000);

  it('lets a federal grant or a cost containment lower the contribution — the one at the budget\'s cost, the other at care\'s', () => {
    const base = until(calm(), 13);
    const granted = until(enact(calm(), [set('health_insurance', 'federalGrantBn', 24.5)]), 13);
    expect(v(base, 'health.addOn') - v(granted, 'health.addOn')).toBeGreaterThan(0.3);
    expect(v(granted, 'line.social') - v(base, 'line.social')).toBeGreaterThan(9);
    // Lower contributions leave employees more of their wages.
    const worker = Object.keys(base.variables).find(id => id.startsWith('income.') && Math.abs(v(granted, id) - v(base, id)) > 0.5)!;
    expect(v(granted, worker)).toBeGreaterThan(v(base, worker));
    const curbed = until(enact(calm(), [set('health_insurance', 'spendingCurbPct', 5)]), 26);
    const later = until(base, 26);
    expect(v(curbed, 'health.addOn')).toBeLessThan(v(later, 'health.addOn') - 0.5);
    expect(v(curbed, 'problem.care_health')).toBeGreaterThan(v(later, 'problem.care_health'));
  }, 60_000);

  it('needs no loans when the law raises the care rate, and counts both funds in the state\'s deficit', () => {
    const base = until(calm(), 26);
    const raised = until(enact(calm(), [set('care_insurance', 'ratePct', 4.2)]), 26);
    expect(v(raised, 'care.loans')).toBe(0);
    expect(v(raised, 'care.balance')).toBeGreaterThan(v(base, 'care.balance') + 10);
    expect(v(raised, 'social.contributionRate')).toBeCloseTo(v(base, 'social.contributionRate') + 0.6, 6);
    // Brussels counts the social insurance funds: the better care balance lowers the general government's deficit.
    expect(v(raised, 'gg.balance') - v(base, 'gg.balance')).toBeGreaterThan(10);
    // Higher contributions are labour costs.
    expect(v(raised, 'problem.economy_industry')).toBeGreaterThan(v(base, 'problem.economy_industry'));
  }, 60_000);

  it('replays the funds exactly', () => {
    const later = until(governmentState(2, 42).world!, 15);
    const rebuilt = rebuildWorld(later, SCENARIO_2025)!;
    expect(rebuilt.variables).toEqual(later.variables);
  }, 60_000);
});
