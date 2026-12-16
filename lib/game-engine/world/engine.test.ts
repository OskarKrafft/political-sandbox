import { describe, expect, it } from 'vitest';
import type { ActorAct, World, WorldChange } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { applyActs, checkInvariants, createWorld, enactChanges, replay, setAssumption, stepWorld, type ReplayEntry, type WorldStart } from './engine';
import { MechanicViolation, runMechanic, type MechanicDefinition } from './context';
import { CORE_MECHANICS } from './mechanics';
import { forecastAlternatives } from './forecast';
import { latestExplanation } from './explain';
import { declaredStance } from './model';

const START: WorldStart = {
  seed: 11,
  round: 1,
  coalition: { partners: ['CDU', 'SPD'], leadingParty: 'CDU', ministryAllocation: { Finanzen: 'SPD', 'Arbeit & Soziales': 'SPD', Wohnen: 'SPD', Wirtschaft: 'CDU', Inneres: 'CDU' } },
  agreement: { policyPriorities: { wirtschaft_arbeit_finanzen: { level: 'high', owningParty: 'SPD' }, staat_gesellschaft_recht: { level: 'high', owningParty: 'CDU' } } },
  targets: {
    polls: { CDU: 33, AFD: 24.1, SPD: 19, GRUNE: 13.5, LINKE: 10.2, FDP: 3.5, BSW: 3.7, SSW: 0.2 },
    approval: 40, members: 65, wings: { jusos: 70, seeheimer: 60, parlamentarische_linke: 65 }, stability: 70,
  },
};

const world = (overrides: Partial<WorldStart> = {}): World => createWorld(SCENARIO_2025, { ...START, ...overrides });
const steps = (start: World, count: number): World => Array.from({ length: count }).reduce<World>(current => stepWorld(current), start);
const WAGE_CHANGE: WorldChange[] = [{ kind: 'adjust_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', by: 2 }];
const MINIMUM_WAGE: ActorAct[] = [{ kind: 'propose', changes: WAGE_CHANGE }];

describe('world creation and calibration', () => {
  it('reproduces the starting standing exactly', () => {
    const w = world();
    const total = Object.values(START.targets.polls).reduce((sum, value) => sum + value, 0);
    for (const [party, value] of Object.entries(START.targets.polls)) expect(w.variables[`poll.${party}`]).toBeCloseTo(100 * value / total, 6);
    expect(w.variables['gov.approval']).toBeCloseTo(40, 6);
    expect(w.variables['members.SPD']).toBeCloseTo(0.3 * 70 + 0.3 * 60 + 0.4 * 65, 6);
    expect(w.variables['coalition.stability']).toBeCloseTo(70, 6);
    checkInvariants(w);
  });

  it('keeps metrics at their start when nothing has happened yet beyond the calibration', () => {
    const next = stepWorld(world({ seed: 99999 }));
    // One month in office moves things only slightly (problems drift, honeymoon fades).
    expect(Math.abs(next.variables['gov.approval'] - 40)).toBeLessThan(2);
    expect(Math.abs(next.variables['poll.SPD'] - world().variables['poll.SPD'])).toBeLessThan(0.5);
  });
});

describe('determinism and replay (vision pillar 9, litmus L9)', () => {
  it('produces identical worlds from the same seed and inputs', () => {
    const a = steps(applyActs(world(), 'SPD', MINIMUM_WAGE, { id: 'test', title: 'Test' }).world, 30);
    const b = steps(applyActs(world(), 'SPD', MINIMUM_WAGE, { id: 'test', title: 'Test' }).world, 30);
    expect(a).toEqual(b);
  });

  it('draws different shocks from different seeds', () => {
    const shocks = (seed: number) => steps(world({ seed }), 54).log.filter(entry => entry.kind === 'shock').map(entry => `${entry.round}:${entry.title}`);
    expect(shocks(1)).not.toEqual(shocks(2));
  }, 20_000);

  it('rebuilds the same world from its start and an ordered log of inputs', () => {
    const entries: ReplayEntry[] = [
      { kind: 'step' },
      { kind: 'acts', round: 2, actor: 'SPD', acts: MINIMUM_WAGE, source: { id: 'mw', title: 'Mindestlohn' } },
      { kind: 'step' }, { kind: 'step' },
      { kind: 'assumption', id: 'rent_control_supply', option: 'strong' },
      { kind: 'acts', round: 4, actor: 'SPD', acts: [{ kind: 'interact', target: 'CDU', interaction: 'public_conflict', size: 2 }], source: { id: 'c', title: 'Konflikt' } },
      { kind: 'step' },
    ];
    let manual = stepWorld(world());
    manual = applyActs(manual, 'SPD', MINIMUM_WAGE, { id: 'mw', title: 'Mindestlohn' }).world;
    manual = stepWorld(stepWorld(manual));
    manual = setAssumption(manual, 'rent_control_supply', 'strong');
    manual = applyActs(manual, 'SPD', [{ kind: 'interact', target: 'CDU', interaction: 'public_conflict', size: 2 }], { id: 'c', title: 'Konflikt' }).world;
    manual = stepWorld(manual);
    expect(replay(world(), entries)).toEqual(manual);
  });
});

describe('effects emerge, they are never assigned (vision pillar 3)', () => {
  it('acts change rules and memories, but no derived metric until the world runs', () => {
    const start = world();
    const derived = ['gov.approval', 'poll.SPD', 'members.SPD', 'coalition.stability', 'satisfaction.CDU'];
    const acted = applyActs(start, 'SPD', [
      ...MINIMUM_WAGE,
      { kind: 'communicate', issues: ['labour'], stance: 'platform', frame: 'profile', intensity: 'high', channel: 'press' },
      { kind: 'interact', target: 'CDU', interaction: 'public_conflict', size: 2 },
    ], { id: 'test', title: 'Test' });
    for (const id of derived) expect(acted.world.variables[id]).toBe(start.variables[id]);
    // A proposal is not a law: the rule stays until the procedure has passed it.
    expect(acted.world.institutions.minimum_wage.parameters.hourlyEur).toBeCloseTo(12.82);
    expect(acted.world.proposals).toEqual([expect.objectContaining({ author: 'SPD', procedure: 'federal_law', status: 'pending' })]);
    expect(acted.world.actors.CDU.memory).toHaveLength(1);
    // The change in words, the numbers on tap (December 16).
    expect(acted.facts.join(' ')).toContain('Vorschlag (Einspruchsgesetz): Gesetzlicher Mindestlohn: Mindestlohn deutlich höher \u2060(12,82 → 14,82 €/h)\u2060');
  });

  it('turns a rule change into a policy shift at once and into problem relief over the implementation lag', () => {
    const acted = enactChanges(world(), WAGE_CHANGE, { id: 'test', title: 'Test' }).world;
    const month1 = stepWorld(acted);
    expect(month1.variables['policy.labour']).toBeCloseTo(0.55 + 0.04 * 2, 6);
    const lag = month1.institutions.minimum_wage.implementationLag;
    expect(month1.institutions.minimum_wage.effective.hourlyEur).toBeCloseTo(12.82 + 2 / lag, 6);
    const later = steps(month1, lag);
    expect(later.institutions.minimum_wage.effective.hourlyEur).toBeCloseTo(14.82, 6);
  });

  it('lets the same act cost different actors differently: wings and partner react through their own traits', () => {
    const base = steps(world(), 2);
    const conflict = steps(applyActs(base, 'SPD', [{ kind: 'interact', target: 'CDU', interaction: 'public_conflict', size: 3 }], { id: 'x', title: 'x' }).world, 3);
    const quiet = steps(base, 3);
    expect(conflict.variables['satisfaction.CDU']).toBeLessThan(quiet.variables['satisfaction.CDU']);
    expect(conflict.variables['wing.jusos']).toBeGreaterThan(quiet.variables['wing.jusos']);
    expect(conflict.variables['wing.seeheimer']).toBeLessThan(quiet.variables['wing.seeheimer']);
  });

  it('discounts messages that are far from the government record (credibility gap)', () => {
    const start = world();
    const get = (w: World) => (id: string) => w.variables[id];
    const speech: ActorAct[] = [{ kind: 'communicate', issues: ['labour'], stance: 1, frame: 'profile', intensity: 'high', channel: 'press' }];
    const spoke = applyActs(start, 'SPD', speech, { id: 's', title: 's' }).world;
    const governed = enactChanges(spoke, [{ kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 20 }], { id: 'p', title: 'p' }).world;
    const afterTalk = stepWorld(spoke);
    const afterDelivery = stepWorld(governed);
    const platform = start.actors.SPD.preferences.ideal.labour;
    expect(declaredStance(afterDelivery, get(afterDelivery), 'SPD', 'labour') - platform)
      .toBeGreaterThan(declaredStance(afterTalk, get(afterTalk), 'SPD', 'labour') - platform);
  });

  it('makes contested assumptions change outcomes (litmus L8 groundwork)', () => {
    const rentControl: WorldChange[] = [{ kind: 'set_parameter', institution: 'rent_regulation', parameter: 'strictness', value: 0.9 }];
    const run = (option: string) => steps(enactChanges(setAssumption(world(), 'rent_control_supply', option), rentControl, { id: 'r', title: 'r' }).world, 24).variables['problem.housing'];
    expect(run('strong')).toBeGreaterThan(run('none'));
  });
});

describe('mechanic contracts (data model 2.6)', () => {
  const rogue = (overrides: Partial<MechanicDefinition>): MechanicDefinition => ({
    id: 'rogue', label: 'rogue', phase: 1, reads: [], writes: [], assumptions: [], run: () => undefined, ...overrides,
  });

  it('rejects undeclared writes, reads, randomness and capabilities', () => {
    const w = structuredClone(world());
    expect(() => runMechanic(w, rogue({ run: ctx => ctx.set('poll.SPD', 50) }), {})).toThrow(MechanicViolation);
    expect(() => runMechanic(w, rogue({ run: ctx => { ctx.get('gov.approval'); } }), {})).toThrow(MechanicViolation);
    expect(() => runMechanic(w, rogue({ run: ctx => { ctx.random(); } }), {})).toThrow(MechanicViolation);
    expect(() => runMechanic(w, rogue({ run: ctx => ctx.setNarratives([]) }), {})).toThrow(MechanicViolation);
    expect(() => runMechanic(w, rogue({ writes: ['poll.*'], run: ctx => ctx.set('poll.SPD', Number.NaN) }), {})).toThrow(MechanicViolation);
  });

  it('only lets the opinion, party and coalition mechanics write the headline metrics', () => {
    const writers = (pattern: string) => CORE_MECHANICS.filter(mechanic => mechanic.writes.some(write => write === pattern || pattern.startsWith(write.replace('*', '')))).map(mechanic => mechanic.id);
    expect(writers('gov.approval')).toEqual(['opinion']);
    expect(writers('poll.SPD')).toEqual(['opinion']);
    expect(writers('members.SPD')).toEqual(['party']);
    expect(writers('coalition.stability')).toEqual(['coalition']);
  });
});

describe('long runs stay inside the world (testing strategy: invariants)', () => {
  it('keeps every variable bounded and polls at 100 % over 200 months of mixed acts', () => {
    let w = world({ seed: 5 });
    const menu: ActorAct[][] = [
      MINIMUM_WAGE,
      [{ kind: 'communicate', issues: ['housing', 'climate_energy'], stance: 'platform', frame: 'mobilisation', intensity: 'medium', channel: 'social' }, { kind: 'mobilise', intensity: 'low' }],
      [{ kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 2 }],
      [{ kind: 'interact', target: 'wings', interaction: 'consultation', size: 2 }],
      [{ kind: 'propose', changes: [{ kind: 'adjust_parameter', institution: 'spending_restraint', parameter: 'cutsBn', by: 5 }] }],
    ];
    for (let month = 0; month < 200; month++) {
      if (month % 3 === 0) w = applyActs(w, 'SPD', menu[month % menu.length], { id: `m${month}`, title: 't' }).world;
      w = stepWorld(w);
      checkInvariants(w);
    }
    expect(w.meta.round).toBe(201);
    expect(w.trace.length).toBeLessThanOrEqual(12);
  }, 30000);
});

describe('forecasts and explanations', () => {
  it('forecasts nothing for doing nothing and something for a real act', () => {
    const w = steps(world(), 3);
    const [none, speech] = forecastAlternatives(w, 'SPD', [[], [{ kind: 'communicate', issues: ['labour'], stance: 'platform', frame: 'profile', intensity: 'high', channel: 'press' }]]);
    for (const item of none) expect(item.delta).toBeCloseTo(0, 9);
    expect(speech.find(item => item.metric === 'poll.SPD')!.delta).not.toBeCloseTo(0, 3);
  });

  it('explains a change with drivers that add up to it', () => {
    const w = steps(applyActs(steps(world(), 3), 'SPD', MINIMUM_WAGE, { id: 'x', title: 'x' }).world, 1);
    for (const metric of ['gov.approval', 'poll.SPD', 'members.SPD', 'coalition.stability']) {
      const explanation = latestExplanation(w, metric)!;
      expect(explanation).not.toBeNull();
      const total = explanation.drivers.reduce((sum, driver) => sum + driver.value, 0);
      expect(Math.abs(total - (explanation.after - explanation.before))).toBeLessThan(0.08);
      for (const driver of explanation.drivers) expect(driver.label).not.toMatch(/^[a-z_]+(:[a-z_]+)?$/);
    }
  });

  it('explains the first month too, as the move towards the level the situation implies (persona run 8: an empty "Warum?")', () => {
    const w = steps(world(), 1);
    for (const metric of ['gov.approval', 'poll.SPD', 'members.SPD', 'coalition.stability']) {
      const explanation = latestExplanation(w, metric)!;
      expect(explanation).not.toBeNull();
      expect(explanation.round).toBe(w.meta.round);
      const total = explanation.drivers.reduce((sum, driver) => sum + driver.value, 0);
      expect(Math.abs(total - (explanation.after - explanation.before))).toBeLessThan(0.08);
      for (const driver of explanation.drivers) expect(driver.label).toMatch(/^Erster Monat/);
    }
    // From the second month on, the drivers are the causes again.
    const next = steps(w, 1);
    expect(latestExplanation(next, 'poll.SPD')!.drivers.some(driver => driver.id === 'start')).toBe(false);
  });
});
