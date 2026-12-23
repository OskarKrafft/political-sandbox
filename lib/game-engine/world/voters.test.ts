// @vitest-environment node
/** L10, T4: what a party's own voters have come to want, and how far it gets used to a law it did not want. */
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { createWorld, enactChanges, setAssumption, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { habituated, voterDemand, VOTERS_SINCE } from './voters';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const base = (): World => governmentState(2, 4).world!;
const months = (world: World, count: number): World => { let next = world; for (let i = 0; i < count; i++) next = stepWorld(next); return next; };
const homes = (world: World) => enactChanges(world, [set('public_housing', 'bnPerYear', 10)], { id: 'law', title: 'Wohnungsbau' }).world;
const MORE = { housing: 0.1 };

describe('parties and their voters (L10, T4)', () => {
  it('changes no judgement at the start: what voters thought then is part of where a party stands', () => {
    expect(voterDemand(base(), 'CDU', MORE)).toBe(0);
    expect(voterDemand(months(base(), 1), 'CDU', MORE)).toBe(0);
  });

  it('multi-round: moves with the voters, within its bound and as far as parties are taken to follow', () => {
    const demand = (option: string) => voterDemand(months(setAssumption(months(base(), 1), 'voter_responsiveness', option), 24), 'CDU', { housing: 0.3 });
    const [hardly, largely] = [demand('hardly'), demand('largely')];
    expect(hardly).not.toBe(0);
    expect(Math.abs(largely)).toBeGreaterThan(Math.abs(hardly));
    expect(Math.abs(largely)).toBeLessThanOrEqual(0.25 + 1e-9);
  }, 30_000);

  it('counts tenants louder when their association grows, for those who want more', () => {
    const world = months(base(), 1);
    const grown = structuredClone(world);
    grown.variables['organisation.members.mieterbund'] *= 2;
    const [as, louder] = [world, grown].map(entry => voterDemand(stepWorld(entry), 'SPD', MORE));
    expect(louder).toBeGreaterThan(as);
  });
});

describe('getting used to a law (L10, T4)', () => {
  it('multi-round: an opponent moves part of the way to the course it lives with, never past it; who wanted more keeps wanting it', () => {
    const start = months(base(), 1);
    const world = months(homes(start), 48);
    const course = world.variables['policy.housing'];
    const ideal = (party: string) => world.actors[party].preferences.ideal.housing;
    expect(course).toBeGreaterThan(start.variables['policy.housing']);
    const now = habituated(world, world.actors.CDU, 'housing', ideal('CDU'));
    expect(now).toBeGreaterThan(ideal('CDU'));
    expect(now).toBeLessThan(course);
    expect(ideal('LINKE')).toBeGreaterThan(course);
    expect(habituated(world, world.actors.LINKE, 'housing', ideal('LINKE'))).toBe(ideal('LINKE'));
    // The programme itself does not change.
    expect(ideal('CDU')).toBe(start.actors.CDU.preferences.ideal.housing);
  }, 30_000);

  it('does not happen where the player holds that reforms wear out consent', () => {
    const world = months(homes(setAssumption(months(base(), 1), 'reform_habituation', 'hardly')), 24);
    expect(habituated(world, world.actors.CDU, 'housing', 0.3)).toBe(0.3);
  }, 30_000);
});

describe('replay and older games (L10, T4)', () => {
  it('rebuilds to the same state', () => {
    const world = months(base(), 6);
    expect(rebuildWorld(world, scenario2025('SPD'))!.voters).toEqual(world.voters);
  }, 30_000);

  it('leaves games begun earlier as they were', () => {
    const earlier = months(createWorld(scenario2025('SPD'), { ...structuredClone(base().meta.start!), model: VOTERS_SINCE - 1 }), 3);
    expect(earlier.voters).toBeUndefined();
    expect(earlier.assumptions.voter_responsiveness).toBeUndefined();
    expect(earlier.assumptions.reform_habituation).toBeUndefined();
    expect(voterDemand(earlier, 'CDU', MORE)).toBe(0);
    expect(habituated(earlier, earlier.actors.CDU, 'housing', 0.3)).toBe(0.3);
  }, 30_000);
});
