import type { GameState, RoundInfo } from '../types/game-state';
import type { CampaignDecision, PendingDilemma } from '../types/campaign';
import type { World } from '../types/world';
import { CAMPAIGN_DILEMMAS, PARTNER_AGENDA, type AgendaItem } from '../game-data/campaign-events';
import { evaluateGoal } from './goals';

export const CAMPAIGN_END_ROUND = 56;
export const CAMPAIGN_START_ROUND = 48;

/** Issue pressure (public salience × problem) above which an issue situation arises. */
export const ISSUE_PRESSURE_THRESHOLD = 0.07;
/** Months before the same issue situation can return. */
export const ISSUE_COOLDOWN = 12;
/** Minimum months between two situations that are not calendar or crisis driven. */
export const SITUATION_GAP = 2;
/** The coalition partner brings its own initiative at most every this many months. */
export const INITIATIVE_INTERVAL = 6;
export const INITIATIVE_START = 6;

export function roundDate(number: number): RoundInfo {
  const monthIndex = number; // Round 1 = February (zero-based month 1).
  return { number, month: monthIndex % 12 + 1, year: 2025 + Math.floor(monthIndex / 12) };
}

/** Largest remainders keep displayed tenths summing to exactly 100%. */
export function normalizeVoteShares(polls: GameState['polls']): GameState['polls'] {
  // Every party in the polls counts, including parties founded during play.
  const parties = Object.keys(polls);
  const total = parties.reduce((sum, party) => sum + Math.max(0, polls[party]), 0);
  const shares = parties.map(party => {
    const exact = total > 0 ? Math.max(0, polls[party]) / total * 1000 : 1000 / parties.length;
    return { party, units: Math.floor(exact), remainder: exact % 1 };
  });
  const remainder = 1000 - shares.reduce((sum, share) => sum + share.units, 0);
  [...shares].sort((a, b) => b.remainder - a.remainder).slice(0, remainder).forEach(share => share.units++);
  return Object.fromEntries(shares.map(share => [share.party, share.units / 10])) as GameState['polls'];
}

/**
 * Ends the campaign when an actor ends the coalition, when the party statute
 * removes the leadership, or at the election, and draws the balance of the
 * player's goals.
 */
export function concludeCampaign(state: GameState): GameState {
  if (state.campaign.result || !state.coalition) return state;
  const world = state.world;
  const leadershipThreshold = world?.actors[world.meta.player]?.traits.leadershipThreshold ?? 20;
  const reason = world?.meta.coalitionEndedBy ? 'coalition_collapse'
    : state.memberApproval <= leadershipThreshold ? 'party_revolt'
    : state.round.number >= CAMPAIGN_END_ROUND ? 'election' : null;
  if (!reason) return state;
  const voteShares = normalizeVoteShares(state.polls);
  const ended: GameState = {
    ...state,
    campaign: { ...state.campaign, pendingDilemma: null, result: { reason, endedAt: { ...state.round }, voteShares, goals: [] } },
  };
  // The balance of the player's own goals, measured at the end of the term.
  const goals = (world?.goals ?? []).map(goal => evaluateGoal(ended, goal));
  return { ...ended, campaign: { ...ended.campaign, result: { ...ended.campaign.result!, goals } } };
}

const lastDecisionRound = (decisions: CampaignDecision[], predicate: (decision: CampaignDecision) => boolean): number =>
  decisions.filter(predicate).reduce((last, decision) => Math.max(last, decision.round), -Infinity);

/** Gain in the partner's own policy utility if an agenda item passed in full. */
export function agendaGain(world: World, item: AgendaItem): number {
  const actor = world.actors[item.actor];
  const institution = world.institutions[item.change.institution];
  if (!actor || !institution) return -Infinity;
  const definition = institution.parameterDefinitions[item.change.parameter];
  const current = institution.parameters[item.change.parameter];
  const next = Math.min(definition.max, Math.max(definition.min, current + item.change.by));
  if (Math.abs(next - current) < 1e-9) return -Infinity;
  const total = Object.values(actor.preferences.salience).reduce((sum, value) => sum + value, 0);
  let gain = 0;
  for (const effect of institution.positionEffects.filter(candidate => candidate.parameter === item.change.parameter)) {
    const policy = world.variables[`policy.${effect.issue}`];
    const moved = Math.min(1, Math.max(0, policy + effect.perUnit * (next - current)));
    const ideal = actor.preferences.ideal[effect.issue];
    gain += (actor.preferences.salience[effect.issue] / total) * ((ideal - policy) ** 2 - (ideal - moved) ** 2);
  }
  return gain;
}

/**
 * The partner's rule-based initiative choice: the agenda item that improves
 * its own policy utility most and has not been on the table recently.
 */
export function choosePartnerInitiative(world: World, decisions: CampaignDecision[], round: number): AgendaItem | null {
  const partner = world.meta.partner;
  if (!partner || world.meta.coalitionEndedBy) return null;
  const candidates = PARTNER_AGENDA
    .filter(item => item.actor === partner)
    .filter(item => round - lastDecisionRound(decisions, decision => decision.dilemmaId === `initiative:${item.id}`) >= 18)
    .map(item => ({ item, gain: agendaGain(world, item) }))
    .filter(candidate => candidate.gain > 0)
    .sort((a, b) => b.gain - a.gain);
  return candidates[0]?.item ?? null;
}

/** Which issue situations are under the most pressure right now. */
export function issuePressure(world: World, issue: string): number {
  return (world.variables[`salience.${issue}`] ?? 0) * (world.variables[`problem.${issue}`] ?? 0);
}

/**
 * The next political situation, arising from the calendar, a crisis in the
 * coalition or party, the partner's own agenda, or pressure on an issue.
 */
export function nextDilemma(state: GameState): PendingDilemma | null {
  const world = state.world;
  if (!state.coalition || !world || state.campaign.result || state.round.number < 4) return null;
  const round = state.round.number;
  const decisions = state.campaign.decisions;
  const make = (dilemmaId: string): PendingDilemma => ({ instanceId: `${dilemmaId}:${round}`, dilemmaId, round });

  const calendar = CAMPAIGN_DILEMMAS.find(dilemma => dilemma.trigger.kind === 'calendar' && dilemma.trigger.round === round);
  if (calendar) return make(calendar.id);

  for (const dilemma of CAMPAIGN_DILEMMAS) {
    const trigger = dilemma.trigger;
    if (trigger.kind !== 'metric_below') continue;
    const value = trigger.metric === 'stability' ? state.coalition.stability : state.memberApproval;
    const recent = round - lastDecisionRound(decisions, decision => decision.dilemmaId === dilemma.id) < trigger.cooldown;
    if (value <= trigger.threshold && !recent) return make(dilemma.id);
  }

  if (round - lastDecisionRound(decisions, () => true) < SITUATION_GAP) return null;

  const lastInitiative = lastDecisionRound(decisions, decision => decision.dilemmaId.startsWith('initiative:'));
  if (round >= INITIATIVE_START && round - lastInitiative >= INITIATIVE_INTERVAL) {
    const item = choosePartnerInitiative(world, decisions, round);
    if (item) return make(`initiative:${item.id}`);
  }

  const pressured = CAMPAIGN_DILEMMAS
    .filter(dilemma => dilemma.trigger.kind === 'issue')
    .map(dilemma => ({ dilemma, issue: (dilemma.trigger as { issue: string }).issue }))
    .filter(({ dilemma }) => round - lastDecisionRound(decisions, decision => decision.dilemmaId === dilemma.id) >= ISSUE_COOLDOWN)
    .map(entry => ({ ...entry, pressure: issuePressure(world, entry.issue) }))
    .filter(entry => entry.pressure >= ISSUE_PRESSURE_THRESHOLD)
    .sort((a, b) => b.pressure - a.pressure);
  return pressured[0] ? make(pressured[0].dilemma.id) : null;
}

export function campaignPhase(state: GameState): 'coalition' | 'governance' | 'campaign' | 'election' {
  if (state.campaign.result?.reason === 'election') return 'election';
  if (!state.coalition) return 'coalition';
  return state.round.number >= CAMPAIGN_START_ROUND ? 'campaign' : 'governance';
}
