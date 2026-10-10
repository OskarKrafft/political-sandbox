import { describe, expect, it } from 'vitest';
import { createInitialState } from './GameState';
import { GameLoop } from './GameLoop';
import { CAMPAIGN_END_ROUND, concludeCampaign, normalizeVoteShares, roundDate } from './Campaign';
import { getAvailableCards, getCardBlockReason } from './action-availability';
import { ACTION_DECKS } from '../game-data/action-cards';
import { DILEMMAS_BY_ID } from '../game-data/campaign-events';
import type { GameState } from '../types/game-state';

function government(round = 2): GameState {
  return {
    ...createInitialState(), gameStarted: true, round: roundDate(round),
    coalition: { isActive: true, partners: ['CDU', 'SPD'], leadingParty: 'CDU', playerRole: 'vice-chancellor', ministryAllocation: { 'Arbeit & Soziales': 'SPD' }, stability: 74 },
  };
}

describe('playable campaign', () => {
  const loop = new GameLoop();

  it('reaches September 2029 in round 56 and never advances beyond the ending', () => {
    expect(roundDate(CAMPAIGN_END_ROUND)).toEqual({ number: 56, month: 9, year: 2029 });
    const state = government(55);
    const ended = loop.advanceRound(state);
    expect(ended.round.number).toBe(56);
    expect(ended.campaign.result?.reason).toBe('election');
    expect(loop.advanceRound(ended)).toBe(ended);
    expect(ended.campaign.pendingDilemma).toBeNull();
  });

  it('requires a dilemma choice before either passing or playing a card', () => {
    const state = loop.advanceRound(government(3));
    expect(state.campaign.pendingDilemma?.dilemmaId).toBe('first-hundred-days');
    expect(loop.advanceRound(state)).toBe(state);
    state.hand = [ACTION_DECKS.party[0]];
    expect(loop.resolveAction(state, state.hand[0])).toBe(state);
    expect(getAvailableCards(state, 'media')).toEqual([]);
    expect(loop.resolveDilemma(state, 'wrong-instance', 'listen')).toBe(state);
    expect(loop.resolveDilemma(state, state.campaign.pendingDilemma!.instanceId, 'missing-choice')).toBe(state);
  });

  it('persists a choice and applies its delayed effects exactly once without spending the month', () => {
    const pending = loop.advanceRound(government(3));
    const instance = pending.campaign.pendingDilemma!.instanceId;
    const chosen = loop.resolveDilemma(pending, instance, 'listen');
    expect(chosen.round.number).toBe(4);
    expect(chosen.memberApproval).toBe(pending.memberApproval + 3);
    expect(chosen.campaign.decisions).toHaveLength(1);
    expect(chosen.campaign.scheduledConsequences[0].dueRound).toBe(6);
    expect(loop.resolveDilemma(chosen, instance, 'listen')).toBe(chosen);
    const reloaded = JSON.parse(JSON.stringify(chosen)) as GameState;
    const next = loop.advanceRound(reloaded);
    const delivered = loop.advanceRound(next);
    expect(delivered.memberApproval).toBe(chosen.memberApproval - 2 + 5);
    expect(delivered.campaign.scheduledConsequences).toEqual([]);
    expect(delivered.events.filter(event => event.title === 'Mitgliederforen zeigen Wirkung')).toHaveLength(1);
    expect(pending.campaign.decisions).toEqual([]);
    expect(chosen.campaign.scheduledConsequences).toHaveLength(1);
  });

  it('ends immediately on a coalition breakdown or party revolt, including a fatal dilemma', () => {
    const coalition = government();
    coalition.coalition!.stability = 1;
    expect(loop.advanceRound(coalition).campaign.result?.reason).toBe('coalition_collapse');
    const party = government();
    party.memberApproval = 11;
    const ended = loop.advanceRound(party);
    expect(ended.campaign.result?.reason).toBe('party_revolt');
    ended.hand = [ACTION_DECKS.party[0]];
    expect(loop.resolveAction(ended, ended.hand[0])).toBe(ended);
    expect(getAvailableCards(ended, 'party')).toEqual([]);
    const crisis = government(8);
    crisis.coalition!.stability = 5;
    crisis.campaign.pendingDilemma = { instanceId: 'coalition-crisis:8', dilemmaId: 'coalition-crisis', round: 8 };
    expect(loop.resolveDilemma(crisis, 'coalition-crisis:8', 'confront').campaign.result?.reason).toBe('coalition_collapse');
  });

  it('prioritizes crises but does not repeat the same crisis in consecutive rounds', () => {
    const state = government(7);
    state.coalition!.stability = 30;
    const crisis = loop.advanceRound(state);
    expect(crisis.campaign.pendingDilemma?.dilemmaId).toBe('coalition-crisis');
    const chosen = loop.resolveDilemma(crisis, crisis.campaign.pendingDilemma!.instanceId, 'confront');
    expect(loop.advanceRound(chosen).campaign.pendingDilemma?.dilemmaId).not.toBe('coalition-crisis');
  });

  it('uses four-round cooldowns and unique reform requirements for card availability', () => {
    const state = government();
    const action = ACTION_DECKS.party[0];
    state.hand = [action];
    const played = loop.resolveAction(state, action);
    expect(getCardBlockReason(played, action)).toContain('Runde 6');
    expect(getCardBlockReason({ ...played, round: roundDate(6), actionPlayed: false }, action)).toBeNull();
    const reform = ACTION_DECKS.government.find(card => card.requirement?.ministry === 'Finanzen')!;
    expect(getCardBlockReason(state, reform)).toContain('Finanzen');
    state.coalition!.ministryAllocation.Finanzen = 'SPD';
    expect(getCardBlockReason(state, reform)).toBeNull();
    state.hand = [reform];
    const reformed = loop.resolveAction(state, reform);
    expect(getCardBlockReason({ ...reformed, round: roundDate(30) }, reform)).toContain('bereits umgesetzt');
    const fullHand = { ...government(), hand: Object.values(ACTION_DECKS).flat().slice(0, 5) };
    expect(getAvailableCards(fullHand, 'party')).toEqual([]);
  });

  it('normalizes votes to exactly 100%, deterministically, including empty polls', () => {
    const shares = normalizeVoteShares(government().polls);
    expect(Object.values(shares).reduce((a, b) => a + Math.round(b * 10), 0)).toBe(1000);
    const empty = Object.fromEntries(Object.keys(shares).map(party => [party, 0])) as GameState['polls'];
    expect(Object.values(normalizeVoteShares(empty)).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('only wins the election when all published criteria are met', () => {
    const state = government(56);
    state.polls.SPD = 45;
    expect(concludeCampaign(state).campaign.result?.won).toBe(true);
    expect(concludeCampaign({ ...state, memberApproval: 39 }).campaign.result?.won).toBe(false);
    expect(concludeCampaign({ ...state, coalition: { ...state.coalition!, stability: 34 } }).campaign.result?.won).toBe(false);
    state.polls.SPD = 10;
    expect(concludeCampaign(state).campaign.result?.won).toBe(false);
  });

  it('counts consequences due on election day but leaves later promises out of the result', () => {
    const state = government(55);
    state.campaign.scheduledConsequences = [
      { id: 'on-time', dueRound: 56, title: 'Mobilisierung', description: '', effects: [{ type: 'adjust_poll', party: 'SPD', delta: 30 }] },
      { id: 'too-late', dueRound: 57, title: 'Späte Investition', description: '', effects: [{ type: 'adjust_poll', party: 'SPD', delta: 20 }] },
    ];
    const ended = loop.advanceRound(state);
    expect(ended.polls.SPD).toBe(49);
    expect(ended.campaign.result?.won).toBe(true);
    expect(ended.campaign.scheduledConsequences.map(effect => effect.id)).toEqual(['too-late']);
    expect(loop.advanceRound(ended)).toBe(ended);
  });

  it('rejects a locked reform even when it is present in a stale saved hand', () => {
    const state = government();
    const reform = ACTION_DECKS.government.find(card => card.requirement?.ministry === 'Finanzen')!;
    state.hand = [reform];
    expect(loop.resolveAction(state, reform)).toBe(state);
  });

  it('can finish a complete campaign using repeated cards and authored choices', () => {
    let state = government();
    for (let turn = 0; turn < 100 && !state.campaign.result; turn++) {
      const pending = state.campaign.pendingDilemma;
      if (pending) {
        const dilemma = DILEMMAS_BY_ID[pending.dilemmaId];
        // Pick the choice that best protects the current weakest resource.
        const score = (effects: typeof dilemma.choices[number]['effects']) => effects.reduce((sum, effect) => {
          const weight = effect.type === 'adjust_member_approval' ? 100 / state.memberApproval
            : effect.type === 'adjust_coalition_stability' ? 100 / state.coalition!.stability
            : effect.type === 'adjust_public_approval' ? 30 / Math.max(1, state.publicApproval) : 1;
          return sum + effect.delta * weight;
        }, 0);
        const choice = [...dilemma.choices].sort((a, b) => score(b.effects) - score(a.effects))[0];
        state = loop.resolveDilemma(state, pending.instanceId, choice.id);
      }
      const decks = state.memberApproval < 45 ? ['party', 'government', 'economy', 'media'] as const
        : state.coalition!.stability < 45 ? ['economy', 'party', 'government', 'media'] as const
        : ['media', 'government', 'party', 'economy'] as const;
      const action = decks.flatMap(deck => getAvailableCards(state, deck)).find(card => card.execution.kind === 'immediate');
      if (action) state = loop.resolveAction({ ...state, hand: [action] }, action);
      state = loop.advanceRound(state);
    }
    expect(state.campaign.result?.reason).toBe('election');
    expect(state.campaign.result?.won).toBe(true);
    expect(state.round).toEqual(roundDate(56));
    expect(state.campaign.decisions.length).toBeGreaterThan(15);
    expect(state.events.filter(event => event.sourceActionId).length).toBeGreaterThan(35);
    expect(state.pollHistory.at(-1)?.round).toBe(56);
    expect(state.publicApproval).toBeGreaterThanOrEqual(0);
    expect(state.memberApproval).toBeLessThanOrEqual(100);
  });
});
