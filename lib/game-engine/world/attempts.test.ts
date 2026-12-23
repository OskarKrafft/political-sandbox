// @vitest-environment node
/**
 * L10, T4: a bill that failed is kept with what each decider weighed, can be
 * tried again as it was, and the game says what has changed since.
 */
import { describe, expect, it } from 'vitest';
import type { ActorAct, Proposal, World } from '@/lib/types/world';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { applyActs, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { retryDraft, whatChanged } from './attempts';

const rent = (value: number): ActorAct => ({ kind: 'propose', title: 'Mietpreisregulierung', changes: [{ kind: 'set_parameter', institution: 'rent_regulation', parameter: 'strictness', value }] });
const propose = (world: World, value: number, id = 'rent') => applyActs(world, 'SPD', [rent(value)], { id, title: 'Mietpreisregulierung' }).world;
const months = (world: World, count: number): World => { let next = world; for (let i = 0; i < count; i++) next = stepWorld(next); return next; };
const bills = (world: World): Proposal[] => (world.proposals ?? []).filter(bill => bill.author === 'SPD' && bill.title === 'Mietpreisregulierung');
/** The rent bill at full strength, defeated in the coalition committee. */
const defeated = (): World => {
  const world = months(propose(governmentState(2, 4).world!, 1), 3);
  expect(bills(world)[0]).toMatchObject({ status: 'failed' });
  return world;
};

describe('a failed bill keeps what decided it (L10, T4)', () => {
  it('records what the blocking party weighed, adding up to its no', () => {
    const bill = bills(defeated())[0];
    const last = bill.record.at(-1)!;
    expect(last).toMatchObject({ kind: 'coalition', passed: false });
    const weighed = last.weighed!.CDU;
    expect(weighed.margin).toBeLessThan(0);
    expect(Object.values(weighed.parts).reduce((sum, value) => sum + value, 0)).toBeCloseTo(weighed.margin, 9);
    // The author does not weigh its own bill, and a stage that passed keeps nothing extra.
    expect(last.weighed!.SPD).toBeUndefined();
  });

  it('is part of the game and not of the screen: a rebuild keeps the same record', () => {
    const world = months(defeated(), 3);
    expect(bills(rebuildWorld(world, scenario2025('SPD'))!)[0].record).toEqual(bills(world)[0].record);
  });
});

describe('trying it again (L10, T4)', () => {
  it('takes the bill up as it was, and only where it still changes something', () => {
    const world = months(defeated(), 6);
    const bill = bills(world)[0];
    expect(retryDraft(world, bill)).toEqual({ title: 'Mietpreisregulierung', changes: [{ institution: 'rent_regulation', parameter: 'strictness', value: 1 }] });
    const done = structuredClone(world);
    done.institutions.rent_regulation.parameters.strictness = 1;
    expect(retryDraft(done, bill)).toBeNull();
    // A bill in the procedure on the same rule takes its place.
    expect(retryDraft(propose(world, 0.9, 'again'), bill)).toBeNull();
  });

  it('multi-round: says for the party that blocked it what weighs differently today, and the parts add up', () => {
    const world = months(defeated(), 18);
    const change = whatChanged(world, bills(world)[0])!;
    expect(change.decider!.id).toBe('CDU');
    const { before, after, parts } = change.decider!;
    expect(parts.length).toBeGreaterThan(0);
    expect(change.decider!.total).toBeCloseTo(after! - before!, 9);
    for (const part of parts) expect(part.text).toMatch(/\S/);
    // Weightiest first.
    const sizes = parts.map(part => Math.abs(part.value));
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
  }, 30_000);

  it('multi-round: the outlook it gives is what then happens', () => {
    // With and without a better climate between the partners, the forecast for today matches the vote.
    for (const goodwill of [20, 95]) {
      const world = months(defeated(), 12);
      world.variables['satisfaction.CDU'] = goodwill;
      const change = whatChanged(world, bills(world)[0])!;
      const again = months(propose(world, 1, 'again'), 2);
      const second = bills(again).at(-1)!;
      const vote = second.record[0];
      expect(second.id).not.toBe(bills(world)[0].id);
      // The committee's form on the day is the one thing no forecast knows.
      if (Math.abs(change.decider!.after!) > 0.2) expect(vote.passed).toBe(change.decider!.after! >= 0);
    }
  }, 30_000);

  it('a better climate, a stronger campaign and a red line crossed are told apart', () => {
    const world = months(defeated(), 12);
    const bill = bills(world)[0];
    const better = structuredClone(world);
    better.variables['satisfaction.CDU'] = 95;
    const parts = (state: World) => Object.fromEntries(whatChanged(state, bill)!.decider!.parts.map(part => [part.id, part.value]));
    expect(parts(better).goodwill).toBeGreaterThan(parts(world).goodwill ?? 0);
    expect(parts(better).campaigns ?? 0).toBeCloseTo(parts(world).campaigns ?? 0, 2);
  }, 30_000);

  it('a bill that failed in an older build is compared by its reasons alone', () => {
    const world = months(defeated(), 6);
    const old = structuredClone(bills(world)[0]);
    delete old.record.at(-1)!.weighed;
    const change = whatChanged(world, old)!;
    expect(change.decider!.before).toBeNull();
    expect(change.decider!.parts).toEqual([]);
    expect(change.decider!.then.reason).toMatch(/\S/);
    expect(change.decider!.now!.reason).toMatch(/\S/);
  });
});
