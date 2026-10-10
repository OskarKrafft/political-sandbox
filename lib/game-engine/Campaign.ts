import { PARTY_IDS } from '../types/enums';
import type { GameState, RoundInfo } from '../types/game-state';
import type { PendingDilemma } from '../types/campaign';
import { REGULAR_DILEMMA_IDS } from '../game-data/campaign-events';

export const CAMPAIGN_END_ROUND = 56;
export const CAMPAIGN_START_ROUND = 48;
export const ELECTION_TARGETS = { spd: 25, stability: 35, members: 40 } as const;

export function roundDate(number: number): RoundInfo {
  const monthIndex = number; // Round 1 = February (zero-based month 1).
  return { number, month: monthIndex % 12 + 1, year: 2025 + Math.floor(monthIndex / 12) };
}

/** Largest remainders keep displayed tenths summing to exactly 100%. */
export function normalizeVoteShares(polls: GameState['polls']): GameState['polls'] {
  const total = PARTY_IDS.reduce((sum, party) => sum + Math.max(0, polls[party]), 0);
  const shares = PARTY_IDS.map(party => {
    const exact = total > 0 ? Math.max(0, polls[party]) / total * 1000 : 1000 / PARTY_IDS.length;
    return { party, units: Math.floor(exact), remainder: exact % 1 };
  });
  const remainder = 1000 - shares.reduce((sum, share) => sum + share.units, 0);
  [...shares].sort((a, b) => b.remainder - a.remainder).slice(0, remainder).forEach(share => share.units++);
  return Object.fromEntries(shares.map(share => [share.party, share.units / 10])) as GameState['polls'];
}

export function concludeCampaign(state: GameState): GameState {
  if (state.campaign.result || !state.coalition) return state;
  const reason = state.coalition.stability <= 0 ? 'coalition_collapse'
    : state.memberApproval <= 10 ? 'party_revolt'
    : state.round.number >= CAMPAIGN_END_ROUND ? 'election' : null;
  if (!reason) return state;
  const voteShares = normalizeVoteShares(state.polls);
  const won = reason === 'election' && voteShares.SPD >= ELECTION_TARGETS.spd
    && state.coalition.stability >= ELECTION_TARGETS.stability && state.memberApproval >= ELECTION_TARGETS.members;
  return {
    ...state,
    campaign: {
      ...state.campaign, pendingDilemma: null,
      result: { reason, won, endedAt: { ...state.round }, voteShares },
    },
  };
}

export function nextDilemma(state: GameState): PendingDilemma | null {
  if (!state.coalition || state.campaign.result || state.round.number < 4) return null;
  const round = state.round.number;
  const milestones: Record<number, string> = { 4: 'first-hundred-days', 24: 'midterm', 48: 'campaign-launch', 53: 'debate' };
  const crisisIsReady = (id: string) => !state.campaign.decisions.some(decision => decision.dilemmaId === id && round - decision.round < 6);
  let dilemmaId = milestones[round];
  if (!dilemmaId && state.coalition.stability <= 35 && crisisIsReady('coalition-crisis')) dilemmaId = 'coalition-crisis';
  if (!dilemmaId && state.memberApproval <= 35 && crisisIsReady('party-crisis')) dilemmaId = 'party-crisis';
  if (!dilemmaId && round >= 7 && round % 3 === 1) {
    const regularCount = state.campaign.decisions.filter(decision => REGULAR_DILEMMA_IDS.includes(decision.dilemmaId)).length;
    dilemmaId = REGULAR_DILEMMA_IDS[regularCount % REGULAR_DILEMMA_IDS.length];
  }
  return dilemmaId ? { instanceId: `${dilemmaId}:${round}`, dilemmaId, round } : null;
}

export function campaignPhase(state: GameState): 'coalition' | 'governance' | 'campaign' | 'election' {
  if (state.campaign.result?.reason === 'election') return 'election';
  if (!state.coalition) return 'coalition';
  return state.round.number >= CAMPAIGN_START_ROUND ? 'campaign' : 'governance';
}
