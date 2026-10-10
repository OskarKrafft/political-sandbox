import { describe, expect, it } from 'vitest';
import { GameLoop } from './GameLoop';
import {
  agendaGain, CAMPAIGN_END_ROUND, choosePartnerInitiative, concludeCampaign, INITIATIVE_START,
  ISSUE_PRESSURE_THRESHOLD, issuePressure, nextDilemma, normalizeVoteShares, roundDate,
} from './Campaign';
import { getAvailableCards, getCardBlockReason } from './action-availability';
import { ACTION_DECKS } from '../game-data/action-cards';
import { CAMPAIGN_DILEMMAS, DILEMMAS_BY_ID, PARTNER_AGENDA } from '../game-data/campaign-events';
import type { GameState } from '../types/game-state';
import { governmentState } from './test-helpers';
import { setGoals } from './goals';

describe('campaign rules', () => {
  const loop = new GameLoop();

  it('reaches September 2029 in round 56 and never advances beyond the ending', () => {
    expect(roundDate(CAMPAIGN_END_ROUND)).toEqual({ number: 56, month: 9, year: 2029 });
    const ended = loop.advanceRound(governmentState(55));
    expect(ended.round.number).toBe(56);
    expect(ended.campaign.result?.reason).toBe('election');
    expect(loop.advanceRound(ended)).toBe(ended);
    expect(ended.campaign.pendingDilemma).toBeNull();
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

  it('ends the government when the partner leaves or the party statute removes the leadership', () => {
    const exited = governmentState(10);
    exited.world = { ...exited.world!, meta: { ...exited.world!.meta, coalitionEndedBy: 'CDU' } };
    expect(concludeCampaign(exited).campaign.result?.reason).toBe('coalition_collapse');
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

    const initiative = governmentState(INITIATIVE_START);
    expect(nextDilemma(initiative)?.dilemmaId).toMatch(/^initiative:/);

    const pressured = governmentState(9);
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

  it('lets the partner propose what gains it the most, never an item that does not help it', () => {
    const world = governmentState(6).world!;
    const item = choosePartnerInitiative(world, [], 6)!;
    const gains = PARTNER_AGENDA.map(candidate => agendaGain(world, candidate));
    expect(agendaGain(world, item)).toBe(Math.max(...gains));
    expect(agendaGain(world, item)).toBeGreaterThan(0);
    const dilemma = DILEMMAS_BY_ID[`initiative:${item.id}`];
    expect(dilemma.choices.map(choice => choice.id)).toEqual(['agree', 'soften', 'block']);
    expect(dilemma.choices[2].acts.every(act => act.kind !== 'propose')).toBe(true);
  });

  it('describes every situation choice as acts, never as metric changes', () => {
    for (const dilemma of [...CAMPAIGN_DILEMMAS, ...PARTNER_AGENDA.map(item => DILEMMAS_BY_ID[`initiative:${item.id}`])]) {
      for (const choice of dilemma.choices) {
        expect(choice.acts.length).toBeGreaterThan(0);
        expect(JSON.stringify(choice)).not.toMatch(/adjust_(public|member|faction|party|coalition|poll)/);
      }
    }
  });

  it('uses four-round cooldowns and unique reform requirements for card availability', () => {
    const state = governmentState(2);
    const action = ACTION_DECKS.party[0];
    const played = loop.resolveAction({ ...state, hand: [action] }, action);
    expect(getCardBlockReason(played, action)).toContain('Runde 6');
    expect(getCardBlockReason({ ...played, round: roundDate(6), actionPlayed: false }, action)).toBeNull();
    const reform = ACTION_DECKS.government.find(card => card.requirement?.ministry === 'Finanzen')!;
    const withoutFinance = { ...state, coalition: { ...state.coalition!, ministryAllocation: {} }, agreement: null };
    expect(getCardBlockReason(withoutFinance, reform)).toContain('Finanzen');
    expect(getCardBlockReason(state, reform)).toBeNull();
    const reformed = loop.resolveAction({ ...state, hand: [reform] }, reform);
    // The reform is a bill now: a consent law that the coalition, the Bundestag and the Bundesrat must pass.
    expect(reformed.world!.institutions.wealth_tax.parameters.ratePct).toBe(0);
    expect(reformed.world!.proposals!.at(-1)).toMatchObject({ procedure: 'consent_law', status: 'pending', author: 'SPD', stage: 0 });
    expect(getCardBlockReason({ ...reformed, round: roundDate(30) }, reform)).toBe('Liegt im Gesetzgebungsverfahren: Koalitionsausschuss.');
    // The Union blocks the tax reform in the coalition committee; after a cooling-off period it can be introduced again.
    const blocked = loop.advanceRound(reformed);
    const bill = blocked.world!.proposals!.at(-1)!;
    expect(bill).toMatchObject({ status: 'failed', record: [expect.objectContaining({ kind: 'coalition', passed: false })] });
    const again = bill.record[0].round + 4;
    expect(getCardBlockReason({ ...blocked, campaign: { ...blocked.campaign, pendingDilemma: null } }, reform)).toBe(`Gescheitert im Koalitionsausschuss; ab Runde ${again} erneut einbringbar.`);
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
    const state = governmentState(56);
    state.world = setGoals(state.world!, [
      { text: 'SPD über 45 %', summary: '', conditions: [{ measure: { kind: 'variable', variable: 'poll.SPD' }, op: '>=', target: 45 }] },
      { text: 'Bis zur Wahl regieren', summary: '', conditions: [{ measure: { kind: 'term_completed' }, op: '>=', target: 1 }] },
    ], 2);
    const result = concludeCampaign(state).campaign.result!;
    expect(result.reason).toBe('election');
    expect(result.goals.map(goal => goal.met)).toEqual([false, true]);
    expect(result).not.toHaveProperty('won');
    expect(concludeCampaign({ ...state, world: { ...state.world, goals: undefined } }).campaign.result!.goals).toEqual([]);
  });

  it('rejects a locked reform even when it is present in a stale saved hand', () => {
    const state = { ...governmentState(), agreement: null };
    state.coalition = { ...state.coalition!, ministryAllocation: {} };
    const reform = ACTION_DECKS.government.find(card => card.requirement?.ministry === 'Finanzen')!;
    const withReform = { ...state, hand: [reform] };
    expect(loop.resolveAction(withReform, reform)).toBe(withReform);
  });
});
