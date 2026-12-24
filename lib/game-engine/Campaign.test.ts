import { describe, expect, it } from 'vitest';
import { GameLoop } from './GameLoop';
import {
  awaitingAnswer, budgetSituation, calendarRound, CAMPAIGN_END_ROUND, CAMPAIGN_MONTHS, concludeCampaign, LEGACY_ELECTION_ROUND, nextElectionRound, withResult,
  ISSUE_PRESSURE_THRESHOLD, issuePressure, nextDilemma, normalizeVoteShares, roundDate,
} from './Campaign';
import { getAvailableCards, getCardBlockReason } from './action-availability';
import { ACTION_DECKS } from '../game-data/action-cards';
import { CAMPAIGN_DILEMMAS, DILEMMAS_BY_ID, PARTNER_AGENDA, dilemmaFor } from '../game-data/campaign-events';
import { BUDGET_DRAFT, BUDGET_PARTNER } from '../game-data/budget-events';
import { crisisDue } from '../game-data/crisis-events';
import { monthLabel, projectBudget } from './world/fiscal';
import type { GameState } from '../types/game-state';
import { applyActs } from './world/engine';
import { governmentState } from './test-helpers';
import { setGoals } from './goals';

/** A state whose budgets are already passed, so that the annual budget situation stays out of the way. */
const budgeted = (state: GameState): GameState => {
  const world = structuredClone(state.world!);
  world.institutions.budget_law.parameters.enactedForYear = 2030;
  return { ...state, world };
};

describe('campaign rules', () => {
  const loop = new GameLoop();

  it('holds the election in March 2029 (round 50, Art. 39 GG): the term goes into the record, the month waits for a government', () => {
    expect(roundDate(CAMPAIGN_END_ROUND)).toEqual({ number: 50, month: 3, year: 2029 });
    expect(governmentState(2).world!.meta.electionRound).toBe(CAMPAIGN_END_ROUND);
    const elected = loop.advanceRound(governmentState(CAMPAIGN_END_ROUND - 1));
    expect(elected.round.number).toBe(CAMPAIGN_END_ROUND);
    expect(elected.campaign.result).toBeNull();
    expect(elected.world!.meta.formationPending).toBe(true);
    expect(loop.advanceRound(elected)).toBe(elected);
    expect(elected.campaign.pendingDilemma).toBeNull();
    expect(elected.campaign.terms).toEqual([expect.objectContaining({ number: 1, governing: true, government: ['CDU', 'SPD'], chancellor: 'CDU', election: elected.world!.meta.elections![0] })]);
    // The player can stop here, with the election's result as the balance …
    const ended = loop.endGame(elected);
    expect(ended.campaign.result).toMatchObject({ reason: 'election', voteShares: elected.world!.meta.elections![0].shares });
    // … or go on, for instance into opposition, and the months run again.
    const opposition = loop.formOpposition(elected);
    expect(opposition.coalition?.playerRole).toBe('opposition');
    expect(opposition.agreement).toBeNull();
    // In opposition a decision may wait first (December 2026: another party's motion, a Bundesrat vote); then the months run.
    const pending = opposition.campaign.pendingDilemma;
    const answered = pending ? loop.resolveDilemma(opposition, pending.instanceId, dilemmaFor(pending, opposition.world)!.choices[0].id) : opposition;
    expect(loop.advanceRound(answered).round.number).toBe(CAMPAIGN_END_ROUND + 1);
  });

  it('puts the campaign\'s situations before the election a world holds, also in a save that still holds it in September', () => {
    const world = governmentState(2).world!;
    const launch = CAMPAIGN_DILEMMAS.find(dilemma => dilemma.id === 'campaign-launch')!.trigger as { round: number };
    // Eight months before the election (CAMPAIGN_MONTHS), as authored for round 50 …
    expect(calendarRound(world, launch.round)).toBe(CAMPAIGN_END_ROUND - CAMPAIGN_MONTHS);
    // … and in a save that holds it in September 2029 (round 56), still eight months before it; the term's early ones stay.
    const old = { ...world, meta: { ...world.meta, electionRound: 56 } };
    expect(calendarRound(old, launch.round)).toBe(56 - CAMPAIGN_MONTHS);
    expect(calendarRound(old, 24)).toBe(24);
    // A save from before several terms knows no election round: it ends in September 2029, as it was made.
    expect(nextElectionRound({ world: { ...world, meta: { ...world.meta, electionRound: undefined } } })).toBe(LEGACY_ELECTION_ROUND);
  });

  it('requires a pending choice before passing or playing a card', () => {
    const state = loop.advanceRound(governmentState(3));
    expect(state.campaign.pendingDilemma?.dilemmaId).toBe('first-hundred-days');
    expect(loop.advanceRound(state)).toBe(state);
    const withCard = { ...state, hand: [ACTION_DECKS.party[0]] };
    expect(loop.resolveAction(withCard, withCard.hand[0])).toBe(withCard);
    expect(getAvailableCards(state, 'media')).toEqual([]);
    expect(loop.resolveDilemma(state, 'wrong-instance', 'listen')).toBe(state);
    expect(loop.resolveDilemma(state, state.campaign.pendingDilemma!.instanceId, 'missing-choice')).toBe(state);
  });

  it('records a choice as facts in the world without spending the month or setting any metric', () => {
    const pending = loop.advanceRound(governmentState(3));
    const instance = pending.campaign.pendingDilemma!.instanceId;
    const chosen = loop.resolveDilemma(pending, instance, 'listen');
    expect(chosen.round.number).toBe(4);
    expect(chosen.memberApproval).toBe(pending.memberApproval);
    expect(chosen.campaign.decisions).toHaveLength(1);
    expect(chosen.world!.actors.jusos.memory.at(-1)).toMatchObject({ kind: 'consultation', from: 'SPD', size: 2 });
    expect(chosen.events.at(-1)?.facts?.join(' ')).toContain('Einbindung');
    expect(loop.resolveDilemma(chosen, instance, 'listen')).toBe(chosen);
  });

  it('goes on when the partner leaves (an early election follows); the party statute removing the leadership ends the game', () => {
    const exited = governmentState(10);
    exited.world = { ...exited.world!, meta: { ...exited.world!.meta, coalitionEndedBy: 'CDU' } };
    expect(concludeCampaign(exited).campaign.result).toBeNull();
    const revolt = { ...governmentState(10), memberApproval: 20 };
    const ended = concludeCampaign(revolt);
    expect(ended.campaign.result?.reason).toBe('party_revolt');
    const withCard = { ...ended, hand: [ACTION_DECKS.party[0]] };
    expect(loop.resolveAction(withCard, withCard.hand[0])).toBe(withCard);
    expect(getAvailableCards(ended, 'party')).toEqual([]);
  });

  it('raises situations from the calendar, crises, the partner agenda and issue pressure', () => {
    const calendar = governmentState(24);
    expect(nextDilemma(calendar)?.dilemmaId).toBe('midterm');

    const crisis = { ...governmentState(9), coalition: { ...governmentState(9).coalition!, stability: 30 } };
    expect(nextDilemma(crisis)?.dilemmaId).toBe('coalition-crisis');
    const decided = { ...crisis, campaign: { ...crisis.campaign, decisions: [{ instanceId: 'c:8', dilemmaId: 'coalition-crisis', choiceId: 'mediate', round: 8, title: '', choiceTitle: '' }] } };
    expect(nextDilemma(decided)?.dilemmaId).not.toBe('coalition-crisis');

    // The partner's own initiative in the coalition committee waits for the SPD's answer.
    const initiative = budgeted(governmentState(6));
    initiative.world = applyActs(initiative.world!, 'CDU', [{ kind: 'propose', changes: [{ kind: 'set_parameter', institution: 'migration_policy', parameter: 'strictness', value: 0.75 }], title: 'Initiative der CDU/CSU: Migrationspolitik' }], { id: 'cdu', title: 'Initiative' }).world;
    const waiting = awaitingAnswer(initiative.world, []);
    expect(waiting).toMatchObject({ author: 'CDU', stage: 0 });
    expect(nextDilemma(initiative)?.dilemmaId).toBe(`initiative:${waiting!.id}`);
    // A foreign crisis the same month waits for the next: the committee decides now (December 24, 2026).
    const both = { ...initiative, world: { ...initiative.world!, log: [...initiative.world!.log, { id: 'crisis:sabotage:6', round: 6, kind: 'shock' as const, issue: 'security_defence', title: 'Sabotage', description: '', magnitude: 0.1, crisis: 'sabotage', power: 'russia' }] } };
    expect(nextDilemma(both)?.dilemmaId).toBe(`initiative:${waiting!.id}`);
    expect(crisisDue(both.world, [], 7)?.dilemmaId).toBe('crisis:sabotage:6');

    const pressured = budgeted(governmentState(9));
    // The partner's last initiative was recent enough, and the last situation is two months back.
    pressured.campaign.decisions = [{ instanceId: 'i:6', dilemmaId: 'initiative:cdu-migration', choiceId: 'soften', round: 6, title: '', choiceTitle: '' },
      { instanceId: 'x:7', dilemmaId: 'first-hundred-days', choiceId: 'listen', round: 7, title: '', choiceTitle: '' }];
    const world = structuredClone(pressured.world!);
    world.variables['problem.housing'] = 0.95;
    world.variables['salience.housing'] = 0.2;
    pressured.world = world;
    expect(issuePressure(world, 'housing')).toBeGreaterThan(ISSUE_PRESSURE_THRESHOLD);
    expect(nextDilemma(pressured)?.dilemmaId).toBe('housing');
  });

  it('lets the player answer the partner\'s own initiative: agree, soften to half its reach, or block in the coalition committee', () => {
    const state = budgeted(governmentState(6));
    state.world = applyActs(state.world!, 'CDU', [{ kind: 'propose', changes: [{ kind: 'set_parameter', institution: 'migration_policy', parameter: 'strictness', value: 0.75 }], title: 'Initiative der CDU/CSU: Migrationspolitik' }], { id: 'cdu', title: 'Initiative' }).world;
    const pending = nextDilemma(state)!;
    const dilemma = dilemmaFor(pending, state.world)!;
    const label = state.world.institutions.migration_policy.label;
    expect(dilemma.title).toBe(`Die CDU/CSU bringt eine Initiative ein: ${label}`);
    // In words, the numbers on tap (December 22, 2026).
    expect(dilemma.description).toMatch(new RegExp(`^${label}: Restriktivität deutlich höher .*0,5 → 0,75`));
    expect(dilemma.choices.map(choice => choice.id)).toEqual(['agree', 'soften', 'block']);
    expect(dilemma.choices[2].acts.every(act => act.kind !== 'propose')).toBe(true);
    // Softened: the bill is halved and the SPD agrees; the committee then passes it with the SPD's line.
    const softened = loop.resolveDilemma({ ...state, campaign: { ...state.campaign, pendingDilemma: pending } }, pending.instanceId, 'soften');
    const bill = softened.world!.proposals!.find(entry => entry.author === 'CDU')!;
    expect(bill).toMatchObject({ lines: { SPD: 'yes' }, title: 'Initiative der CDU/CSU: Migrationspolitik (Kompromiss)' });
    expect(bill.changes[0]).toMatchObject({ value: 0.625 });
    expect(awaitingAnswer(softened.world!, softened.campaign.decisions)).toBeNull();
    const decided = loop.advanceRound(softened);
    expect(decided.world!.proposals!.find(entry => entry.id === bill.id)!.record[0]).toMatchObject({ kind: 'coalition', passed: true });
    // Blocked: the committee fails it and the partner remembers.
    const blocked = loop.advanceRound(loop.resolveDilemma({ ...state, campaign: { ...state.campaign, pendingDilemma: pending } }, pending.instanceId, 'block'));
    const failed = blocked.world!.proposals!.find(entry => entry.id === bill.id)!;
    expect(failed).toMatchObject({ status: 'failed' });
    expect(failed.record[0].votes!.byActor.SPD).toMatchObject({ vote: 'no', reason: 'Entscheidung der Parteiführung: abgelehnt' });
    expect(blocked.world!.actors.CDU.memory.some(entry => entry.note?.includes('blockiert'))).toBe(true);
  });

  it('describes every situation choice as acts, never as metric changes', () => {
    for (const dilemma of [...CAMPAIGN_DILEMMAS, ...PARTNER_AGENDA.map(item => DILEMMAS_BY_ID[`initiative:${item.id}`])]) {
      for (const choice of dilemma.choices) {
        expect(choice.acts.length).toBeGreaterThan(0);
        expect(JSON.stringify(choice)).not.toMatch(/adjust_(public|member|faction|party|coalition|poll)/);
      }
    }
  });

  it('offers a card only for rules the world knows (older saves without the ECB)', () => {
    const state = governmentState(4);
    const card = ACTION_DECKS.economy.find(entry => entry.id === 'economy-ecb-independence')!;
    expect(getCardBlockReason(state, card)).toBeNull();
    const world = structuredClone(state.world!);
    delete world.institutions.ecb_mandate;
    expect(getCardBlockReason({ ...state, world }, card)).toBe('In diesem älteren Spielstand nicht verfügbar.');
  });

  it('uses four-round cooldowns and unique reform requirements for card availability', () => {
    const state = governmentState(2);
    const action = ACTION_DECKS.party[0];
    const played = loop.resolveAction({ ...state, hand: [action] }, action);
    // The month it opens again, as the calendar names it (round 6 is July 2025).
    expect(getCardBlockReason(played, action)).toBe('Ab Juli 2025 wieder verfügbar.');
    expect(getCardBlockReason({ ...played, round: roundDate(6), actionPlayed: false }, action)).toBeNull();
    const reform = ACTION_DECKS.government.find(card => card.id === 'reform-fair-tax')!;
    const withoutFinance = { ...state, coalition: { ...state.coalition!, ministryAllocation: {} }, agreement: null };
    expect(getCardBlockReason(withoutFinance, reform)).toContain('Finanzen');
    expect(getCardBlockReason(state, reform)).toBeNull();
    const reformed = loop.resolveAction({ ...state, hand: [reform] }, reform);
    // The reform is a bill now: a consent law that the coalition, the Bundestag and the Bundesrat must pass.
    expect(reformed.world!.institutions.wealth_tax.parameters.ratePct).toBe(0);
    expect(reformed.world!.proposals!.at(-1)).toMatchObject({ procedure: 'consent_law', status: 'pending', author: 'SPD', stage: 0 });
    // Where it is and when that stage votes: the one thing that opens the card again (December 23).
    expect(getCardBlockReason({ ...reformed, round: roundDate(30) }, reform)).toBe('„Steuergerechtigkeitsreform“ liegt noch im Koalitionsausschuss; abgestimmt wird zum Monatsende.');
    // The Union blocks the tax reform in the coalition committee; after a cooling-off period it can be introduced again.
    const blocked = loop.advanceRound(reformed);
    const bill = blocked.world!.proposals!.find(proposal => proposal.title === 'Steuergerechtigkeitsreform')!;
    expect(bill).toMatchObject({ status: 'failed', record: [expect.objectContaining({ kind: 'coalition', passed: false })] });
    const again = bill.record[0].round + 4;
    // The month it opens again, as the calendar names it (December 23: „ab Runde 9“ named a count the game shows nowhere).
    expect(getCardBlockReason({ ...blocked, campaign: { ...blocked.campaign, pendingDilemma: null } }, reform)).toBe(`Gescheitert im Koalitionsausschuss; ab ${monthLabel(blocked.world!, again)} erneut einbringbar.`);
    const later = { ...blocked, round: roundDate(again), actionPlayed: false, campaign: { ...blocked.campaign, pendingDilemma: null } };
    expect(getCardBlockReason(later, reform)).toBeNull();
    const reintroduced = loop.resolveAction({ ...later, hand: [reform] }, reform);
    expect(reintroduced.world!.proposals!.filter(proposal => proposal.title === 'Steuergerechtigkeitsreform').map(proposal => proposal.status)).toEqual(['failed', 'pending']);
    expect(reintroduced.discardedActionIds.filter(id => id === reform.id)).toHaveLength(1);
    expect(getAvailableCards({ ...state, hand: Object.values(ACTION_DECKS).flat().slice(0, 5) }, 'party')).toEqual([]);
  });

  it('normalizes votes to exactly 100%, deterministically, including empty polls', () => {
    const shares = normalizeVoteShares(governmentState().polls);
    expect(Object.values(shares).reduce((a, b) => a + Math.round(b * 10), 0)).toBe(1000);
    const empty = Object.fromEntries(Object.keys(shares).map(party => [party, 0])) as GameState['polls'];
    expect(Object.values(normalizeVoteShares(empty)).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("ends with a balance of the player's own goals instead of a fixed win condition", () => {
    const state = governmentState(CAMPAIGN_END_ROUND);
    state.world = setGoals(state.world!, [
      { text: 'SPD über 45 %', summary: '', conditions: [{ measure: { kind: 'variable', variable: 'poll.SPD' }, op: '>=', target: 45 }] },
      { text: 'Bis zur Wahl regieren', summary: '', conditions: [{ measure: { kind: 'term_completed' }, op: '>=', target: 1 }] },
    ], 2);
    const result = withResult(state, 'election').campaign.result!;
    expect(result.reason).toBe('election');
    expect(result.goals.map(goal => goal.met)).toEqual([false, true]);
    expect(result).not.toHaveProperty('won');
    expect(withResult({ ...state, world: { ...state.world!, goals: undefined } }, 'election').campaign.result!.goals).toEqual([]);
  });

  it('rejects a locked reform even when it is present in a stale saved hand', () => {
    const state = { ...governmentState(), agreement: null };
    state.coalition = { ...state.coalition!, ministryAllocation: {} };
    const reform = ACTION_DECKS.government.find(card => card.id === 'reform-fair-tax')!;
    const withReform = { ...state, hand: [reform] };
    expect(loop.resolveAction(withReform, reform)).toBe(withReform);
  });

  it('drafts the budget every summer from the world\'s projection; the finance ministry decides who drafts', () => {
    const june = governmentState(5);
    const pending = budgetSituation(june)!;
    expect(pending).toMatchObject({ dilemmaId: BUDGET_DRAFT, params: { year: 2026, fromYear: 2025, partner: 0 } });
    expect(pending.params!.gap).toBeCloseTo(projectBudget(june.world!, 13)!.gap, 1);
    expect(nextDilemma(june)).toEqual(pending);
    const dilemma = dilemmaFor(pending, june.world)!;
    expect(dilemma.title).toBe('Haushalte 2025 und 2026: dein Entwurf');
    expect(dilemma.choices.map(choice => choice.id)).toEqual(['balanced', 'cuts', 'taxes', 'emergency']);
    // Tax measures are separate bills; the budget law itself carries the cuts.
    const balanced = dilemma.choices[0].acts.filter(act => act.kind === 'propose');
    expect(balanced.map(act => act.kind === 'propose' && act.title)).toEqual(['Haushaltsgesetz 2026 (Konsolidierung)', 'Steueränderungsgesetz 2026']);

    const chosen = loop.resolveDilemma({ ...june, campaign: { ...june.campaign, pendingDilemma: pending } }, pending.instanceId, 'emergency');
    // The annual budget with an emergency needs both: the budget law's months and the emergency's absolute majority.
    expect(chosen.world!.proposals!.at(-1)).toMatchObject({ title: 'Haushaltsgesetz 2026 (Notlagenkredite)', procedure: 'budget_law+emergency_budget', status: 'pending' });
    expect(chosen.world!.procedures!['budget_law+emergency_budget']).toMatchObject({
      label: 'Haushaltsgesetz mit Notlagenbeschluss',
      stages: [{ kind: 'coalition', months: 1 }, { kind: 'cabinet', months: 1 }, { kind: 'bundestag', rule: 'absolute_majority', months: 3 }, { kind: 'bundesrat', months: 1 }],
    });
    // While the draft is on its way, no new budget situation arises.
    expect(budgetSituation({ ...chosen, round: roundDate(6) })).toBeNull();

    // When the Union holds the finance ministry, it drafts; the player can agree, renegotiate or block.
    const union = governmentState(5);
    union.world = { ...union.world!, meta: { ...union.world!.meta, ministries: { ...union.world!.meta.ministries, Finanzen: 'CDU' } } };
    const draft = budgetSituation(union)!;
    expect(draft).toMatchObject({ dilemmaId: BUDGET_PARTNER, params: { partner: 1 } });
    expect(dilemmaFor(draft, union.world)!.choices.map(choice => choice.id)).toEqual(['agree', 'soften', 'block']);
    // Once a budget covers next year, the summer passes without a budget situation.
    expect(budgetSituation(budgeted(governmentState(7)))).toBeNull();
  });

  it('tries again while a year has no budget law', () => {
    const state = governmentState(14);
    const decided = { ...state, campaign: { ...state.campaign, decisions: [{ instanceId: 'b:12', dilemmaId: BUDGET_DRAFT, choiceId: 'cuts', round: 12, title: '', choiceTitle: '' }] } };
    expect(budgetSituation(decided)).toBeNull();
    const later = governmentState(15);
    const retry = budgetSituation({ ...later, campaign: { ...later.campaign, decisions: decided.campaign.decisions } })!;
    expect(retry.params).toMatchObject({ year: 2026, fromYear: 2025 });
  });

});
