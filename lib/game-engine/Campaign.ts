import type { GameState, RoundInfo } from '../types/game-state';
import type { CampaignDecision, PendingDilemma } from '../types/campaign';
import type { Proposal, World } from '../types/world';
import { CAMPAIGN_DILEMMAS } from '../game-data/campaign-events';
import { BUDGET_DRAFT, BUDGET_PARTNER, type BudgetParams } from '../game-data/budget-events';
import { calendarMonth, calendarYear, monthsToNextBudgetYear, projectBudget } from './world/fiscal';
import { evaluateGoal } from './goals';
import { attackCourseDue, crisisDue, natoSummitDue } from '../game-data/crisis-events';
import { allianceMotion, bundesratLeverage, findFirewallWedge, findWedge, generalDebateDue, governmentCrisis, wedgeDue } from './opposition';

/**
 * The end of the first term: the 2025 scenario's election in March 2029 (`electionRound` in
 * `lib/game-data/scenario-2025/index.ts`); later terms end at the world's next election. The calendar's authored
 * rounds for the end of a term count from it.
 */
export const CAMPAIGN_END_ROUND = 50;
/** Saves from before several terms know no election round: they end in round 56 (September 2029), as they were made. */
export const LEGACY_ELECTION_ROUND = 56;
/** Months before an election in which the parties campaign. */
export const CAMPAIGN_MONTHS = 8;

/** A government is being formed after an election: the month waits for it. */
export const forming = (state: Pick<GameState, 'world'>): boolean => !!state.world?.meta.formationPending;
/** The round of the next general election (the first term's end in worlds that do not know it). */
export const nextElectionRound = (state: Pick<GameState, 'world'>): number => state.world?.meta.electionRound ?? LEGACY_ELECTION_ROUND;
/** Months until the next general election. */
export const monthsUntilElection = (state: Pick<GameState, 'world' | 'round'>): number => Math.max(0, nextElectionRound(state) - state.round.number);
/** Whether the player's party is in the government. */
export const playerGoverns = (world: Pick<World, 'meta'>): boolean => world.meta.governingParties.includes(world.meta.player);
/** The legislative term the game is in: 1 from the 2025 election, one more with every election held since. */
export const termNumber = (world: Pick<World, 'meta'> | null | undefined): number => 1 + (world?.meta.elections?.length ?? 0);

/** Issue pressure (public salience × problem) above which an issue situation arises. */
export const ISSUE_PRESSURE_THRESHOLD = 0.07;
/** Months before the same issue situation can return. */
export const ISSUE_COOLDOWN = 12;
/** Minimum months between two situations that are not calendar or crisis driven. */
export const SITUATION_GAP = 2;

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
 * Ends the game when the party statute removes the leadership (members below
 * its threshold), and draws the balance of the player's goals. Elections and
 * a broken coalition no longer end it (several terms): the election is a
 * milestone, a broken coalition calls an early election. The player ends the
 * game at an election (`endGame`).
 */
export function concludeCampaign(state: GameState): GameState {
  if (state.campaign.result || !state.coalition) return state;
  const world = state.world;
  const leadershipThreshold = world?.actors[world.meta.player]?.traits.leadershipThreshold ?? 20;
  // Worlds from before several terms (no world, or no elections in it) still end with their election.
  const legacyEnd = !world?.meta.electionRound && state.round.number >= LEGACY_ELECTION_ROUND;
  const reason = state.memberApproval <= leadershipThreshold ? 'party_revolt' : legacyEnd ? 'election' : null;
  if (!reason) return state;
  return withResult(state, reason);
}

/** The game ends here: the balance of the goals, the shares of the last election (or today's polls). */
export function withResult(state: GameState, reason: 'election' | 'party_revolt' | 'resignation'): GameState {
  const world = state.world;
  const last = world?.meta.elections?.at(-1);
  const voteShares = last && last.round === state.round.number ? last.shares as GameState['polls'] : normalizeVoteShares(state.polls);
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

/**
 * A partner's bill in the coalition committee that the SPD has not answered
 * yet (neither by a line nor in a situation): the player answers before the
 * committee decides.
 */
export function awaitingAnswer(world: World, decisions: CampaignDecision[]): Proposal | null {
  const partner = world.meta.partner;
  if (!partner || world.meta.coalitionEndedBy) return null;
  const player = world.meta.player;
  return (world.proposals ?? []).find(proposal => proposal.status === 'pending' && proposal.author === partner && !proposal.agreedBy.includes(player)
    && world.procedures?.[proposal.procedure]?.stages[proposal.stage]?.kind === 'coalition' && !proposal.lines?.[player]
    && !decisions.some(decision => decision.dilemmaId === `initiative:${proposal.id}`)) ?? null;
}

/**
 * In opposition: the government's bill that the Bundestag decides next and on
 * which the player has no line yet — the most consequential first (by the
 * issue's pressure). Its situation asks how the party votes and fights.
 */
export function governmentBillToVote(world: World, decisions: CampaignDecision[]): Proposal | null {
  const player = world.meta.player;
  const governing = world.meta.governingParties as string[];
  if (governing.includes(player)) return null;
  const candidates = (world.proposals ?? []).filter(proposal => proposal.status === 'pending' && governing.includes(proposal.author)
    && world.procedures?.[proposal.procedure]?.stages[proposal.stage]?.kind === 'bundestag' && !proposal.lines?.[player]
    && !decisions.some(decision => decision.dilemmaId === `opposition:${proposal.id}`));
  const pressure = (proposal: Proposal) => {
    const issue = world.institutions[proposal.changes[0]?.institution ?? '']?.issue;
    return issue && world.issues[issue] ? issuePressure(world, issue) : 0;
  };
  return candidates.sort((a, b) => pressure(b) - pressure(a) || a.id.localeCompare(b.id))[0] ?? null;
}

/** The finance ministry drafts next year's budget from June; a failed draft can be tried again after this many months. */
export const BUDGET_SEASON_START = 6;
export const BUDGET_RETRY = 3;

/**
 * The annual budget situation: from June the finance ministry drafts next
 * year's budget, and while no budget law covers the current year it tries
 * again. Who drafts depends on who holds the finance ministry.
 */
export function budgetSituation(state: GameState): PendingDilemma | null {
  const world = state.world;
  const rule = world?.institutions.budget_law;
  if (!world?.fiscal || !rule || world.meta.formationPending || !playerGoverns(world)) return null;
  const round = state.round.number;
  if (round !== world.meta.round) return null;
  const year = calendarYear(world, round);
  const month = calendarMonth(round);
  const enactedFor = rule.parameters.enactedForYear;
  if ((world.proposals ?? []).some(proposal => proposal.status === 'pending' && proposal.changes.some(change => change.institution === 'budget_law'))) return null;
  const last = lastDecisionRound(state.campaign.decisions, decision => decision.dilemmaId === BUDGET_DRAFT || decision.dilemmaId === BUDGET_PARTNER);
  const seasonStart = round - (month - BUDGET_SEASON_START);
  let target: number | null = null;
  let monthsAhead = 1;
  if (month >= BUDGET_SEASON_START && enactedFor < year + 1 && (last < seasonStart || round - last >= BUDGET_RETRY)) {
    target = year + 1;
    monthsAhead = monthsToNextBudgetYear(world);
  } else if (month < BUDGET_SEASON_START && enactedFor < year && round - last >= BUDGET_RETRY) {
    target = year;
    monthsAhead = Math.max(1, 7 - month);
  }
  if (target === null) return null;
  const projection = projectBudget(world, monthsAhead);
  if (!projection) return null;
  const partner = world.meta.partner && world.meta.ministries.Finanzen === world.meta.partner ? 1 : 0;
  const params: BudgetParams = {
    year: target, fromYear: Math.min(target, enactedFor + 1), partner,
    gap: Math.round(projection.gap * 10) / 10, room: Math.round(Math.max(0, projection.room) * 10) / 10,
  };
  const dilemmaId = partner ? BUDGET_PARTNER : BUDGET_DRAFT;
  return { instanceId: `${dilemmaId}:${target}:${round}`, dilemmaId, round, params: { ...params } };
}

/**
 * The budget of a government the SPD is not part of: from June the finance
 * ministry's party drafts next year's budget (and tries again while a year has
 * none), with the amounts from the world's projection. Null while the SPD
 * governs (then the budget is the player's situation) or when nothing is due.
 */
export function governmentBudget(world: World): { author: string; params: BudgetParams } | null {
  const rule = world.institutions.budget_law;
  if (!world.fiscal || !rule || world.meta.formationPending || world.meta.governingParties.includes(world.meta.player)) return null;
  const author = world.meta.ministries.Finanzen ?? world.meta.chancellorParty;
  if (!author || !world.meta.governingParties.includes(author)) return null;
  const round = world.meta.round;
  const year = calendarYear(world, round);
  const month = calendarMonth(round);
  const budgets = (world.proposals ?? []).filter(proposal => proposal.changes.some(change => change.institution === 'budget_law'));
  if (budgets.some(proposal => proposal.status === 'pending')) return null;
  const last = budgets.reduce((latest, proposal) => Math.max(latest, proposal.createdRound), -Infinity);
  const enactedFor = rule.parameters.enactedForYear;
  const seasonStart = round - (month - BUDGET_SEASON_START);
  let target: number | null = null;
  let monthsAhead = 1;
  if (month >= BUDGET_SEASON_START && enactedFor < year + 1 && (last < seasonStart || round - last >= BUDGET_RETRY)) {
    target = year + 1;
    monthsAhead = monthsToNextBudgetYear(world);
  } else if (month < BUDGET_SEASON_START && enactedFor < year && round - last >= BUDGET_RETRY) {
    target = year;
    monthsAhead = Math.max(1, 7 - month);
  }
  if (target === null) return null;
  const projection = projectBudget(world, monthsAhead);
  if (!projection) return null;
  return {
    author,
    params: { year: target, fromYear: Math.min(target, enactedFor + 1), partner: 0, gap: Math.round(projection.gap * 10) / 10, room: Math.round(Math.max(0, projection.room) * 10) / 10 },
  };
}

/** Which issue situations are under the most pressure right now. */
export function issuePressure(world: World, issue: string): number {
  return (world.variables[`salience.${issue}`] ?? 0) * (world.variables[`problem.${issue}`] ?? 0);
}

/** The round of a government's first situation (it settles in first). */
export const FIRST_SITUATION_ROUND = 4;
/** The round of an opposition's first situation: its second month. */
export const FIRST_OPPOSITION_ROUND = 2;

/** Situations that make sense in opposition (the rest are a government's: its coalition, its record, its response to a problem). */
const OPPOSITION_SITUATIONS = new Set(['party-crisis', 'debate']);

/**
 * The round a calendar situation falls on in the current term: those of a
 * term's last months count towards its election (authored against the first
 * one, round 50; a save from before December 22, 2026 holds it in round 56),
 * the others as authored in the first term and from the election in later ones.
 */
export function calendarRound(world: World, authored: number): number {
  if (authored >= CAMPAIGN_END_ROUND - CAMPAIGN_MONTHS - 4) return authored + (world.meta.electionRound ?? LEGACY_ELECTION_ROUND) - CAMPAIGN_END_ROUND;
  const elected = world.meta.elections?.at(-1)?.round;
  return elected === undefined ? authored : authored + elected - 1;
}

/**
 * The next political situation, arising from the calendar, a crisis in the
 * coalition or party, the partner's own agenda, or pressure on an issue. In
 * opposition only the party's own situations arise.
 */
export function nextDilemma(state: GameState): PendingDilemma | null {
  const world = state.world;
  if (!state.coalition || !world || state.campaign.result || world.meta.formationPending) return null;
  const round = state.round.number;
  const governs = playerGoverns(world);
  // A government first settles in; an opposition meets its first situation in its second month (persona run, December 2026: nobody reached month 3).
  if (round < (governs ? FIRST_SITUATION_ROUND : FIRST_OPPOSITION_ROUND)) return null;
  const decisions = state.campaign.decisions;
  const make = (dilemmaId: string): PendingDilemma => ({ instanceId: `${dilemmaId}:${round}`, dilemmaId, round });
  // A situation written for another party's position does not arise (Level 5).
  const authored = new Map(CAMPAIGN_DILEMMAS.map(dilemma => [dilemma.id, dilemma.players]));
  const fits = (id: string) => (governs || OPPOSITION_SITUATIONS.has(id)) && (authored.get(id)?.includes(world.meta.player) ?? true);

  const calendar = CAMPAIGN_DILEMMAS.find(dilemma => dilemma.trigger.kind === 'calendar' && calendarRound(world, dilemma.trigger.round) === round && fits(dilemma.id));
  if (calendar) return make(calendar.id);

  for (const dilemma of CAMPAIGN_DILEMMAS) {
    const trigger = dilemma.trigger;
    if (trigger.kind !== 'metric_below' || !fits(dilemma.id)) continue;
    const value = trigger.metric === 'stability' ? state.coalition.stability : state.memberApproval;
    const recent = round - lastDecisionRound(decisions, decision => decision.dilemmaId === dilemma.id) < trigger.cooldown;
    if (value <= trigger.threshold && !recent) return make(dilemma.id);
  }

  // A war on an ally waits for nobody (T5.3).
  const attack = attackCourseDue(world, decisions, round);
  if (attack) return attack;

  // The partner's initiative waits for the SPD's answer in the coalition committee (M3, third slice: the partner chose it itself). It comes
  // before what can wait a month: the committee decides now, and an initiative nobody answered failed and cost the partner's goodwill
  // (December 24, 2026). A foreign crisis still asks next month, the budget draft until it is answered.
  const initiative = awaitingAnswer(world, decisions);
  if (initiative) return make(`initiative:${initiative.id}`);

  // The world outside (December 14): a foreign crisis asks at once, in government and in opposition.
  const crisis = crisisDue(world, decisions, round);
  if (crisis) return crisis;

  const budget = budgetSituation(state);
  if (budget) return budget;

  // The NATO summit in early summer, after the budget draft and the partner's initiative if they fall in the same month.
  const summit = governs ? natoSummitDue(world, decisions, round) : null;
  if (summit) return summit;

  // The opposition's calendar and its crises (December 2026: opposition as a full role, vision 4.2).
  if (!governs) {
    const year = generalDebateDue(world, decisions);
    if (year !== null) return { ...make(`general-debate:${year}`), params: { year } };
    const crisis = governmentCrisis(world, decisions);
    if (crisis) return { ...make(`government-crisis:${round}`), params: { stability: Math.round(crisis.stability * 10) / 10, exit: crisis.exit } };
  }

  if (round - lastDecisionRound(decisions, () => true) < SITUATION_GAP) return null;

  if (!governs) {
    const lands = bundesratLeverage(world, decisions);
    if (lands) return make(`bundesrat:${lands.id}`);
    const bill = governmentBillToVote(world, decisions);
    if (bill) return make(`opposition:${bill.id}`);
    const motion = allianceMotion(world, decisions);
    if (motion) return make(`alliance:${motion.id}`);
    const due = wedgeDue(world, decisions);
    const wedge = due ? findWedge(world) : null;
    if (wedge) return { ...make(`wedge:${wedge.institution}:${wedge.parameter}`), params: { value: wedge.value } };
    // Behind every government party's firewall: the chancellor's party taken at its word (December 2026).
    const firewall = due ? findFirewallWedge(world) : null;
    return firewall ? { ...make(`firewall:${firewall.institution}:${firewall.parameter}`), params: { value: firewall.value } } : null;
  }
  const pressured = CAMPAIGN_DILEMMAS
    .filter(dilemma => dilemma.trigger.kind === 'issue' && fits(dilemma.id))
    .map(dilemma => ({ dilemma, issue: (dilemma.trigger as { issue: string }).issue }))
    .filter(({ dilemma }) => round - lastDecisionRound(decisions, decision => decision.dilemmaId === dilemma.id) >= ISSUE_COOLDOWN)
    .map(entry => ({ ...entry, pressure: issuePressure(world, entry.issue) }))
    .filter(entry => entry.pressure >= ISSUE_PRESSURE_THRESHOLD)
    .sort((a, b) => b.pressure - a.pressure);
  return pressured[0] ? make(pressured[0].dilemma.id) : null;
}

export function campaignPhase(state: GameState): 'coalition' | 'governance' | 'campaign' | 'election' {
  if (state.campaign.result?.reason === 'election' || forming(state)) return 'election';
  if (!state.coalition) return 'coalition';
  return monthsUntilElection(state) <= CAMPAIGN_MONTHS ? 'campaign' : 'governance';
}
