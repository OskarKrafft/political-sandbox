/**
 * Self-play: the game plays itself so that the lead agent, not the owner,
 * tests it (AGENTS.md, Decision rights, December 3, 2026). A bot leads a
 * party through one or more terms with the advisers (`delegate`) and answers
 * every stop the advisers hand back with a strategy: a political decision, a
 * challenge for the chair, the formation after an election. It records what a
 * player would live through — how often they decide, how long a month takes
 * to compute, months in which nothing happens for them, broken invariants,
 * crashes — so that a change's effect on play shows up as numbers.
 *
 * This is no stand-in for observed play (vision 11.5): it measures pacing,
 * stability and performance, not comprehension or enjoyment.
 */

import type { Party } from '@/lib/types/enums';
import type { GameState } from '@/lib/types/game-state';
import { createInitialState } from '@/lib/game-engine/GameState';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { openingState } from '@/lib/game-engine/government';
import { quickGovernment } from '@/lib/game-engine/quick-start';
import { formationPlan, governmentFromTalks, talksFor } from '@/lib/game-engine/formation';
import { negotiationContext, runDelegation, toAgreement } from '@/lib/game-engine/negotiation';
import { defaultMandateFor } from '@/lib/game-data/scenario-2025/negotiation';
import { adviserMoves, handBack, stopBefore, type StopReason } from '@/lib/game-engine/delegation';
import { monthReport } from '@/lib/game-engine/briefing';
import { dilemmaFor } from '@/lib/game-data/campaign-events';
import { checkInvariants } from '@/lib/game-engine/world/engine';
import { forecastAlternatives, type ForecastItem } from '@/lib/game-engine/world/forecast';

/** What a forecast is worth to a governing player: their poll, the government's approval, the coalition (scaled to a poll point). */
function forecastValue(items: ForecastItem[], player: string): number {
  const delta = (metric: string) => items.find(item => item.metric === metric)?.delta ?? 0;
  return delta(`poll.${player}`) + 0.3 * delta('gov.approval') + 0.1 * delta('coalition.stability') + 0.3 * (delta('opposition.disapproval') + 0.3 * delta('opposition.pressure'));
}

/** The index of the option the strategy picks. */
function pickChoice(state: GameState, strategy: Strategy, acts: unknown[][], rand: () => number): number {
  const n = acts.length;
  if (strategy === 'last') return n - 1;
  if (strategy === 'varied') return Math.floor(rand() * n);
  if ((strategy === 'best' || strategy === 'worst') && n > 1) {
    const world = state.world!;
    const values = forecastAlternatives(world, world.meta.player as Party, acts as never).map(items => forecastValue(items, world.meta.player));
    const order = values.map((value, index) => ({ value, index })).sort((a, b) => strategy === 'best' ? b.value - a.value : a.value - b.value);
    return order[0].index;
  }
  return 0;
}

/**
 * How the bot answers the game. `first`, `last` and `varied` pick a political
 * decision's option by its place (no hidden right answer). `best` and `worst`
 * pick by the advisers' forecast for the player (poll, approval, stability) —
 * the closest a bot comes to governing well or badly with the same advisers.
 * `passive` governs not at all: no card, no bill, no talk, and the decisions
 * by place (`first`), the floor a reward must beat.
 */
export type Strategy = 'first' | 'last' | 'varied' | 'best' | 'worst' | 'passive';

export interface SelfPlayConfig {
  party: Party;
  seed: number;
  /** Months to play at most. */
  months: number;
  strategy: Strategy;
  /** Called after every month played (diagnostics: drivers, records). */
  onMonth?: (state: GameState) => void;
  /** Play on from this state (a game saved on an earlier build) instead of opening a new one. */
  from?: GameState;
}

export interface Stop { round: number; reason: StopReason | 'dilemma'; text: string; choice?: string }

export interface SelfPlayResult {
  config: SelfPlayConfig;
  monthsPlayed: number;
  /** Wall-clock milliseconds per month (advisers + world step). */
  monthMs: number[];
  /** Times the game handed back to the player (decisions, crises, elections …). */
  stops: Stop[];
  /** Months with no decision, no law, no event in the report: nothing for the player to feel. */
  emptyMonths: number;
  /** Political decisions by dilemma id: which situations recur. */
  dilemmas: Record<string, number>;
  elections: { round: number; shares: Record<string, number> }[];
  /** The player's party in the polls, month by month. */
  poll: number[];
  governing: boolean[];
  ended: string | null;
  errors: string[];
  /**
   * A hash of every month's world (variables, meta, log length): two builds
   * that play the same game produce the same fingerprint, so a performance
   * change can prove it left the simulation untouched.
   */
  fingerprint: string;
  /** The game as the run left it (for lenses over a whole game, such as the era's balance and the milestones). */
  final?: GameState;
}

/** FNV-1a over a string, folded into the running hash. */
function fold(hash: number, text: string): number {
  let h = hash >>> 0;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h;
}

const loop = new GameLoop();

/** The opening game for a party: the SPD's quick government, any other party at election day. */
export function openGame(party: Party, seed: number): GameState {
  if (party === 'SPD') return quickGovernment(seed);
  return openingState(createInitialState(), party, seed);
}

/** A small deterministic RNG for the bot's own choices (never the game's). */
function botRng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10_000) / 10_000; };
}

/** After an election, or at the start for a party other than the SPD: lead, join, or go into opposition. */
export function formGovernment(state: GameState): GameState {
  const world = state.world!;
  const plan = formationPlan(world);
  if (!plan.player.leads && !plan.player.invited) return loop.formOpposition(state);
  const option = plan.player.choices[0];
  const talks = talksFor(world, option);
  const party = world.meta.player as Party;
  const context = negotiationContext(defaultMandateFor(party, Object.values(world.people!.persons)), talks.scenario);
  const session = runDelegation(context);
  if (session.status !== 'agreed') return loop.formOpposition(state);
  const agreement = toAgreement(context, session, { wings: state.factionApproval }, state.round);
  const government = governmentFromTalks(world, option, talks, agreement.ministryAllocation);
  const leads = option.leader === party;
  const coalition = {
    isActive: true, partners: option.parties, leadingParty: option.leader,
    playerRole: leads ? 'chancellor' as const : 'vice-chancellor' as const,
    ministryAllocation: government.ministryAllocation, stability: agreement.stabilityAtSigning,
  };
  return loop.formGovernmentAfterElection(state, coalition, { ...agreement, ministryAllocation: government.ministryAllocation }, []);
}

/** Resolves what the advisers handed back, the way the strategy would. */
function resolveStop(state: GameState, strategy: Strategy, rand: () => number, stops: Stop[], dilemmas: Record<string, number>): GameState {
  const world = state.world!;
  if (world.meta.formationPending) {
    stops.push({ round: state.round.number, reason: 'election', text: 'Regierungsbildung' });
    return formGovernment(state);
  }
  const pending = state.campaign.pendingDilemma;
  if (pending) {
    const dilemma = dilemmaFor(pending, world);
    if (!dilemma || dilemma.choices.length === 0) throw new Error(`pending dilemma without choices: ${pending.dilemmaId}`);
    const index = pickChoice(state, strategy, dilemma.choices.map(choice => choice.acts ?? []), rand);
    const choice = dilemma.choices[index];
    dilemmas[dilemma.id] = (dilemmas[dilemma.id] ?? 0) + 1;
    stops.push({ round: state.round.number, reason: 'dilemma', text: dilemma.title, choice: choice.title });
    const next = loop.resolveDilemma(state, pending.instanceId, choice.id);
    if (next === state) throw new Error(`dilemma could not be resolved: ${dilemma.id}/${choice.id}`);
    return next;
  }
  const contest = world.people?.contest;
  if (contest && contest.backing === undefined) {
    stops.push({ round: state.round.number, reason: 'contest', text: 'Kampf um den Vorsitz' });
    const holder = Object.values(world.people!.offices).find(office => office.kind === 'party_chair')?.holder ?? null;
    const next = loop.backContest(state, strategy === 'last' || strategy === 'worst' ? contest.challenger : holder);
    return next === state ? loop.backContest(state, null) : next;
  }
  return state;
}

export function selfPlay(config: SelfPlayConfig): SelfPlayResult {
  const rand = botRng(config.seed * 7919 + config.party.length);
  const result: SelfPlayResult = {
    config, monthsPlayed: 0, monthMs: [], stops: [], emptyMonths: 0, dilemmas: {}, elections: [], poll: [], governing: [], ended: null, errors: [], fingerprint: '',
  };
  let hash = 0x811c9dc5;
  let state: GameState;
  try {
    state = config.from ?? openGame(config.party, config.seed);
  } catch (error) {
    result.errors.push(`opening: ${(error as Error).message}`);
    return result;
  }
  let guard = 0;
  while (result.monthsPlayed < config.months && !state.campaign.result) {
    if (++guard > config.months * 6) { result.errors.push(`stuck at round ${state.round.number}: no month advanced`); break; }
    try {
      if (stopBefore(state) && !state.campaign.result) {
        const resolved = resolveStop(state, config.strategy, rand, result.stops, result.dilemmas);
        if (resolved === state) { result.errors.push(`stop not resolvable at round ${state.round.number}: ${stopBefore(state)?.text}`); break; }
        state = resolved;
        continue;
      }
      const started = performance.now();
      const moved = config.strategy === 'passive' ? state : adviserMoves(state).state;
      const after = loop.advanceRound(moved);
      result.monthMs.push(performance.now() - started);
      if (after === moved) { result.errors.push(`month did not advance at round ${state.round.number}`); break; }
      const stop = handBack(moved, after, moved);
      if (stop && stop.reason !== 'decision' && stop.reason !== 'contest' && stop.reason !== 'end') {
        result.stops.push({ round: after.round.number, reason: stop.reason, text: stop.text });
      }
      const report = monthReport(after);
      if (report && report.decisions.length + report.laws.length + report.events.length + report.persons.length === 0 && !after.campaign.pendingDilemma) result.emptyMonths++;
      const world = after.world!;
      checkInvariants(world);
      const last = world.meta.elections?.at(-1);
      if (last && last.round === world.meta.round && !result.elections.some(entry => entry.round === last.round)) {
        result.elections.push({ round: last.round, shares: last.shares as Record<string, number> });
      }
      result.poll.push(Math.round((world.variables[`poll.${world.meta.player}`] ?? 0) * 10) / 10);
      result.governing.push((world.meta.governingParties as string[]).includes(world.meta.player));
      hash = fold(hash, JSON.stringify([world.meta, world.variables, world.log.length, (world.proposals ?? []).map(p => [p.id, p.status, p.stage]), after.campaign.pendingDilemma ?? null]));
      result.monthsPlayed++;
      config.onMonth?.(after);
      state = after;
    } catch (error) {
      result.errors.push(`round ${state.round.number}: ${(error as Error).message}`);
      break;
    }
  }
  result.ended = state.campaign.result?.reason ?? null;
  result.final = state;
  result.fingerprint = hash.toString(16).padStart(8, '0');
  return result;
}

const percentile = (values: number[], p: number) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
};

/** One line of numbers per run, for the report and for comparing builds. */
export function summarize(run: SelfPlayResult) {
  const years = Math.max(1, run.monthsPlayed) / 12;
  const decisions = run.stops.filter(stop => stop.reason === 'dilemma').length;
  return {
    party: run.config.party,
    seed: run.config.seed,
    strategy: run.config.strategy,
    months: run.monthsPlayed,
    msP50: Math.round(percentile(run.monthMs, 0.5)),
    msP95: Math.round(percentile(run.monthMs, 0.95)),
    msMax: Math.round(Math.max(0, ...run.monthMs)),
    decisionsPerYear: Math.round(decisions / years * 10) / 10,
    stopsPerYear: Math.round(run.stops.length / years * 10) / 10,
    emptyMonthShare: Math.round(run.emptyMonths / Math.max(1, run.monthsPlayed) * 100),
    elections: run.elections.length,
    governedShare: Math.round(run.governing.filter(Boolean).length / Math.max(1, run.governing.length) * 100),
    pollStart: run.poll[0] ?? null,
    pollEnd: run.poll.at(-1) ?? null,
    ended: run.ended,
    errors: run.errors.length,
  };
}
