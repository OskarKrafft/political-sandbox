// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { RuleDraft, World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { gmExtendRequestSchema, ISSUE_FIT_MINIMUM, issueFit, parseRuleDraft } from '@/lib/modules/rule-smith';
import { governmentState } from '../test-helpers';
import { GameLoop } from '../GameLoop';
import { formWithoutPlayer, negotiationScenarioFor } from '../formation';
import { createContext, runDelegation } from '../negotiation';
import { enactChanges, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { changeImpact, policyGain } from './legislation';
import { describeRule, extendWorld, ruleCatalog, ruleRoutes } from './extensions';
import { grownIssueIds } from './grown-issues';
import { setModelValue } from './settings';
import { COUNCIL } from './grown-issues.fixture';
import { segmentExposure, segmentSalience } from './model';

const PROVENANCE = { model: 'gpt-test', hash: 'abc' };

function councilDraft(world: World, answer: Record<string, unknown> = COUNCIL): RuleDraft {
  const result = parseRuleDraft(answer, { catalog: ruleCatalog(world) });
  if (!result || !('draft' in result)) throw new Error(`no draft: ${JSON.stringify(result)}`);
  return result.draft;
}

const watched = (world: World) => Object.keys(world.variables).filter(id => /^(poll\.|gov\.approval|approval\.|wing\.|members\.|satisfaction\.|trust\.|coalition\.stability)/.test(id));

describe('the world grows a policy dimension: a conflict no issue captures (M4, third slice; L4)', () => {
  it('holds the new issue to the world: two poles, relations scaled, parties bounded, cluster and ministry from the lists', () => {
    const world = governmentState(3).world!;
    const catalog = ruleCatalog(world);
    // The route accepts the catalog the game sends (the recorded eval found salience weights above 1 refused).
    expect(gmExtendRequestSchema.safeParse({ task: 'extend', text: 'Ein ausgeloster Bürgerrat', catalog }).success).toBe(true);
    expect(catalog.parties.map(party => party.ref)).toEqual(expect.arrayContaining(['party:SPD', 'party:CDU', 'party:AFD']));
    expect(catalog.ministries.map(ministry => ministry.ref)).toContain('ministry:Inneres');
    const draft = councilDraft(world);
    const issue = draft.newIssue!;
    expect(draft.issue).toBe(issue.id);
    expect(issue).toMatchObject({ id: 'gen_buergerbeteiligung', cluster: 'staat_gesellschaft_recht', ministry: 'Inneres', course: 0.15, problem: 0.45, trend: 0.004 });
    // Relations to unknown issues are dropped; together they are at most 1.
    expect(issue.related.map(entry => entry.issue)).toEqual(['democracy_society', 'migration']);
    expect(issue.related.reduce((sum, entry) => sum + Math.abs(entry.weight), 0)).toBeCloseTo(1, 10);
    // Parties by id or name; a party not in the world is dropped; positions and weights within bounds.
    expect(Object.keys(issue.parties).sort()).toEqual(['AFD', 'CDU', 'GRUNE', 'LINKE']);
    expect(issue.parties.LINKE.ideal).toBe(1);
    expect(issue.parties.AFD.salience).toBe(catalog.parties.find(party => party.ref === 'party:AFD')!.salience);
    expect(draft.positions.map(effect => effect.issue)).toEqual([issue.id, 'democracy_society']);
    expect(draft.notes).toContain('Die Bezüge des neuen Themas „Bürgerbeteiligung“ zu den Themen der Welt waren zusammen stärker als eins und wurden anteilig gekürzt.');
    // Shown before it exists: the effects speak of the new issue.
    expect(describeRule(world, draft).policy[0]).toBe('Bürgerbeteiligung: Richtung „starke direkte Beteiligung (Bürgerräte, Abstimmungen)“ (+24 Punkte)');

    // Without poles, or without relations and positions, it is not opened; a name the world has means that issue.
    const plain = { ...COUNCIL, issue: 'issue:democracy_society', positions: [{ issue: 'issue:democracy_society', parameter: 'vetoMonths', perUnit: 0.02 }], problems: [] };
    expect(councilDraft(world, { ...plain, newIssue: { ...COUNCIL.newIssue, highPole: '' } }).newIssue).toBeUndefined();
    expect(councilDraft(world, { ...plain, newIssue: { ...COUNCIL.newIssue, related: [], parties: [] } }).newIssue).toBeUndefined();
    const same = councilDraft(world, { ...COUNCIL, newIssue: { ...COUNCIL.newIssue, label: 'Demokratie & Zusammenhalt' } });
    expect(same.newIssue).toBeUndefined();
    expect(same.issue).toBe('democracy_society');
    // A new issue nothing names is not opened.
    const unnamed = councilDraft(world, plain);
    expect(unnamed.newIssue).toBeUndefined();
    expect(unnamed.notes).toContain('Das neue Thema „Bürgerbeteiligung“ bezog sich auf keine Wirkung und wurde nicht eröffnet.');
  });

  it('checks whether the issue carries the conflict: the parties\' support against their positions on it, and asks once more when it does not', () => {
    const world = governmentState(3).world!;
    const catalog = ruleCatalog(world);
    const support = [{ party: 'AFD', value: 0.85 }, { party: 'GRUNE', value: 0.7 }, { party: 'LINKE', value: 0.7 }, { party: 'BSW', value: 0.8 }, { party: 'CDU', value: 0.2 }, { party: 'SPD', value: 0.55 }, { party: 'FDP', value: 0.35 }];
    // On the scenario's democracy axis the AfD and the Greens stand at opposite poles, but both want the council.
    const onAxis = { ...COUNCIL, issue: 'issue:democracy_society', newIssue: undefined, positions: [{ issue: 'issue:democracy_society', parameter: 'vetoMonths', perUnit: 0.02 }], problems: [], support };
    const result = parseRuleDraft(onAxis, { catalog })!;
    expect(result && 'draft' in result).toBe(true);
    const fit = issueFit(catalog, 'democracy_society', 1, Object.fromEntries(support.map(entry => [entry.party, entry.value])))!;
    expect(fit.correlation).toBeLessThan(ISSUE_FIT_MINIMUM);
    expect(fit.pair).toContain('AfD');
    expect('reconsider' in result && result.reconsider).toMatch(/^Die Unterstützung der Parteien, die du geschätzt hast, folgt nicht aus ihren Positionen auf „Demokratie & Zusammenhalt“ \(.*AfD.*\)\. .*Eröffne deshalb ein neues Thema\. .*"newIssue": \{/);
    expect('draft' in result && result.draft.notes.join(' ')).toMatch(/folgt kaum aus ihren Positionen auf „Demokratie & Zusammenhalt“ \(Korrelation −?\d/);
    // A speed limit on the climate axis: support follows the parties' climate positions, nothing to reconsider.
    const climate = Object.fromEntries(['GRUNE', 'LINKE', 'SPD', 'SSW', 'CDU', 'FDP', 'BSW', 'AFD'].map(party => [party, world.actors[party].preferences.ideal.climate_energy]));
    expect(issueFit(catalog, 'climate_energy', 1, climate)!.correlation).toBeCloseTo(1, 10);
    const speed = parseRuleDraft({ ...onAxis, issue: 'issue:climate_energy', positions: [{ issue: 'issue:climate_energy', parameter: 'vetoMonths', perUnit: 0.02 }], support: Object.entries(climate).map(([party, value]) => ({ party, value })) }, { catalog })!;
    expect('reconsider' in speed).toBe(false);
    // Without four parties' support nothing is checked; with the new issue opened, nothing either.
    expect(issueFit(catalog, 'democracy_society', 1, { AFD: 0.9, GRUNE: 0.9 })).toBeNull();
    expect('reconsider' in parseRuleDraft({ ...COUNCIL, support }, { catalog })!).toBe(false);
  });

  it('places every actor on it: the parties as estimated, the rest from their positions on the related issues, wings around their party', () => {
    let world = governmentState(3).world!;
    const draft = councilDraft(world);
    world = extendWorld(world, draft, 'Ein ausgeloster Bürgerrat', PROVENANCE);
    const id = draft.newIssue!.id;
    expect(grownIssueIds(world)).toEqual([id]);
    expect(world.issues[id]).toMatchObject({ label: 'Bürgerbeteiligung', provenance: 'generated', level: 'national' });
    expect(world.actors.AFD.preferences.ideal[id]).toBe(0.85);
    expect(world.actors.CDU.preferences.ideal[id]).toBe(0.2);
    // The SPD gave no estimate: it stands where its positions on democracy and migration put it.
    const related = draft.newIssue!.related;
    const projected = 0.5 + related.reduce((sum, entry) => sum + entry.weight * (world.actors.SPD.preferences.ideal[entry.issue] - 0.5), 0);
    expect(world.actors.SPD.preferences.ideal[id]).toBeCloseTo(projected, 10);
    // A wing deviates from its party as it does on the related issues.
    const jusos = world.actors.jusos;
    const deviation = related.reduce((sum, entry) => sum + entry.weight * (jusos.preferences.ideal[entry.issue] - world.actors.SPD.preferences.ideal[entry.issue]), 0);
    expect(jusos.preferences.ideal[id]).toBeCloseTo(Math.min(1, Math.max(0, projected + deviation)), 10);
    for (const actor of Object.values(world.actors).filter(entry => ['party', 'wing', 'voter_segment', 'media_outlet'].includes(entry.kind))) {
      expect(actor.preferences.ideal[id], actor.id).toBeGreaterThanOrEqual(0);
      expect(actor.preferences.salience[id], actor.id).toBeGreaterThanOrEqual(0);
    }
    // The variables every issue has, and voters without attention for it yet.
    for (const variable of [`policy.${id}`, `problem.${id}`, `attention.${id}`, `competence.SPD.${id}`, `stance.AFD.${id}`, `reference.stance.CDU.${id}`]) expect(world.variables[variable], variable).toBeDefined();
    expect(world.variables[`attention.${id}`]).toBe(0);
    const segment = Object.values(world.actors).find(actor => actor.kind === 'voter_segment')!;
    expect(segmentSalience(world, variable => world.variables[variable], segment, segmentExposure(world, segment))[id]).toBe(0);
  });

  it('enters neutrally: naming it moves no poll, mood or approval until something puts it on the agenda (multi-round)', () => {
    // The parties take no initiatives of their own here: with them, the AfD and the Greens table the council in the first month (an act, not the naming).
    const start = setModelValue(governmentState(3, 7).world!, 'parties.actsPerMonth', 0);
    const draft = councilDraft(start);
    let without = start;
    let withIssue = extendWorld(start, draft, 'Ein ausgeloster Bürgerrat', PROVENANCE);
    const onAgenda = (world: World) => (world.proposals ?? []).some(proposal => proposal.changes.some(change => change.institution === draft.id))
      || world.narratives.some(narrative => narrative.issue === draft.newIssue!.id);
    let quiet = 0;
    for (let month = 0; month < 12; month++) {
      without = stepWorld(without);
      withIssue = stepWorld(withIssue);
      if (onAgenda(withIssue)) break;
      quiet++;
      for (const id of watched(without)) expect(Math.abs(withIssue.variables[id] - without.variables[id]), id).toBeLessThan(1e-9);
      expect(withIssue.variables[`attention.${draft.newIssue!.id}`]).toBe(0);
    }
    expect(quiet).toBe(12);
  });

  it('is judged by every actor\'s own position, gains voters\' attention on the agenda, and replays exactly (multi-round)', () => {
    const loop = new GameLoop();
    let state = governmentState(3, 11);
    const draft = councilDraft(state.world!);
    const id = draft.newIssue!.id;
    state = loop.extendWorld(state, draft, 'Ein ausgeloster Bürgerrat', PROVENANCE);
    const [route] = ruleRoutes(draft);
    const changes = route.kind === 'bill' ? route.changes : [];
    // Decision-makers weigh the new dimension at once: the AfD gains, the Union loses.
    const impact = changeImpact(state.world!, changes.map(change => ({ kind: 'set_parameter' as const, ...change })));
    expect(impact.course[id]).toBeCloseTo(0.24, 10);
    expect(policyGain(state.world!, state.world!.actors.AFD, impact)).toBeGreaterThan(0);
    expect(policyGain(state.world!, state.world!.actors.CDU, impact)).toBeLessThan(0);

    state = loop.introduceBill(state, { changes });
    let world = state.world!;
    world = stepWorld(world);
    // A bill on it is pending: voters start to pay attention.
    expect(world.variables[`attention.${id}`]).toBeGreaterThan(0);
    for (let month = 0; month < 8; month++) world = stepWorld(world);
    expect(Object.values(world.variables).every(Number.isFinite)).toBe(true);
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.issues[id]).toEqual(world.issues[id]);
    expect(rebuilt.actors.jusos.preferences).toEqual(world.actors.jusos.preferences);
    expect(rebuilt.variables).toEqual(world.variables);

    // In force, the dimension is part of how the country is governed: attention goes towards all of it, and voters weigh it.
    let enacted = enactChanges(world, [{ kind: 'set_parameter', institution: draft.id, parameter: 'vetoMonths', value: 6 }], { id: 'test', title: 'Bürgerrat' }).world;
    for (let month = 0; month < 12; month++) enacted = stepWorld(enacted);
    expect(enacted.variables[`attention.${id}`]).toBeGreaterThan(0.9);
    expect(enacted.variables[`policy.${id}`]).toBeCloseTo(0.39, 2);
    const segment = Object.values(enacted.actors).find(actor => actor.kind === 'voter_segment')!;
    expect(segmentSalience(enacted, variable => enacted.variables[variable], segment, segmentExposure(enacted, segment))[id]).toBeGreaterThan(0);
    expect(Object.values(enacted.variables).every(Number.isFinite)).toBe(true);
  });

  it('is a rule like any other for the other parties: those far from today\'s course table it themselves (pillar 6)', () => {
    const start = governmentState(3, 7).world!;
    const draft = councilDraft(start);
    let world = extendWorld(start, draft, 'Ein ausgeloster Bürgerrat', PROVENANCE);
    for (let month = 0; month < 3; month++) world = stepWorld(world);
    const motions = (world.proposals ?? []).filter(proposal => proposal.changes.some(change => change.institution === draft.id));
    expect(motions.length).toBeGreaterThan(0);
    for (const motion of motions) {
      expect(motion.author).not.toBe('SPD');
      // Every author stands well towards direct participation from today's course.
      expect(world.actors[motion.author].preferences.ideal[draft.newIssue!.id]).toBeGreaterThan(draft.newIssue!.course + 0.3);
    }
  });

  it('carries the dimension across an election: the talks negotiate it, a government forms, the next term runs (multi-round)', () => {
    const start = governmentState(3, 42).world!;
    const draft = councilDraft(start);
    let world = extendWorld(start, draft, 'Ein ausgeloster Bürgerrat', PROVENANCE);
    const election = world.meta.electionRound!;
    while (world.meta.round < election) world = stepWorld(world);
    const scenario = negotiationScenarioFor(world, 'GRUNE');
    expect(scenario.issues.map(issue => issue.id)).toContain(draft.newIssue!.id);
    expect(scenario.basePolicy[draft.newIssue!.id]).toBe(world.variables[`policy.${draft.newIssue!.id}`]);
    expect(['agreed', 'failed']).toContain(runDelegation(createContext({ scenario, mandate: null })).status);
    let next = formWithoutPlayer(world);
    for (let month = 0; month < 6; month++) next = stepWorld(next);
    expect(Object.values(next.variables).every(Number.isFinite)).toBe(true);
    expect(next.variables[`stance.${next.meta.governingParties[0]}.${draft.newIssue!.id}`]).toBeGreaterThanOrEqual(0);
  }, 60_000);

  it('opens a dimension in a save from before new issues existed', () => {
    const world = governmentState(3).world!;
    const definitions = { ...world.variableDefinitions };
    delete definitions['attention.*'];
    const old = { ...world, variableDefinitions: definitions };
    const grown = extendWorld(old, councilDraft(old), 'Ein ausgeloster Bürgerrat', PROVENANCE);
    expect(grown.variables['attention.gen_buergerbeteiligung']).toBe(0);
    expect(Object.values(stepWorld(grown).variables).every(Number.isFinite)).toBe(true);
  });

  it('lets a second rule use the dimension the first one opened', () => {
    let world = governmentState(3).world!;
    world = extendWorld(world, councilDraft(world), 'Ein ausgeloster Bürgerrat', PROVENANCE);
    const second = councilDraft(world, { ...COUNCIL, label: 'Bundesweiter Volksentscheid', parameters: [{ key: 'quorumPct', label: 'Zustimmungsquorum', unit: '%', min: 0, max: 50, reference: 0 }],
      positions: [{ issue: 'new', parameter: 'quorumPct', perUnit: 0.01 }], problems: [], routes: [{ label: 'Mit Quorum', values: { quorumPct: 25 } }] });
    expect(second.newIssue).toBeUndefined();
    expect(second.issue).toBe('gen_buergerbeteiligung');
    expect(second.notes).toContain('Das Thema „Bürgerbeteiligung“ gibt es schon; der Entwurf nutzt es.');
  });
});
