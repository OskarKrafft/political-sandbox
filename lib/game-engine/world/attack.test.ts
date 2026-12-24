// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AttackCourse, World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import type { CampaignDecision } from '@/lib/types/campaign';
import { attackCourseDue, crisisDilemma } from '@/lib/game-data/crisis-events';
import { dilemmaFor } from '@/lib/game-data/campaign-events';
import { governmentState } from '../test-helpers';
import { lawEffectLines, projectedEffects } from '../law-effects';
import { applyActs, createWorld, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { attackChance, attackOutlook, attackView } from './attack';

/*
 * A possible Russian attack in Europe (December 24, 2026; roadmap T5.3,
 * second half; G51, L6). Two comparisons: what different preparations do to
 * the risk and to the harm if it comes; and, from one save in which it has
 * come, what defending, evacuating and negotiating cost whom. Crises are
 * switched off, so that each run isolates one change.
 */

const months = (world: World, count: number) => { let current = world; for (let month = 0; month < count; month++) current = stepWorld(current); return current; };
const calm = (seed = 2): World => ({ ...governmentState(seed).world!, shocks: [], crises: [] });
const withValues = (world: World, values: Record<string, number>): World => ({ ...world, variables: { ...world.variables, ...values } });
const withRule = (world: World, institution: string, parameter: string, value: number): World => {
  const current = world.institutions[institution];
  return { ...world, institutions: { ...world.institutions, [institution]: { ...current, parameters: { ...current.parameters, [parameter]: value }, effective: { ...current.effective, [parameter]: value } } } };
};
const assume = (world: World, id: string, option: string): World => ({ ...world, assumptions: { ...world.assumptions, [id]: { ...world.assumptions[id], current: option } } });
const attacked = (world: World, course: AttackCourse = 'defend'): World => ({ ...withValues(world, { 'attack.occupied': 30 }), attack: { since: world.meta.round, course } });

describe('before: what different preparations change (first comparison)', () => {
  it('separates the risk of an attack from the harm if it comes (multi-round)', () => {
    const start = calm();
    // A year and a half: later the parties themselves send more troops, and the three worlds differ in more than one thing.
    const after = (world: World) => months(world, 18);
    const base = after(start);
    const army = after(withRule(start, 'defence_budget', 'pctGdp', 3.5));
    const shelter = after(withRule(start, 'civil_protection', 'bnPerYear', 4));
    // Civil protection leaves the risk alone and spares people if it comes; the army changes the risk.
    expect(attackChance(shelter)).toBeCloseTo(attackChance(base), 4);
    expect(attackChance(army)).toBeLessThan(attackChance(base));
    const toll = (world: World) => months(attacked(world), 12).variables['attack.toll'];
    expect(toll(shelter)).toBeLessThan(toll(base) * 0.9);
    // A stronger defence ends the occupation sooner.
    expect(months(attacked(army), 4).variables['attack.occupied']).toBeLessThan(months(attacked(base), 4).variables['attack.occupied']);
    // It takes years: after three months hardly anything of the protection stands.
    expect(months(withRule(start, 'civil_protection', 'bnPerYear', 4), 3).variables['attack.readiness'] - start.variables['attack.readiness']).toBeLessThan((shelter.variables['attack.readiness'] - start.variables['attack.readiness']) / 3);
  }, 120_000);

  it('keeps deterrence and escalation apart: whether arming makes an attack less likely is the player\'s reading of the evidence (L8)', () => {
    const armed = (option: string) => attackChance(months(assume(withRule(calm(), 'defence_budget', 'pctGdp', 3.5), 'arms_spiral', option), 18));
    const base = attackChance(months(calm(), 18));
    expect(armed('deters')).toBeLessThan(base);
    expect(armed('provokes')).toBeGreaterThan(base);
    expect(armed('both')).toBeGreaterThan(armed('deters'));
  }, 120_000);

  it('is unlikely at the start: a few percent a year, not a script', () => {
    const chance = attackChance(calm());
    expect(chance * 12).toBeGreaterThan(0.005);
    expect(chance * 12).toBeLessThan(0.04);
  });
});

describe('after: one save, three answers (second comparison)', () => {
  it('makes each answer cost someone else: harm, displacement or occupation', () => {
    const save = attacked(calm());
    const run = (course: AttackCourse) => months({ ...save, attack: { ...save.attack!, course } }, 8).variables;
    const [defend, evacuate, negotiate] = [run('defend'), run('evacuate'), run('negotiate')];
    // Fighting back frees the land soonest and costs more civilians than taking them out first.
    expect(defend['attack.occupied']).toBeLessThan(evacuate['attack.occupied']);
    expect(defend['attack.toll']).toBeGreaterThan(evacuate['attack.toll']);
    // Evacuation takes the most people from home.
    expect(evacuate['attack.evacuated']).toBeGreaterThan(negotiate['attack.evacuated']);
    // Negotiating leaves more land and people under occupation than fighting back.
    expect(negotiate['attack.occupied']).toBeGreaterThan(defend['attack.occupied']);
  }, 60_000);

  it('lets the attacked government and Moscow refuse to negotiate, each by its own situation', () => {
    const save = attacked(calm(), 'negotiate');
    const early = attackOutlook(save, 'negotiate').answers;
    expect(early.map(answer => answer.power)).toEqual(['attacked', 'russia']);
    expect(early.some(answer => !answer.accepts)).toBe(true);
    for (const answer of early) expect(answer.reasons.length).toBeGreaterThan(0);
    // An agreement ends the fighting, not the occupation.
    let world = save;
    for (let month = 0; month < 30 && !world.attack!.ended; month++) world = stepWorld(world);
    if (world.attack!.ended?.how === 'agreed') {
      expect(world.variables['attack.occupied']).toBeGreaterThan(0);
      expect(months(world, 2).variables['attack.harm']).toBeLessThan(save.variables['attack.harm'] + 600);
    }
  }, 60_000);

  it('ends when the occupation ends, and says so', () => {
    const strong = attacked(withValues(withRule(calm(), 'defence_budget', 'pctGdp', 3.5), { 'geo.usCommitment': 0.7 }));
    const after = months(strong, 14);
    expect(after.attack!.ended).toMatchObject({ how: 'repelled' });
    expect(after.variables['attack.harm']).toBe(0);
    expect(after.log.some(entry => entry.kind === 'decision' && entry.id.startsWith('attack:'))).toBe(true);
  }, 60_000);

  it('shows each answer\'s outlook with a range that holds what the simulation then does (preview = effect)', () => {
    const save = attacked(calm());
    for (const course of ['defend', 'evacuate', 'negotiate'] as const) {
      const outlook = attackOutlook(save, course);
      const real = months({ ...save, attack: { ...save.attack!, course } }, 12).variables;
      expect(real['attack.toll']).toBeGreaterThanOrEqual(outlook.toll[0] * 0.95);
      expect(real['attack.toll']).toBeLessThanOrEqual(outlook.toll[1] * 1.05);
      expect(outlook.toll[0]).toBeLessThan(outlook.toll[1]);
    }
  }, 60_000);

  it('asks the player for the course, applies it, and asks again while the fighting goes on', () => {
    const state = governmentState(6);
    const round = state.world!.meta.round;
    const id = `crisis:russia-attack:${round}`;
    const world: World = { ...attacked(state.world!), log: [...state.world!.log, { id, round, kind: 'shock', issue: 'security_defence', title: 'Angriff', description: '', magnitude: 0.1, crisis: 'russia-attack', power: 'russia' }] };
    const dilemma = crisisDilemma(world, { instanceId: id, dilemmaId: id, round })!;
    expect(dilemma.choices.map(choice => choice.id)).toEqual(['defend', 'evacuate', 'negotiate']);
    for (const choice of dilemma.choices) expect(choice.description).toMatch(/Zivilisten/);
    const next = applyActs(world, 'SPD', dilemma.choices[1].acts, { id: 'x', title: dilemma.choices[1].title }).world;
    expect(next.attack!.course).toBe('evacuate');
    // The first question waits until it is answered; the next comes four months later.
    const due = (decisions: CampaignDecision[], at: number) => attackCourseDue(next, decisions, at)?.dilemmaId ?? null;
    expect(due([], round + 1)).toBe(id);
    const answered: CampaignDecision[] = [{ instanceId: id, dilemmaId: id, choiceId: 'evacuate', round: round + 1, title: '', choiceTitle: '' }];
    expect(due(answered, round + 4)).toBeNull();
    expect(due(answered, round + 5)).toBe(`attack:${round + 5}`);
    const again = dilemmaFor({ instanceId: 'x', dilemmaId: `attack:${round + 5}`, round: round + 5 }, next)!;
    expect(again.description).toContain('erst die Menschen herausholen');
    expect(again.choices).toHaveLength(3);
    // In opposition Berlin's course is not the player's to set.
    expect(attackCourseDue({ ...next, meta: { ...next.meta, governingParties: ['CDU', 'CSU'] } }, [], round + 1)).toBeNull();
  });
});

describe('preview, replay and old games', () => {
  it('says before the vote what a preparation does to the risk, or to people if it comes', () => {
    const lines = (institution: string, parameter: string, value: number) => lawEffectLines(projectedEffects(calm(), [{ kind: 'set_parameter', institution, parameter, value }])!).filter(line => line.kind === 'attack');
    expect(lines('civil_protection', 'bnPerYear', 4)).toEqual([expect.objectContaining({ tone: 'gain', text: expect.stringMatching(/weniger getötete oder verletzte Zivilisten/) })]);
    expect(lines('defence_budget', 'pctGdp', 3.5)[0]).toMatchObject({ label: 'Risiko eines russischen Angriffs', tone: 'gain', text: expect.stringMatching(/^sinkt in zwei Jahren von 1,\d auf [01],\d % im Jahr$/) });
    expect(lines('minimum_wage', 'hourlyEur', 15)).toEqual([]);
  });

  it('replays a game exactly and leaves a game begun before without the threat', () => {
    const world = months(governmentState(2).world!, 8);
    expect(rebuildWorld(world, SCENARIO_2025)!.variables).toEqual(world.variables);
    const old = createWorld(SCENARIO_2025, { ...world.meta.start!, model: 11 });
    expect(old.institutions.civil_protection).toBeUndefined();
    expect(old.institutions.baltic_presence).toBeUndefined();
    expect(old.assumptions.arms_spiral).toBeUndefined();
    expect(old.crises!.some(crisis => crisis.id === 'russia-attack')).toBe(false);
    expect(attackView(months(old, 1))).toBeNull();
  }, 60_000);
});
