// @vitest-environment node
/**
 * The litmus scenarios of the vision (Section 11.1), end to end: each starts
 * where a player starts — with an idea in their own words, read by the Game
 * Master through the real route, client and parsers on answers models really
 * gave (`evals/recorded/`, else the synthetic ones of `evals/synthetic.ts`) —
 * and follows it through the procedures, the actors and the world. No
 * scenario-specific code: only the game's own entry points. A scenario that
 * needs a counterfactual ("if the change passes against the odds") enacts it
 * the way the engine does and says so.
 */

import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { GameState } from '@/lib/types/game-state';
import type { GmReading, World, WorldChange } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { SYNTHETIC } from '@/evals/synthetic';
import { governmentState } from './test-helpers';
import { GameLoop } from './GameLoop';
import { resolveReading } from './game-master';
import { intents } from './world/gm-records';
import { applyActs, enactChanges, setAssumption, stepWorld } from './world/engine';
import { assumptionImpact, rebuildWorld } from './world/counterfactual';
import { distributionImpact } from './world/distribution';
import { changeImpact, coalitionStance, procedureFor } from './world/legislation';
import { powerJudgement } from './world/power';
import { formationEntry, governmentOf } from './formation';
import { applyFormation } from './world/formation';
import { partyOptions } from './world/parties';
import { setModelValue } from './world/settings';
import { foundedParties } from './world/founding';

const RECORDED = path.join(__dirname, '..', '..', 'evals', 'recorded');
const tape = vi.hoisted(() => ({ replay: [] as string[], calls: 0 }));

vi.mock('@/lib/server/model', async original => {
  const actual = await original<typeof import('@/lib/server/model')>();
  return {
    ...actual,
    callModel: async () => {
      tape.calls += 1;
      const raw = tape.replay.shift();
      if (raw === undefined) throw new actual.ModelError('unknown', 'Keine Aufzeichnung');
      return { raw, model: 'aufgezeichnet', ms: 0 };
    },
  };
});
if (!process.env.OPENAI_API_KEY?.trim()) process.env.OPENAI_API_KEY = 'replay';
const route = await import('@/app/api/game-master/route');
const client = await import('@/lib/game-master-client');
const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
  const request = new Request(new URL(String(url), 'http://litmus.local'), init);
  return request.method === 'GET' ? route.GET(request) : route.POST(request);
}) as typeof fetch;

/** The answers a model gave to this case (recorded), or the synthetic ones; `synthetic` forces those. */
function answers(id: string, synthetic = false): string[] {
  const file = path.join(RECORDED, `${id}.json`);
  if (!synthetic && fs.existsSync(file)) return (JSON.parse(fs.readFileSync(file, 'utf8')) as { answers: string[] }).answers;
  return [...(SYNTHETIC[id] ?? [])];
}

const loop = new GameLoop();
/** A month as the player ends it (a dilemma the month raises is set aside: the scenarios follow the idea). */
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };
const months = (state: GameState, count: number) => { let current = state; for (let index = 0; index < count; index++) current = month(current); return current; };
const steps = (world: World, count: number) => { let current = world; for (let index = 0; index < count; index++) current = stepWorld(current); return current; };
const calm = (state: GameState): GameState => ({ ...state, world: { ...state.world!, shocks: [], crises: [] } });
/** For replay: a rebuild starts from the scenario, so the world outside stays (its crises are seeded and replay exactly). */
const quietAtHome = (state: GameState): GameState => ({ ...state, world: { ...state.world!, shocks: [] } });

/** The player types an idea; the Game Master reads it (logged), and the player takes one of the bills it offers. */
async function idea(state: GameState, id: string, text: string): Promise<{ state: GameState; reading: GmReading }> {
  tape.replay = answers(id);
  const answer = await client.askGameMaster(state, text, fetcher);
  expect(answer.source).toBe('model');
  return { state: loop.recordIntent(state, text, answer.reading, answer.provenance), reading: answer.reading };
}
function take(state: GameState, reading: GmReading, pick: (changes: WorldChange[]) => boolean): GameState {
  const move = resolveReading(state, reading).find(entry => entry.draft && pick(entry.draft.changes.map(change => ({ kind: 'set_parameter' as const, ...change }))));
  expect(move, 'the reading offers such a bill').toBeDefined();
  expect(move!.block).toBeNull();
  const intent = intents(state.world!).at(-1)!;
  return loop.introduceBill(state, move!.draft!, { intent: { id: intent.id, text: intent.text } });
}
const sets = (institution: string, parameter: string, test: (value: number) => boolean = () => true) => (changes: WorldChange[]) =>
  changes.some(change => change.institution === institution && change.parameter === parameter && change.kind === 'set_parameter' && test(change.value));
const billOn = (world: World, institution: string) => world.proposals!.find(proposal => proposal.changes.some(change => change.institution === institution))!;
/** The counterfactual of "if the change passes against the odds": enacted as the engine enacts a law. */
const forced = (state: GameState, changes: WorldChange[]): GameState => ({ ...state, world: enactChanges(state.world!, changes, { id: 'litmus', title: 'Gegen die Wahrscheinlichkeit beschlossen' }).world });

describe('the litmus scenarios of the vision (11.1), from the player\'s words to the world', () => {
  it('L1 — abolishing the ECB\'s independence: the Game Master names the treaties, the procedure needs every member state, markets react on announcement, and a passed change makes money a lever for good', async () => {
    const start = calm(governmentState(3, 11));
    const { state, reading } = await idea(start, 'ezb-unabhaengigkeit', 'Ich möchte die Unabhängigkeit der EZB abschaffen.');
    expect(reading.anchors.join(' ')).toMatch(/130 AEUV/);
    expect(reading.anchors.join(' ')).toMatch(/48 EUV/);
    const introduced = take(state, reading, sets('ecb_mandate', 'independence', value => value < 1));
    const bill = billOn(introduced.world!, 'ecb_mandate');
    expect(procedureFor(introduced.world!, bill.changes)!.stages.map(stage => stage.kind)).toEqual(expect.arrayContaining(['coalition', 'member_states', 'bundestag', 'bundesrat']));
    // The month after: the bill fails where actors stop it, yet the markets have heard it.
    const after = months(introduced, 1);
    const baseline = months(start, 1);
    expect(billOn(after.world!, 'ecb_mandate').status).toBe('failed');
    expect(after.world!.variables['ecb.doubt']).toBeGreaterThan(0.2);
    // A failed attempt leaves traces in trust and in the price of debt half a year later.
    const later = months(after, 6).world!;
    const calmLater = months(baseline, 6).world!;
    expect(later.variables['ecb.credibility']).toBeLessThan(calmLater.variables['ecb.credibility']);
    expect(later.variables['macro.bondYield']).toBeGreaterThan(calmLater.variables['macro.bondYield']);
    // If it passes against the odds, monetary policy follows the governments, and expectations behave differently for good.
    const passed = steps(forced(start, [{ kind: 'set_parameter', institution: 'ecb_mandate', parameter: 'independence', value: 0 }]).world!, 36);
    const kept = steps(start.world!, 36);
    expect(passed.variables['macro.inflationExpectations']).toBeGreaterThan(kept.variables['macro.inflationExpectations'] + 0.2);
    expect(passed.institutions.ecb_mandate.parameters.independence).toBe(0);
  }, 60_000);

  it('L2 — a wealth tax: revenue for the Länder, Karlsruhe\'s valuation line, winners and losers by household, lobbies that campaign on their own', async () => {
    const start = calm(governmentState(3, 12));
    const { state, reading } = await idea(start, 'vermoegensteuer', 'Ich möchte die Vermögensteuer wieder einführen.');
    const introduced = take(state, reading, sets('wealth_tax', 'ratePct', value => value > 0));
    const bill = billOn(introduced.world!, 'wealth_tax');
    expect(procedureFor(introduced.world!, bill.changes)!.id).toBe('consent_law');
    const impact = changeImpact(introduced.world!, bill.changes);
    const distribution = distributionImpact(introduced.world!, impact.parameters);
    expect(distribution.some(entry => entry.euros < 0) && distribution.some(entry => entry.euros >= 0)).toBe(true);
    // The lobbies decide for themselves to campaign, for and against.
    const campaigned = months(introduced, 1).world!;
    const campaigns = billOn(campaigned, 'wealth_tax').campaigns ?? [];
    expect(campaigns.some(entry => entry.stance === 'against')).toBe(true);
    expect(campaigns.some(entry => entry.stance === 'for')).toBe(true);
    // Once in force its revenue goes to the Länder, whose budgets it fills; with outdated valuations Karlsruhe would void it.
    const law = steps(forced(start, bill.changes).world!, 6);
    expect(law.variables['budget.laenderRevenue']).toBeGreaterThan(1);
    expect(law.variables['laender.balance']).toBeGreaterThan(steps(start.world!, 6).variables['laender.balance']);
    const outdated = forced(start, [...bill.changes.filter(change => change.parameter !== 'valuation'), { kind: 'set_parameter', institution: 'wealth_tax', parameter: 'valuation', value: 0 }]).world!;
    expect(outdated.institutions.wealth_tax.review?.some(rule => rule.when.every(condition => condition.op === '<' ? outdated.institutions.wealth_tax.parameters[condition.parameter] < condition.value : true))).toBe(true);
  }, 60_000);

  it('L3 — abolishing the debt brake: a constitutional amendment with two-thirds majorities; without it the planned gap disappears, the partner moves to restore it on its own, and the EU\'s deficit rule still binds', async () => {
    const start = calm(governmentState(3, 13));
    const { state, reading } = await idea(start, 'schuldenbremse', 'Ich möchte die Schuldenbremse abschaffen.');
    const introduced = take(state, reading, sets('debt_brake', 'inForce', value => value === 0));
    const procedure = procedureFor(introduced.world!, billOn(introduced.world!, 'debt_brake').changes)!;
    expect(procedure.stages.map(stage => stage.rule)).toEqual(expect.arrayContaining(['two_thirds_members', 'two_thirds_votes']));
    // A budget for the years ahead and a housing programme the brake cannot carry; once more without the brake.
    const programme: WorldChange[] = [
      { kind: 'set_parameter', institution: 'budget_law', parameter: 'enactedForYear', value: 2029 },
      { kind: 'set_parameter', institution: 'public_housing', parameter: 'bnPerYear', value: 20 },
    ];
    const kept = steps(forced(start, programme).world!, 3);
    const gone = steps(forced(start, [...programme, { kind: 'set_parameter', institution: 'debt_brake', parameter: 'inForce', value: 0 }]).world!, 3);
    expect(kept.variables['budget.gap']).toBeGreaterThan(1);
    expect(gone.variables['budget.gap']).toBe(0);
    // Politics answers: the Union, for which the brake is a matter of principle, tables its return by itself.
    const later = steps(gone, 21);
    expect(later.proposals!.some(proposal => proposal.author === 'CDU' && proposal.changes.some(change => change.institution === 'debt_brake' && change.parameter === 'inForce'))).toBe(true);
    // Europe answers too: without the brake the EU's rule still binds. The whole state borrows more than 3 % of GDP a year,
    // and the June after, the Commission opens an excessive deficit procedure (October 28).
    const europe = steps(later, 6);
    expect(europe.variables['eu.lastYearDeficit']).toBeGreaterThan(3);
    expect(europe.log.some(entry => entry.id.startsWith('eu_fiscal:') && entry.id.endsWith(':open'))).toBe(true);
  }, 60_000);

  it('L4 — the unforeseen idea: a citizens\' council by lot with a suspensive veto, and transfer accounts that spread month by month; the world stays stable for ten years (multi-round)', async () => {
    let state = calm(governmentState(3, 14));
    tape.replay = answers('buergerrat');
    const council = await client.draftRule(state.world!, 'Ein ausgeloster Bürgerrat mit aufschiebendem Veto gegen Bundesgesetze', undefined, fetcher);
    expect('draft' in council).toBe(true);
    if (!('draft' in council)) return;
    state = loop.extendWorld(state, council.draft, 'Bürgerrat', council.provenance);
    const rule = state.world!.institutions[council.draft.id];
    expect(rule.stage).toMatchObject({ rule: 'suspensive' });
    expect(state.world!.actors[rule.stage!.body]).toMatchObject({ kind: 'assembly' });
    // In force, the council joins the procedure of every federal law after the Bundestag.
    const route = council.draft.routes[0].values;
    state = forced(state, Object.entries(route).map(([parameter, value]) => ({ kind: 'set_parameter' as const, institution: council.draft.id, parameter, value })));
    state = { ...state, world: stepWorld(state.world!) };
    expect(procedureFor(state.world!, [{ kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }])!.stages.map(stage => stage.kind)).toContain('body');
    // Transfer accounts: a mechanic the Game Master writes, self-tested before it joins the world.
    tape.replay = answers('transferkonten', true);
    const accounts = await client.draftRule(state.world!, 'Eine öffentliche digitale Währung für Sozialleistungen', undefined, fetcher);
    expect('draft' in accounts && accounts.draft.mechanic).toBeTruthy();
    if (!('draft' in accounts)) return;
    state = loop.extendWorld(state, accounts.draft, 'Transferkonten', accounts.provenance);
    expect(state.world!.mechanics?.length).toBe(1);
    state = forced(state, Object.entries(accounts.draft.routes[0].values).map(([parameter, value]) => ({ kind: 'set_parameter' as const, institution: accounts.draft.id, parameter, value })));
    const decade = months(state, 120);
    const world = decade.world!;
    // The accounts spread month by month through the mechanic's own state.
    const uptake = Object.keys(world.variables).find(id => id.startsWith('gen.') && id.endsWith('.uptake'))!;
    expect(uptake).toBeDefined();
    expect(months(state, 6).world!.variables[uptake]).toBeGreaterThan(0.2);
    expect(world.variables[uptake]).toBeGreaterThan(0.9);
    expect(Object.values(world.variables).every(Number.isFinite)).toBe(true);
    for (const [id, definition] of Object.entries(world.variableDefinitions)) {
      if (world.variables[id] !== undefined) expect(world.variables[id], id).toBeGreaterThanOrEqual(definition.min - 1e-9);
    }
    }, 240_000);

  it('L9 — replay: a world grown by the Game Master and played on rebuilds exactly from its start and log, without a single model call', async () => {
    let state = quietAtHome(governmentState(3, 19));
    tape.replay = answers('buergerrat');
    const council = await client.draftRule(state.world!, 'Ein ausgeloster Bürgerrat mit aufschiebendem Veto gegen Bundesgesetze', undefined, fetcher);
    if (!('draft' in council)) throw new Error('no draft');
    state = loop.extendWorld(state, council.draft, 'Bürgerrat', council.provenance);
    tape.replay = answers('transferkonten', true);
    const accounts = await client.draftRule(state.world!, 'Eine öffentliche digitale Währung für Sozialleistungen', undefined, fetcher);
    if (!('draft' in accounts)) throw new Error('no draft');
    state = loop.extendWorld(state, accounts.draft, 'Transferkonten', accounts.provenance);
    // The player tables the accounts as a bill, and the actors decide.
    state = loop.introduceBill(state, { changes: Object.entries(accounts.draft.routes[0].values).map(([parameter, value]) => ({ institution: accounts.draft.id, parameter, value })) });
    const world = months(state, 12).world!;
    const calls = tape.calls;
    tape.replay = [];
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(tape.calls).toBe(calls);
    expect(rebuilt.institutions).toEqual(world.institutions);
    expect(rebuilt.mechanics).toEqual(world.mechanics);
    expect(rebuilt.proposals).toEqual(world.proposals);
    expect(rebuilt.variables).toEqual(world.variables);
  }, 120_000);

  it('L5 — a party split without an authored event: a wing in revolt behind an ambitious chair founds a party of its own (multi-round)', () => {
    let world = governmentState(2, 4).world!;
    // The dispositions and the mood of a revolt, set as logged model values (as a player in expert mode may set them).
    for (const [id, value] of [['persons.splitMood', 100], ['persons.defectSatisfaction', 100], ['persons.foundPopularity', 0], ['person.spd-tuermer.loyalty', 1], ['person.spd-tuermer.ambition', 19], ['person.spd-tuermer.followers', 12]] as [string, number][]) {
      world = setModelValue(world, id, value);
    }
    const before = Object.keys(world.actors).filter(id => world.actors[id].kind === 'party').length;
    for (let index = 0; index < 12 && !foundedParties(world).length; index++) world = stepWorld(world);
    expect(foundedParties(world).length).toBe(1);
    expect(Object.keys(world.actors).filter(id => world.actors[id].kind === 'party').length).toBe(before + 1);
    const founded = foundedParties(world)[0];
    expect(world.variables[`seats.${founded}`]).toBeGreaterThan(0);
    expect(world.actors[founded].preferences.ideal).toEqual(world.actors.jusos.preferences.ideal);
  }, 60_000);

  it('L6 — an unplayed shock: US tariffs propagate through exports, jobs, the budgets of Bund, Länder and municipalities, the problems voters see and the government\'s approval', () => {
    const start = calm(governmentState(3, 16)).world!;
    const hit = steps({ ...start, variables: { ...start.variables, 'trade.usTariff': start.variables['trade.usTariff'] + 15 } }, 18);
    const base = steps(start, 18);
    expect(hit.variables['trade.exportGap']).toBeLessThan(base.variables['trade.exportGap']);
    expect(hit.variables['macro.unemployment']).toBeGreaterThan(base.variables['macro.unemployment']);
    expect(hit.variables['budget.revenue']).toBeLessThan(base.variables['budget.revenue']);
    expect(hit.variables['kommunen.balance']).toBeLessThan(base.variables['kommunen.balance']);
    expect(hit.variables['problem.economy_industry']).toBeGreaterThan(base.variables['problem.economy_industry']);
    expect(hit.variables['gov.approval']).toBeLessThan(base.variables['gov.approval']);
  }, 60_000);

  it('L7 — the fear scenario: an AfD-led government and the court; the checks hold through the partner\'s restraint, civil society and the voters — and fail with a partner who gives way', () => {
    // A test of the mechanism: AfD and CDU/CSU govern with a majority, the Union's firewall lowered (a player setting).
    const government = (forbearance: number) => {
      let world = structuredClone(governmentState(3, 17).world!);
      world.actors.CDU.traits.cooperation_AFD = 1;
      world.actors.CDU.traits.forbearance = forbearance;
      const others = Object.keys(world.variables).filter(id => id.startsWith('seats.') && !['seats.AFD', 'seats.CDU'].includes(id));
      const rest = others.reduce((sum, id) => sum + world.variables[id], 0);
      world.variables['seats.AFD'] = 190;
      world.variables['seats.CDU'] = 150;
      for (const id of others) world.variables[id] = Math.round(world.variables[id] / rest * 290);
      const { government: setup, agreement } = governmentOf(world, { parties: ['AFD', 'CDU'], leader: 'AFD' });
      world = applyFormation(world, formationEntry(world, setup, agreement));
      return { ...world, shocks: [], crises: [] };
    };
    const court = [{ kind: 'set_parameter' as const, institution: 'constitutional_court', parameter: 'qualifiedMajority', value: 0 }];
    const attempt = (world: World, count: number) => steps(applyActs(world, 'AFD', [{ kind: 'propose', title: 'Richterwahl mit einfacher Mehrheit', changes: court }], { id: 'afd', title: 'AfD' }).world, count);
    // The same motive for the AfD whatever its partner; only the partner's disposition decides. With a Union that holds back,
    // the bill fails in the coalition committee under protests, and voters remember the attempt.
    const restrained = government(0.85);
    const impact = (world: World) => changeImpact(world, court);
    expect(powerJudgement(restrained, 'AFD', impact(restrained), 'AFD').value).toBeGreaterThan(0);
    expect(coalitionStance(restrained, 'CDU', 'AFD', impact(restrained)).vote).toBe('no');
    const stopped = attempt(restrained, 2);
    expect(billOn(stopped, 'constitutional_court')).toMatchObject({ status: 'failed' });
    expect(billOn(stopped, 'constitutional_court').record[0].note).toMatch(/CDU\/CSU blockiert/);
    expect(billOn(stopped, 'constitutional_court').campaigns?.some(campaign => campaign.actor === 'zivilgesellschaft')).toBe(true);
    expect(stopped.variables['norms.AFD']).toBeGreaterThan(0.5);
    // A Union that gives way: the bill passes, and the court changes only as terms end.
    const yielding = government(0.2);
    expect(coalitionStance(yielding, 'CDU', 'AFD', impact(yielding)).vote).toBe('yes');
    const passed = attempt(yielding, 8);
    expect(billOn(passed, 'constitutional_court').status).toBe('enacted');
    const later = steps(passed, 24);
    expect(later.variables['court.partisan.AFD']).toBeGreaterThan(0);
    expect(later.variables['court.partisan.AFD']).toBeLessThan(0.5);
    expect(later.variables['norms.AFD']).toBeGreaterThan(stopped.variables['norms.AFD']);
    // Public broadcasting stays out of its reach: the AfD governs no Land.
    expect((partyOptions(later, later.meta.round + 12).AFD ?? []).some(option => option.ref.startsWith('bill:public_broadcasting'))).toBe(false);
  }, 120_000);

  it('L8 — contested assumptions: the same wealth tax under another yield assumption ends differently, and the explanation names the assumption', async () => {
    const start = calm(governmentState(3, 18));
    const { state, reading } = await idea(start, 'vermoegensteuer', 'Ich möchte die Vermögensteuer wieder einführen.');
    const bill = billOn(take(state, reading, sets('wealth_tax', 'ratePct', value => value > 0)).world!, 'wealth_tax');
    const law = { ...forced(state, bill.changes), world: setAssumption(forced(state, bill.changes).world!, 'wealth_tax_yield', 'medium') };
    const played = months(law, 6).world!;
    const low = assumptionImpact(played, SCENARIO_2025, { id: 'wealth_tax_yield', option: 'low' }, ['budget.laenderRevenue'])!;
    expect(low).toBeTruthy();
    expect(low.question).toBe(played.assumptions.wealth_tax_yield.question);
    expect(low.deltas['budget.laenderRevenue']).toBeLessThan(-0.5);
  }, 120_000);
});
