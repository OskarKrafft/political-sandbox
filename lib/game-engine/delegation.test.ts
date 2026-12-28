// @vitest-environment node
import { numbers } from '../text/model-numbers';
import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { SCENARIO_2025 } from '../game-data/scenario-2025';
import { ACTION_DECKS } from '../game-data/action-cards';
import { dilemmaFor } from '../game-data/campaign-events';
import { GameLoop } from './GameLoop';
import { goalSuggestions, setGoals } from './goals';
import { governmentState } from './test-helpers';
import { CAMPAIGN_END_ROUND } from './Campaign';
import { rebuildWorld } from './world/counterfactual';
import { adviserMoves, delegate, digest, monthPlayed, stopAfter, stopBefore } from './delegation';

const loop = new GameLoop();
const minimumWageGoal = { text: 'Mindestlohn 15 €', summary: 'Mindestlohn mindestens 15 €', conditions: [{ measure: { kind: 'parameter' as const, institution: 'minimum_wage', parameter: 'hourlyEur' }, op: '>=' as const, target: 15 }] };
const card = ACTION_DECKS.government.find(entry => entry.id === 'gov-minimum-wage')!;
const withGoals = (state: GameState): GameState => ({ ...state, world: setGoals(state.world!, [...goalSuggestions(state.world!).slice(0, 2), minimumWageGoal], state.round.number) });

describe('delegation: the advisers play the routine, the player keeps the judgement (vision pillar 8, 9.1)', () => {
  it('makes the move the advisers recommend, as an ordinary move of the player', () => {
    const state = withGoals(governmentState(1, 42));
    const { state: moved, moves } = adviserMoves(state);
    expect(moves[0]).toBe('Karte: Mindestlohn-Paket einbringen');
    expect(moved.actionPlayed).toBe(true);
    // The same card by hand gives the same world, before any talk: the advisers have no powers of their own.
    const byHand = loop.resolveAction(state, card);
    expect(moved.world!.log.slice(0, byHand.world!.log.length)).toEqual(byHand.world!.log);
    expect(moved.world!.log.length - byHand.world!.log.length).toBe(moves.length - 1);
  });

  it('uses each budget on its own: the card, a draft and one talk in the same month', () => {
    // A bill a decider rejects today, so a talk is worth having; the card and the draft to the goal are still open.
    const state = loop.introduceBill(withGoals(governmentState(4, 42)), { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] });
    const { state: moved, moves } = adviserMoves(state);
    expect(moves[0]).toBe('Karte: Mindestlohn-Paket einbringen');
    expect(moved.actionPlayed).toBe(true);
    // The card already brings the minimum wage into the procedure: no second draft on the same rule.
    expect(moves.some(move => move.startsWith('Gesetzentwurf'))).toBe(false);
    const talks = moves.filter(move => / Gespräch mit /.test(move));
    expect(talks).toHaveLength(1);
    expect(talks[0]).toMatch(/^[A-ZÄÖÜ][^:]+: Gespräch mit .+ zu „Gesetz zur Änderung: Vermögensteuer“$/);
    // With the card already played by hand, the draft and the talk still go in.
    const after = adviserMoves({ ...state, actionPlayed: true }).moves;
    expect(after).toEqual(['Gesetzentwurf: Gesetzlicher Mindestlohn auf 15 €/h', expect.stringMatching(/ Gespräch mit .+ zu „Gesetz zur Änderung: Vermögensteuer“$/)]);
  });

  it('brings in a draft to a goal only if the player allows own bills', () => {
    const state = { ...withGoals(governmentState(1, 42)), actionPlayed: true };
    const allowed = adviserMoves(state, { bills: true });
    expect(allowed.moves[0]).toBe('Gesetzentwurf: Gesetzlicher Mindestlohn auf 15 €/h');
    expect(allowed.state.world!.proposals!.some(proposal => proposal.author === 'SPD' && proposal.status === 'pending')).toBe(true);
    const held = adviserMoves(state, { bills: false });
    expect(held.moves.some(move => move.startsWith('Gesetzentwurf'))).toBe(false);
    expect((held.state.world!.proposals ?? []).length).toBe((state.world!.proposals ?? []).length);
  });

  it('plays months until the player is needed, and the world replays exactly from its log', () => {
    const state = withGoals(governmentState(1, 42));
    const { state: after, digest: summary } = delegate(state, 6);
    expect(summary.months.length).toBeGreaterThan(0);
    expect(summary.months.length).toBeLessThanOrEqual(6);
    expect(after.world!.meta.round).toBe(state.world!.meta.round + summary.months.length);
    expect(summary.months[0]).toMatchObject({ round: state.world!.meta.round, label: expect.stringMatching(/2025$/) });
    expect(summary.months[0].moves[0]).toBe('Karte: Mindestlohn-Paket einbringen');
    // Talks name who talks to whom about what.
    expect(summary.months.flatMap(month => month.moves).filter(move => !move.startsWith('Karte'))).toEqual(expect.arrayContaining([expect.stringMatching(/^[A-ZÄÖÜ][^:]+: Gespräch mit .+ zu „.+“$/)]));
    expect(summary.stop.text.length).toBeGreaterThan(10);
    if (summary.stop.reason === 'decision') expect(after.campaign.pendingDilemma).toBeTruthy();
    expect(summary.numbers.map(entry => entry.label)).toEqual(expect.arrayContaining(['Zustimmung zur Regierung', 'Koalition']));
    // Everything the advisers did is logged as the player's input: the replay reaches the same world.
    const rebuilt = rebuildWorld(after.world!, SCENARIO_2025)!;
    expect(rebuilt.variables).toEqual(after.world!.variables);
    expect(rebuilt.institutions).toEqual(after.world!.institutions);
    // And the same delegation from the same state is the same.
    expect(JSON.stringify(delegate(state, 6).state.world)).toBe(JSON.stringify(after.world));
  }, 30_000);

  it('never decides a political decision or a challenge for the chair', () => {
    let state = governmentState(4, 8);
    for (let month = 0; month < 12 && !state.campaign.pendingDilemma; month++) state = loop.advanceRound(state);
    expect(state.campaign.pendingDilemma).toBeTruthy();
    expect(stopBefore(state)?.reason).toBe('decision');
    const held = delegate(state, 3);
    expect(held.digest.months).toEqual([]);
    expect(held.state).toBe(state);

    const plain = governmentState(4, 4);
    const contested = { ...plain, world: { ...plain.world!, people: { ...plain.world!.people!, contest: { challenger: 'spd-becker', holder: 'spd-kessler', challengerOffice: 'minister:Verteidigung', round: 4 } as never } } };
    expect(stopBefore(contested)).toMatchObject({ reason: 'contest', text: expect.stringMatching(/^Torsten Becker kandidiert/) });
  });

  it('hands back when a bill of the player\'s fails, not when it passes', () => {
    const introduced = loop.introduceBill(governmentState(4, 42), { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] });
    const { digest: summary } = delegate(introduced, 6);
    expect(summary.stop.reason).toBe('bill');
    expect(summary.stop.text).toMatch(/Vermögensteuer“ ist gescheitert/);
    // Passed: good news for the digest, no judgement needed.
    const bill = introduced.world!.proposals!.at(-1)!;
    const enacted = { ...introduced, world: { ...introduced.world!, proposals: introduced.world!.proposals!.map(entry => (entry.id === bill.id ? { ...entry, status: 'enacted' as const } : entry)) } };
    expect(stopAfter(introduced, enacted)).toBeNull();
  });

  it('hands back for a goal reached, once; a goal that slips back is told in the digest', () => {
    const state = withGoals(governmentState(4, 42));
    const wage = state.world!.institutions.minimum_wage;
    const raised = { ...state, world: { ...state.world!, institutions: { ...state.world!.institutions, minimum_wage: { ...wage, parameters: { ...wage.parameters, hourlyEur: 15 } } } } };
    expect(stopAfter(state, raised)).toEqual({ reason: 'goal', text: 'Ein Ziel ist erreicht: Mindestlohn mindestens 15 €.' });
    // Met when the player handed over: no milestone. Slipped back: no hand-back, a line in the digest.
    expect(stopAfter(state, raised, raised)).toBeNull();
    expect(stopAfter(raised, state)).toBeNull();
    expect(monthPlayed(raised, state, []).lines[0]).toEqual({ tone: 'negative', text: 'Ziel wieder offen: Mindestlohn mindestens 15 €' });
    expect(monthPlayed(state, raised, []).lines[0]).toEqual({ tone: 'positive', text: 'Ziel erreicht: Mindestlohn mindestens 15 €' });
  });

  it('hands back when the coalition falls into danger', () => {
    const state = governmentState(4, 4);
    const shaken = { ...state, world: { ...state.world!, variables: { ...state.world!.variables, 'coalition.stability': 30 } } };
    expect(stopAfter(state, shaken)).toMatchObject({ reason: 'coalition', text: `Die Koalition wackelt ${numbers('Stabilität 30 von 100')}.` });
    expect(stopAfter(state, state)).toBeNull();
    expect(digest(state, shaken, [], { reason: 'limit', text: '' }).numbers.find(entry => entry.label === 'Koalition')).toMatchObject({ after: 30 });
  });

  it('stops at the end of the term', () => {
    const state = governmentState(4, 4);
    expect(stopBefore({ ...state, campaign: { ...state.campaign, result: { reason: 'election' } as never } })?.reason).toBe('end');
  });
  it('does not hand back for a failed motion in opposition, where failing against the majority is the rule (several terms)', () => {
    let state = loop.advanceRound(governmentState(CAMPAIGN_END_ROUND - 1, 42));
    state = loop.formOpposition(state);
    state = { ...state, world: setGoals(state.world!, goalSuggestions(state.world!).slice(0, 3), state.round.number) };
    // In opposition the player meets decisions (December 2026): answer each with its first choice and let the advisers go on.
    let months = 0;
    let run = delegate(state, 12);
    for (let guard = 0; guard < 20 && months < 12; guard++) {
      expect(run.digest.stop.reason).not.toBe('bill');
      months += run.digest.months.length;
      let next = run.state;
      const pending = next.campaign.pendingDilemma;
      if (pending) next = loop.resolveDilemma(next, pending.instanceId, dilemmaFor(pending, next.world)!.choices[0].id);
      const contest = next.world!.people?.contest;
      if (contest && contest.backing === undefined) next = loop.backContest(next, null);
      if (months >= 12) { run = { ...run, state: next }; break; }
      run = delegate(next, 12 - months);
    }
    // The opposition's motions were tabled and failed; the advisers carried on.
    const motions = (run.state.world!.proposals ?? []).filter(proposal => proposal.author === 'SPD' && proposal.createdRound > state.world!.meta.round - 1);
    expect(motions.some(proposal => proposal.status === 'failed')).toBe(true);
    // The digest leaves out the coalition: it is the others'.
    expect(run.digest.numbers.map(entry => entry.label)).not.toContain('Koalition');
  }, 60_000);
});
