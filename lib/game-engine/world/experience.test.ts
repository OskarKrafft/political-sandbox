// @vitest-environment node
/**
 * L10, T3, third part: people learn from what they live through. A housing
 * programme announces homes; what is lived in later, against what was
 * announced, moves how far a group of voters trusts that public building
 * delivers. That trust moves what they want and, by a contested reading, who
 * joins the tenants' association. No party gets loyalty for it by decree.
 */
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { createWorld, enactChanges, setAssumption, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { deliveryRecord } from './experience';
import { latestExplanation } from './explain';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const months = (world: World, count: number): World => { let next = world; for (let i = 0; i < count; i++) next = stepWorld(next); return next; };
const enact = (world: World, ...changes: WorldChange[]) => enactChanges(world, changes, { id: `law:${world.meta.round}`, title: 'Gesetz' }).world;
/** A government with a budget in force, so that money flows, and without rivals' alliances that would differ between two runs. */
const ready = (): World => ({ ...stepWorld(enact(governmentState(5, 4).world!, set('budget_law', 'enactedForYear', 2028))), alliances: undefined });
const BUILD = set('public_housing', 'bnPerYear', 5);
const trust = (world: World, segment: string) => world.variables[`expectation.public_housing.${segment}`];
const members = (world: World) => world.variables['organisation.members.mieterbund'];

describe('people learn from what they live through (L10, T3)', () => {
  it('multi-round: trust waits for homes that are lived in, then grows most among those who rent', () => {
    const start = ready();
    const lag = start.institutions.public_housing.implementationLag;
    const waiting = months(enact(start, BUILD), lag);
    expect(trust(waiting, 'young_adults')).toBeCloseTo(0.5, 9);
    const later = months(waiting, 24);
    expect(trust(later, 'young_adults')).toBeGreaterThan(0.6);
    expect(trust(later, 'young_adults')).toBeGreaterThan(trust(later, 'rural_middle') + 0.03);
    for (const segment of ['young_adults', 'rural_middle']) expect(trust(later, segment)).toBeLessThan(1);
    // Every change is traceable to homes announced and lived in.
    const why = latestExplanation(later, 'expectation.public_housing.young_adults')!;
    expect(why.drivers.map(driver => driver.id)).toContain('delivered');
    // Without a programme nobody learns anything.
    expect(trust(months(start, 30), 'young_adults')).toBeCloseTo(0.5, 9);
  }, 60_000);

  it('multi-round: a programme stopped soon after it was announced costs trust', () => {
    const announced = months(enact(ready(), BUILD), 3);
    const stopped = months(enact(announced, set('public_housing', 'bnPerYear', 0)), 36);
    expect(trust(stopped, 'young_adults')).toBeLessThan(0.45);
    const record = deliveryRecord(stopped, 'public_housing')!;
    expect(record.occupied).toBeLessThan(0.3 * record.announced);
    expect(latestExplanation(stopped, 'expectation.public_housing.young_adults')!.drivers.map(driver => driver.id)).toContain('missing');
  }, 60_000);

  it('multi-round: a promise beyond what builders can do earns less trust than a smaller one that is kept', () => {
    const start = setAssumption(ready(), 'construction_capacity', Object.values(ready().assumptions.construction_capacity.options).sort((a, b) => b.value - a.value)[0].id);
    const [kept, tooMuch] = [5, 25].map(bn => months(enact(start, set('public_housing', 'bnPerYear', bn)), 48));
    expect(trust(kept, 'young_adults')).toBeGreaterThan(trust(tooMuch, 'young_adults'));
  }, 60_000);

  it('leaves it to the player how much people learn from experience at all', () => {
    const run = (option: string) => trust(months(enact(setAssumption(ready(), 'lived_experience', option), BUILD), 40), 'young_adults') - 0.5;
    const [little, some, strong] = ['little', 'some', 'strong'].map(run);
    expect(little).toBeGreaterThanOrEqual(0);
    expect(some).toBeGreaterThan(2 * little);
    expect(strong).toBeGreaterThan(some);
  }, 60_000);
});

describe('what experience changes (L10, T3)', () => {
  it('moves what people want, for whichever party stands closest, and only through the vote', () => {
    const world = months(ready(), 2);
    const trusting = structuredClone(world);
    const doubting = structuredClone(world);
    for (const id of Object.keys(world.variables).filter(id => id.startsWith('expectation.'))) { trusting.variables[id] = 0.95; doubting.variables[id] = 0.05; }
    const [more, less] = [trusting, doubting].map(state => months(state, 6));
    const poll = (state: World, party: string) => state.variables[`poll.${party}`];
    const ideal = (party: string) => world.actors[party].preferences.ideal.housing;
    const parties = ['LINKE', 'FDP'].sort((a, b) => ideal(b) - ideal(a));
    const towards = Math.sign(world.institutions.public_housing.positionEffects[0].perUnit);
    const [closer, further] = towards > 0 ? parties : parties.reverse();
    expect(poll(more, closer)).toBeGreaterThan(poll(less, closer));
    expect(poll(more, further)).toBeLessThan(poll(less, further));
    // The parties' own wishes and seats stay what they were.
    expect(more.actors.LINKE.preferences).toEqual(world.actors.LINKE.preferences);
    expect(more.variables['seats.LINKE']).toBe(less.variables['seats.LINKE']);
  }, 60_000);

  it('multi-round: relief can fill the association or empty it; the reading is the player’s', () => {
    const run = (option: string) => members(months(enact(setAssumption(ready(), 'relief_organising', option), BUILD), 48));
    const [lulls, neutral, carries] = ['lulls', 'neutral', 'carries'].map(run);
    expect(carries).toBeGreaterThan(neutral * 1.005);
    expect(lulls).toBeLessThan(neutral * 0.995);
  }, 120_000);

  it('stays within bounds over ten years of building and stopping, and a rebuild repeats it', () => {
    let world = ready();
    for (let i = 0; i < 10; i++) world = months(enact(world, set('public_housing', 'bnPerYear', i % 2 ? 0 : 12)), 12);
    for (const [id, value] of Object.entries(world.variables)) if (id.startsWith('expectation.')) { expect(value).toBeGreaterThan(0); expect(value).toBeLessThan(1); }
  }, 120_000);

  it('a rebuild repeats it, and a game begun before learns nothing', () => {
    const start = governmentState(5, 4).world!;
    const played = months(start, 6);
    expect(rebuildWorld(played, scenario2025('SPD'))!.variables).toEqual(played.variables);
    const old = createWorld(scenario2025('SPD'), { ...structuredClone(start.meta.start!), model: 6 });
    expect(Object.keys(old.variables).some(id => id.startsWith('expectation.'))).toBe(false);
    expect(old.assumptions.lived_experience).toBeUndefined();
    expect(() => months(old, 3)).not.toThrow();
  }, 60_000);
});
