// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PeaceTerms, World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { lawEffectLines, projectedEffects } from '../law-effects';
import { applyActs, createWorld, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { abroad, breakdownChance, talksOutlook } from './abroad';
import { crisisChances } from './geopolitics';

/*
 * Ukraine, Russia and China with separate accounts (December 24, 2026;
 * roadmap T5.3, G51, L6): what a state can do, how competitive an economy is
 * and how people live are three numbers that can part ways. Kyiv and Moscow
 * answer terms from their own situation; Berlin can only change what is on
 * the table and what stands behind it. Crises are switched off, so that each
 * run isolates one change.
 */

const months = (world: World, count: number) => { let current = world; for (let month = 0; month < count; month++) current = stepWorld(current); return current; };
const calm = (seed = 2): World => ({ ...governmentState(seed).world!, shocks: [], crises: [] });
const withValues = (world: World, values: Record<string, number>): World => ({ ...world, variables: { ...world.variables, ...values } });
/** A rule in force: the parameter and its effective value, as if passed and implemented. */
const withRule = (world: World, institution: string, parameter: string, value: number): World => {
  const current = world.institutions[institution];
  return { ...world, institutions: { ...world.institutions, [institution]: { ...current, parameters: { ...current.parameters, [parameter]: value }, effective: { ...current.effective, [parameter]: value } } } };
};
const FRONT: PeaceTerms = { line: 'front', guarantee: false, relief: true };
const GUARANTEED: PeaceTerms = { line: 'front', guarantee: true, relief: false };
const WITHDRAWAL: PeaceTerms = { line: 'withdrawal', guarantee: true, relief: false };
/** Talks opened this month, with these terms on the table. */
const table = (world: World, terms: PeaceTerms): World => ({ ...world, war: { ...world.war!, table: { round: world.meta.round, by: 'usa', terms } } });
/** Ukraine pushes back and Russia's war economy tires. */
const RUSSIA_TIRED = { 'geo.ukraine': 0.52, 'geo.russia': 0.46, 'abroad.economy.russia': 92 };

describe('the war in Ukraine as its people, its state and its front (T5, L6)', () => {
  it('lets military and civil aid do different things: the front and the air defence, or hospitals, power and pensions (multi-round)', () => {
    const base = months(calm(), 18).variables;
    const arms = months(withRule(calm(), 'ukraine_aid', 'bnPerYear', 14), 18).variables;
    const civil = months(withRule(calm(), 'ukraine_civil_aid', 'bnPerYear', 7), 18).variables;
    const none = months(withRule(withRule(calm(), 'ukraine_aid', 'bnPerYear', 0), 'ukraine_civil_aid', 'bnPerYear', 0), 18).variables;
    // The same six billion: arms move the front more, civil aid keeps services running and people at home.
    expect(arms['geo.ukraine']).toBeGreaterThan(civil['geo.ukraine'] + 0.01);
    expect(arms['abroad.occupied']).toBeLessThan(civil['abroad.occupied']);
    expect(civil['abroad.services']).toBeGreaterThan(arms['abroad.services'] + 2);
    expect(civil['abroad.displaced']).toBeLessThan(arms['abroad.displaced']);
    expect(civil['abroad.state.ukraine']).toBeGreaterThan(base['abroad.state.ukraine']);
    // Both spare civilians; doing nothing costs them.
    expect(arms['abroad.harm']).toBeLessThan(base['abroad.harm']);
    expect(civil['abroad.harm']).toBeLessThan(base['abroad.harm']);
    expect(none['abroad.harm']).toBeGreaterThan(base['abroad.harm'] + 50);
    expect(none['abroad.displaced']).toBeGreaterThan(base['abroad.displaced'] + 0.1);
  }, 60_000);

  it('lets a state that works carry the front: civil aid holds ground too, only later', () => {
    const at = (count: number) => months(withRule(calm(), 'ukraine_civil_aid', 'bnPerYear', 10), count).variables['geo.ukraine'] - months(calm(), count).variables['geo.ukraine'];
    expect(at(24)).toBeGreaterThan(0.002);
    expect(at(24)).toBeGreaterThan(at(4) * 2);
  }, 60_000);

  it('lets Moscow\'s grip and its people\'s lives part ways, and China\'s factories and its households (separate accounts)', () => {
    const base = abroad(months(calm(), 18))!;
    // Russia presses harder: more control, a drained civilian economy, worse lives.
    const pressed = abroad(months(withValues(calm(), { 'geo.russia': 0.85, 'geo.usCommitment': 0.2 }), 18))!;
    const row = (view: typeof base, id: string) => view.countries.find(country => country.id === id)!;
    expect(row(pressed, 'russia').state).toBeGreaterThan(row(base, 'russia').state + 1);
    expect(row(pressed, 'russia').people).toBeLessThan(row(base, 'russia').people - 1);
    expect(row(pressed, 'russia').economy).toBeLessThan(row(base, 'russia').economy);
    // China sells its surplus: more competitive abroad, worse paid at home.
    const wave = abroad(months(withValues(calm(), { 'geo.chinaSurge': 0.9 }), 12))!;
    expect(row(wave, 'china').economy).toBeGreaterThan(row(base, 'china').economy + 1);
    expect(row(wave, 'china').people).toBeLessThan(row(base, 'china').people - 1);
  }, 60_000);
});

describe('talks: Kyiv and Moscow decide for themselves', () => {
  it('gives no answer that Berlin can order: each side weighs the same terms from its own situation', () => {
    const start = calm();
    // Early 2025: Moscow would take the front line and an end of sanctions, Kyiv would not without a guarantee; with one it is the other way round.
    expect(talksOutlook(start, FRONT).map(answer => [answer.power, answer.accepts])).toEqual([['ukraine', false], ['russia', true]]);
    expect(talksOutlook(start, GUARANTEED).map(answer => answer.accepts)).toEqual([true, false]);
    expect(talksOutlook(start, WITHDRAWAL).map(answer => answer.accepts)).toEqual([true, false]);
    // A tired Russia signs what it refused.
    expect(talksOutlook(withValues(start, RUSSIA_TIRED), GUARANTEED).map(answer => answer.accepts)).toEqual([true, true]);
    // Every no names its reason.
    for (const answer of talksOutlook(start, FRONT)) expect(answer.reasons.length).toBeGreaterThan(0);
    expect(talksOutlook(start, FRONT)[0].reasons.join(' ')).toMatch(/Garantie/);
  });

  it('keeps the war going when one side refuses, and says who refused and why (a refused agreement)', () => {
    const after = months(table(calm(), FRONT), 3);
    expect(after.war!.phase).toBe('war');
    expect(after.war!.table).toBeUndefined();
    expect(after.war!.last).toMatchObject({ agreed: false });
    const entry = after.log.find(candidate => candidate.kind === 'decision' && candidate.id.startsWith('talks:'))!;
    expect(entry.kind === 'decision' && entry.description).toMatch(/Kyjiw lehnt ab.*Garantie/);
    expect(after.variables['abroad.harm']).toBeGreaterThan(800);
  }, 60_000);

  it('lets a truce spare lives and leave the occupation standing (multi-round)', () => {
    const start = withValues(calm(), RUSSIA_TIRED);
    const war = months(start, 12);
    const truce = months(table(start, GUARANTEED), 12);
    expect(truce.war!.phase).toBe('ceasefire');
    expect(truce.variables['abroad.harm']).toBeLessThan(war.variables['abroad.harm'] * 0.3);
    expect(truce.variables['abroad.people.ukraine']).toBeGreaterThan(war.variables['abroad.people.ukraine']);
    // The line is the front: what is occupied stays occupied, and its people stay under occupation.
    expect(truce.variables['abroad.occupied']).toBeGreaterThan(18);
    expect(abroad(truce)!.war!.phase).toBe('ceasefire');
    // Moscow's war state loosens while its people live better: the accounts move against each other.
    expect(truce.variables['abroad.people.russia']).toBeGreaterThan(war.variables['abroad.people.russia']);
    expect(truce.variables['abroad.state.russia']).toBeLessThan(war.variables['abroad.state.russia']);
  }, 60_000);

  it('holds a truce as well as what stands behind it', () => {
    const truce = (terms: PeaceTerms, world = calm()): World => ({ ...world, war: { phase: 'ceasefire', since: world.meta.round, terms } });
    const guaranteed = breakdownChance(truce(GUARANTEED));
    expect(breakdownChance(truce(FRONT))).toBeGreaterThan(guaranteed * 1.5);
    // Deterrence backs the guarantee; without weapons for Kyiv it is worth less.
    expect(breakdownChance(truce(GUARANTEED, withValues(calm(), { 'geo.deterrence': 1 })))).toBeLessThan(guaranteed);
    expect(breakdownChance(truce(GUARANTEED, withValues(calm(), { 'geo.support': 0.7 })))).toBeGreaterThan(guaranteed);
    expect(breakdownChance(calm())).toBe(0);
  });

  it('decides on the terms the player backed, exactly as the outlook said, and replays them (preview = effect)', () => {
    const open = withValues(table(calm(), FRONT), RUSSIA_TIRED);
    const backed = applyActs(open, 'SPD', [{ kind: 'terms', terms: GUARANTEED }], { id: 'test', title: 'Garantie' }).world;
    expect(backed.war!.table!.terms).toEqual(GUARANTEED);
    const outlook = talksOutlook(backed, GUARANTEED).every(answer => answer.accepts);
    const after = months(backed, 2);
    expect(after.war!.last!.agreed).toBe(outlook);
    expect(after.war!.last!.terms).toEqual(GUARANTEED);
    // Without talks there is no table to put terms on.
    expect(applyActs(calm(), 'SPD', [{ kind: 'terms', terms: GUARANTEED }], { id: 'test', title: 'Garantie' }).world.war!.table).toBeUndefined();
  }, 60_000);

  it('holds no offensive and no new talks during a truce', () => {
    const world = governmentState(2).world!;
    const ids = (w: World) => crisisChances(w).filter(entry => entry.chance > 0).map(entry => entry.template.id);
    expect(ids(world)).toEqual(expect.arrayContaining(['russia-offensive', 'ceasefire']));
    const truce: World = { ...world, war: { phase: 'ceasefire', since: 2, terms: GUARANTEED } };
    expect(ids(truce)).not.toContain('russia-offensive');
    expect(ids(truce)).not.toContain('ceasefire');
  });
});

describe('preview, replay and old games', () => {
  it('previews what aid does for civilians with the numbers the simulation then computes', () => {
    const start = calm();
    const lines = lawEffectLines(projectedEffects(start, [{ kind: 'set_parameter', institution: 'ukraine_civil_aid', parameter: 'bnPerYear', value: 7 }])!);
    expect(lines.find(line => line.kind === 'civilians')).toMatchObject({ tone: 'gain', text: expect.stringMatching(/^rund \d+ weniger im Monat nach einem Jahr$/) });
    const shown = projectedEffects(start, [{ kind: 'set_parameter', institution: 'ukraine_civil_aid', parameter: 'bnPerYear', value: 7 }])!.civilians!.perMonth;
    const real = months(withRule(start, 'ukraine_civil_aid', 'bnPerYear', 7), 12).variables['abroad.harm'] - months(start, 12).variables['abroad.harm'];
    expect(Math.abs(shown - real)).toBeLessThan(Math.abs(real) * 0.1 + 1);
  }, 60_000);

  it('replays a game with talks exactly', () => {
    let world = governmentState(2).world!;
    world = months(world, 10);
    expect(rebuildWorld(world, SCENARIO_2025)!.variables).toEqual(world.variables);
    expect(rebuildWorld(world, SCENARIO_2025)!.war).toEqual(world.war);
  }, 60_000);

  it('leaves a game begun before as it was: no accounts, no civil aid rule, the war as one number', () => {
    const start = governmentState(2).world!.meta.start!;
    const old = createWorld(SCENARIO_2025, { ...start, model: 10 });
    expect(old.war).toBeUndefined();
    expect(old.institutions.ukraine_civil_aid).toBeUndefined();
    expect(Object.keys(old.variables).some(id => id.startsWith('abroad.'))).toBe(false);
    expect(old.crises!.find(crisis => crisis.id === 'ceasefire')!.effects).toHaveLength(1);
    expect(abroad(months(old, 2))).toBeNull();
  }, 60_000);
});
