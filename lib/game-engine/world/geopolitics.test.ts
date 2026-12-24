// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { crisisChances, worldAffairs } from './geopolitics';

/*
 * The world outside (December 14, 2026; vision pillar 6, L6): foreign powers
 * act on the state of the world, and what Germany decides moves that state.
 * Each test compares a world with one rule changed against the same world
 * without it, crises switched off, so the response is isolated.
 */

const months = (world: World, count: number) => { let current = world; for (let month = 0; month < count; month++) current = stepWorld(current); return current; };
const calm = (world: World): World => ({ ...world, shocks: [], crises: [] });
/** A rule in force: the parameter and its effective value, as if passed and implemented. */
const withRule = (world: World, institution: string, parameter: string, value: number): World => {
  const current = world.institutions[institution];
  return { ...world, institutions: { ...world.institutions, [institution]: { ...current, parameters: { ...current.parameters, [parameter]: value }, effective: { ...current.effective, [parameter]: value } } } };
};
const assume = (world: World, id: string, option: string): World => ({ ...world, assumptions: { ...world.assumptions, [id]: { ...world.assumptions[id], current: option } } });
const GEO = ['geo.ukraine', 'geo.russia', 'geo.hybrid', 'geo.usCommitment', 'geo.usPressure', 'geo.chinaTension', 'geo.chinaControls'];

describe('the world outside: foreign powers as actors (vision pillar 6, L6)', () => {
  it('starts with four foreign powers, the Ukraine war as an issue on the agenda, and a list of crises', () => {
    const world = governmentState(2).world!;
    for (const power of ['usa', 'russia', 'china', 'ukraine']) expect(world.actors[power]?.kind).toBe('foreign_power');
    expect(world.issues.ukraine_russia?.attention).toBe('agenda');
    expect(world.crises?.map(crisis => crisis.id)).toEqual(expect.arrayContaining(['russia-offensive', 'sabotage', 'us-tariffs', 'us-aid-halt', 'rare-earths', 'ceasefire']));
    for (const institution of ['ukraine_aid', 'eu_countertariffs', 'china_derisking']) expect(world.institutions[institution]).toBeDefined();
  });

  it('stays where it is when Berlin changes nothing and no crisis comes (multi-round)', () => {
    const start = calm(governmentState(2).world!);
    const later = months(start, 36);
    // A war that goes on wears Ukraine down a little (T5.3): the front and what follows from it may drift by less than a hundredth.
    for (const id of GEO) expect(Math.abs(later.variables[id] - start.variables[id])).toBeLessThan(['geo.ukraine', 'geo.russia', 'geo.threat', 'geo.hybrid'].includes(id) ? 0.01 : 1e-6);
    expect(later.variables['trade.usTariff']).toBeCloseTo(start.variables['trade.usTariff'], 6);
  }, 60_000);

  it('lets more aid and long-range weapons strengthen Ukraine — and draw Russia\'s hybrid answer', () => {
    const start = calm(governmentState(2).world!);
    const base = months(start, 24);
    const aided = months(withRule(withRule(start, 'ukraine_aid', 'bnPerYear', 16), 'ukraine_aid', 'longRange', 1), 24);
    expect(aided.variables['geo.ukraine']).toBeGreaterThan(base.variables['geo.ukraine'] + 0.03);
    expect(aided.variables['geo.russia']).toBeLessThan(base.variables['geo.russia']);
    expect(aided.variables['geo.hybrid']).toBeGreaterThan(base.variables['geo.hybrid'] + 0.03);
    expect(aided.variables['geo.threat']).toBeDefined();
  }, 60_000);

  it('lets the player decide how hard Moscow answers (L8): the same aid draws less sabotage if Russia bluffs', () => {
    const start = withRule(withRule(calm(governmentState(2).world!), 'ukraine_aid', 'bnPerYear', 16), 'ukraine_aid', 'longRange', 1);
    const bluff = months(assume(start, 'russia_escalation', 'bluff'), 18);
    const escalates = months(assume(start, 'russia_escalation', 'escalates'), 18);
    expect(escalates.variables['geo.hybrid']).toBeGreaterThan(bluff.variables['geo.hybrid'] + 0.03);
  }, 60_000);

  it('lets defence spending at the alliance\'s demand ease Washington, deter Moscow and bring tariffs no lower than the start', () => {
    const start = calm(governmentState(2).world!);
    const base = months(start, 24);
    const armed = months(withRule(start, 'defence_budget', 'pctGdp', 3.5), 24);
    expect(armed.variables['geo.usPressure']).toBeLessThan(base.variables['geo.usPressure'] - 0.1);
    expect(armed.variables['geo.russia']).toBeLessThan(base.variables['geo.russia']);
    expect(armed.variables['geo.hybrid']).toBeLessThan(base.variables['geo.hybrid']);
    expect(armed.variables['trade.usTariff']).toBeGreaterThanOrEqual(start.variables['reference.trade.usTariff'] - 1e-9);
  }, 60_000);

  it('lets EU counter-tariffs work either way, as the player\'s assumption says (L8)', () => {
    const start = withRule(calm(governmentState(2).world!), 'eu_countertariffs', 'pct', 25);
    const backsDown = months(assume(start, 'countertariff_response', 'backs_down'), 18);
    const escalates = months(assume(start, 'countertariff_response', 'escalates'), 18);
    expect(escalates.variables['geo.usPressure']).toBeGreaterThan(backsDown.variables['geo.usPressure'] + 0.05);
    expect(escalates.variables['trade.usTariff']).toBeGreaterThan(backsDown.variables['trade.usTariff']);
    // Counter-tariffs make imports dearer whatever Washington does.
    expect(escalates.variables['macro.inflation']).toBeGreaterThan(months(calm(governmentState(2).world!), 18).variables['macro.inflation']);
  }, 60_000);

  it('lets de-risking from China cost tension and spare industry when Beijing restricts exports', () => {
    const start = calm(governmentState(2).world!);
    const controls = (world: World): World => ({ ...world, variables: { ...world.variables, 'geo.chinaControls': 0.8 } });
    const exposed = months(controls(start), 6);
    // Its second suppliers deliver by now (while they are being built: china-trade.test.ts).
    const law = withRule(start, 'china_derisking', 'level', 1);
    const derisked = months(controls({ ...law, variables: { ...law.variables, 'geo.suppliers': 1 } }), 6);
    expect(derisked.variables['geo.chinaTension']).toBeGreaterThan(exposed.variables['geo.chinaTension']);
    expect(derisked.variables['geo.supplyHit']).toBeLessThan(exposed.variables['geo.supplyHit']);
    expect(derisked.variables['macro.outputGap']).toBeGreaterThan(exposed.variables['macro.outputGap']);
    // Export controls fade.
    expect(months(exposed, 24).variables['geo.chinaControls']).toBeLessThan(0.3);
  }, 60_000);

  it('makes crises likelier where the world grew dangerous: sabotage after weapons, tariffs while Washington presses', () => {
    const world = governmentState(2).world!;
    const chance = (w: World, id: string) => crisisChances(w).find(entry => entry.template.id === id)?.chance ?? 0;
    const tense = { ...world, variables: { ...world.variables, 'geo.hybrid': 0.8, 'geo.usPressure': 0.8 } };
    expect(chance(tense, 'sabotage')).toBeGreaterThan(chance(world, 'sabotage'));
    expect(chance(tense, 'us-tariffs')).toBeGreaterThan(chance(world, 'us-tariffs'));
    const total = crisisChances(world).reduce((sum, entry) => sum + entry.chance, 0);
    // About one crisis a year at the start: rare enough to matter, frequent enough to be met.
    expect(total * 12).toBeGreaterThan(0.6);
    expect(total * 12).toBeLessThan(2.5);
  });

  it('draws crises from the seeded world as acts of a foreign power, names them in the press, and replays them exactly', () => {
    let found: World | null = null;
    for (let seed = 1; seed <= 200 && !found; seed++) {
      let world = governmentState(2, seed).world!;
      for (let month = 0; month < 24 && !found; month++) {
        world = stepWorld(world);
        if (world.log.some(entry => entry.kind === 'shock' && entry.crisis && entry.round === world.meta.round)) found = world;
      }
    }
    expect(found).not.toBeNull();
    const world = found!;
    const entry = world.log.find(candidate => candidate.kind === 'shock' && candidate.crisis && candidate.round === world.meta.round)!;
    expect(entry.kind === 'shock' && world.actors[entry.power ?? '']?.kind).toBe('foreign_power');
    expect(world.narratives.some(narrative => narrative.sourceLogId === entry.id)).toBe(true);
    const later = months(world, 3);
    expect(rebuildWorld(later, SCENARIO_2025)!.variables).toEqual(later.variables);
    expect(Object.values(later.variables).every(Number.isFinite)).toBe(true);
  }, 120_000);

  it('shows the world outside on one screen: powers, gauges, levers, the crisis that looms', () => {
    const affairs = worldAffairs(governmentState(2).world!)!;
    expect(affairs.powers.map(power => power.id)).toEqual(['usa', 'russia', 'china', 'ukraine']);
    expect(affairs.gauges.length).toBe(4);
    for (const gauge of affairs.gauges) {
      expect(gauge.value).toBeGreaterThanOrEqual(0);
      expect(gauge.value).toBeLessThanOrEqual(1);
    }
    expect(affairs.levers.length).toBeGreaterThanOrEqual(3);
    // How each government sees Berlin at the start: Moscow hostile, Kyiv close, Washington and Beijing waiting.
    expect(Object.fromEntries(affairs.powers.map(power => [power.id, power.mood]))).toEqual({ usa: 'abwartend', russia: 'feindselig', china: 'abwartend', ukraine: 'eng verbunden' });
  });

  it('remembers Berlin\'s gestures: a concession to Washington warms the relation and eases its pressure, then fades (multi-round)', () => {
    const start = calm(governmentState(2).world!);
    const usa = start.actors.usa;
    const gesture = { ...start, actors: { ...start.actors, usa: { ...usa, memory: [...usa.memory, { id: 'test:deal', round: start.meta.round, from: 'SPD', kind: 'concession' as const, size: 2 as const, issue: 'economy_industry', note: 'Deal' }] } } };
    const soon = months(gesture, 3);
    expect(soon.variables['geo.relation.usa']).toBeGreaterThan(months(start, 3).variables['geo.relation.usa'] + 0.2);
    expect(soon.variables['geo.usPressure']).toBeLessThan(months(start, 3).variables['geo.usPressure']);
    expect(months(soon, 30).variables['geo.relation.usa']).toBeLessThan(soon.variables['geo.relation.usa']);
  }, 60_000);
});
