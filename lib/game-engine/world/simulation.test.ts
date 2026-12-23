import { describe, expect, it } from 'vitest';
import type { GameState } from '@/lib/types/game-state';
import type { ActionDeckId } from '@/lib/game-data/action-cards';
import { dilemmaFor } from '@/lib/game-data/campaign-events';
import { GameLoop } from '../GameLoop';
import { getAvailableCards, HAND_LIMIT } from '../action-availability';
import { governmentState, negotiatedState } from '../test-helpers';

/*
 * Seeded long-run campaigns (testing strategy: simulation runs). They check
 * that consequences emerge from the model: doing nothing is punished,
 * relentless confrontation breaks the coalition without any scripted break,
 * and cooperative governing keeps it and passes a budget every year — with
 * plausible, bounded numbers.
 */

const loop = new GameLoop();

interface Strategy { decks: ActionDeckId[]; prefer: string[]; avoid?: string[] }

const PASSIVE: Strategy = { decks: [], prefer: ['agreement', 'defer', 'local', 'mediation', 'unity', 'record', 'competence', 'agree', 'mediate', 'discipline'] };
const CONFRONT: Strategy = { decks: ['government', 'party', 'media'], prefer: ['profile', 'cap', 'conditions', 'ticket', 'targeted', 'campaign', 'staff', 'wealth', 'restart', 'contrast', 'social', 'confront', 'participate', 'block'] };
// A cooperative government does not open a fight over the ECB's treaty mandate.
const COOPERATE: Strategy = { decks: ['economy', 'government', 'media'], prefer: ['agreement', 'build', 'retraining', 'network', 'retrofit', 'pact', 'training', 'investment', 'unity', 'record', 'competence', 'mediate', 'deliver', 'soften'], avoid: ['economy-ecb-mandate', 'economy-ecb-independence'] };

function play(strategy: Strategy, seed: number, start: GameState = governmentState(1, seed)): GameState {
  let state = loop.advanceRound(start);
  for (let turn = 0; turn < 90 && !state.campaign.result; turn++) {
    // These campaigns end at their first election (regular or early): the player stops there.
    if (state.world?.meta.formationPending) { state = loop.endGame(state); break; }
    const pending = state.campaign.pendingDilemma;
    if (pending) {
      const ids = dilemmaFor(pending, state.world)!.choices.map(choice => choice.id);
      state = loop.resolveDilemma(state, pending.instanceId, ids.find(id => strategy.prefer.includes(id)) ?? ids[0]);
      continue;
    }
    for (const deck of strategy.decks) {
      while (state.hand.length < HAND_LIMIT) {
        const card = getAvailableCards(state, deck).find(candidate => candidate.execution.kind === 'immediate' && !strategy.avoid?.includes(candidate.id));
        if (!card) break;
        state = { ...state, hand: [...state.hand, card] };
      }
    }
    const playable = state.hand.find(card => card.execution.kind === 'immediate');
    if (playable) state = loop.resolveAction(state, playable);
    state = loop.advanceRound(state);
  }
  return state;
}

describe('seeded campaigns', () => {
  const seeds = [3, 8];
  const start = governmentState(1, 3);

  it('punishes doing nothing: the SPD loses ground, the AfD gains, approval falls', () => {
    for (const seed of seeds) {
      const end = play(PASSIVE, seed);
      expect(end.campaign.result?.reason).toBe('election');
      expect(end.campaign.result?.voteShares.SPD).toBeLessThan(start.polls.SPD);
      expect(end.campaign.result?.voteShares.AFD).toBeGreaterThan(start.polls.AFD);
      expect(end.publicApproval).toBeLessThan(start.publicApproval);
    }
  }, 60000);

  it('lets relentless confrontation end the coalition early, without a scripted break, and calls an early election', () => {
    for (const seed of seeds) {
      const end = play(CONFRONT, seed);
      expect(end.world?.meta.coalitionEndedBy).toBe('CDU');
      expect(end.events.some(event => event.title.includes('beendet die Koalition'))).toBe(true);
      // The game goes on to an early election three months later (Art. 68 GG), not to a game over.
      expect(end.world?.meta.elections?.at(-1)).toMatchObject({ early: true });
      expect(end.campaign.result?.reason).toBe('election');
      // Before the regular election (March 2029, round 50).
      expect(end.campaign.result!.endedAt.number).toBeLessThan(50);
    }
  }, 60000);

  it('keeps a cooperative government together and rewards it over passivity', () => {
    const gaps: number[] = [];
    for (const seed of seeds) {
      const cooperative = play(COOPERATE, seed);
      const passive = play(PASSIVE, seed);
      expect(cooperative.campaign.result?.reason).toBe('election');
      // The coalition holds to the election. Seed 8 shows the price of this bot's cards: stability slides from 70 to about 30 by
      // the third year and ends at 28 with the election in March 2029 (36 with the election in September; December 22).
      expect(cooperative.coalition!.stability).toBeGreaterThan(25);
      // The passive SPD still enacts the coalition agreement (21 own laws at seed 8, more than the cooperative 19), and since
      // the record of a term (G58, December 15) voters credit those laws too: the gap there fell from 3.1 to 1.9 points while
      // it grew from 5.5 to 8.3 at seed 3. Since a quarrelling coalition costs approval (December 16), seed 8 ends the term
      // below the passive SPD's stability; with the March election the gap is 2.9 points there (seed 3: 9.5).
      // Since homes ease the housing problem only when they are finished (L10, T2, December 23), the housing programme pays
      // off later in the term: the gap falls by 0.2 to 0.4 points at four seeds (seed 8: 1.2 to 1.0).
      // Playing must still pay at every seed, and clearly on average.
      const gap = cooperative.campaign.result!.voteShares.SPD - passive.campaign.result!.voteShares.SPD;
      expect(gap).toBeGreaterThan(0.5);
      gaps.push(gap);
      expect(cooperative.campaign.decisions.length).toBeGreaterThan(12);
      expect(cooperative.campaign.decisions.some(decision => decision.dilemmaId.startsWith('initiative:'))).toBe(true);
      // A budget passed every year up to the election year. The one for 2029 passed at seed 3; at seed 8 the quarrelling
      // coalition's first draft failed in the coalition committee in July 2028 (the campaign has begun) and the second was in
      // the Bundestag on election day in March 2029: provisional budget management, as in early 2025 (December 22).
      expect(cooperative.world!.institutions.budget_law.parameters.enactedForYear).toBeGreaterThanOrEqual(2028);
      expect((cooperative.world!.proposals ?? []).some(proposal => proposal.title.startsWith('Haushaltsgesetz 2029'))).toBe(true);
      // The debt brake held at the end of the term, debt stayed plausible.
      expect(cooperative.world!.variables['debt.ratio']).toBeGreaterThan(40);
      expect(cooperative.world!.variables['debt.ratio']).toBeLessThan(60);
      // Interest groups fought over bills; household incomes moved, within plausible bounds.
      expect(cooperative.world!.proposals!.filter(proposal => (proposal.campaigns?.length ?? 0) > 0).length).toBeGreaterThan(5);
      const shares = Object.entries(cooperative.world!.variables).filter(([id]) => id.startsWith('incomeShare.')).map(([, value]) => value);
      expect(shares).toHaveLength(8);
      expect(shares.some(share => Math.abs(share) > 0.5)).toBe(true);
      // Four minimum-wage rises lift the precarious group's share by about 10 % over the term (9.96 before persons acted, 10.03 with
      // one more bill passed; 12.3 with the world outside since December 14, whose crises move prices and jobs): the bound
      // guards against runaway values, not against that.
      for (const share of shares) expect(Math.abs(share)).toBeLessThan(13);
    }
    expect(gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length).toBeGreaterThan(3);
  }, 60000);

  it('starts a negotiated government from its agreement and keeps it playable', () => {
    const start = negotiatedState(3);
    const assessment = start.agreement!.assessment!;
    expect(start.agreement!.memberVote!.passed).toBe(true);
    expect(start.world!.variables['satisfaction.CDU']).toBeCloseTo(assessment.partnerSatisfaction, 6);
    expect(start.coalition!.stability).toBe(start.agreement!.stabilityAtSigning);
    const end = play(COOPERATE, 3, start);
    expect(end.campaign.result?.reason).toBe('election');
    expect(end.memberApproval).toBeGreaterThan(40);
    // Holding Finance lets the SPD push its tax agenda, which strains the partner: the coalition holds, but only just.
    expect(end.coalition!.stability).toBeGreaterThan(20);
  }, 60000);
});
