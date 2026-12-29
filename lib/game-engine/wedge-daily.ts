/**
 * The opposition's daily challenge ("Antrag des Tages", December 14, 2026): one
 * opposition world a day, the same for everyone, played with the wedge
 * builder. The player leads the Greens or the Left against Schwarz-Rot and
 * tables one motion: which rule, how far, whom to send to the SPD's group.
 * Then the world plays the vote — the same Bundestag, the same coalition
 * mechanic as in the full game — and the result is scored from the real
 * record.
 *
 * Fair by construction (vision pillar 9): the world is the 2025 opening in
 * opposition, run a seeded number of months by the rules alone (no model),
 * so two players with the same motion get the same vote. The engine never
 * reads a clock: the UI passes the day's number in.
 */
import type { GameState } from '../types/game-state';
import type { Party } from '../types/enums';
import type { StageRecord } from '../types/world';
import { createInitialState } from './GameState';
import { GameLoop } from './GameLoop';
import { openingState } from './government';
import { settleSituations } from './idea';
import { dailyNumber } from './daily';
import { recordGate, type Gate } from './majority';
import { scoreWedge, wedgeOutcomeOf, OUTCOME_WORDS, type WedgeBoard, type WedgeOutcome, type WedgeScore, type WedgeTalk } from './wedge';

const loop = new GameLoop();

/** Antrag des Tages no. 1 was played on December 14, 2026 (the day after the first Mehrheit des Tages). */
const FIRST = dailyNumber(2026, 12, 14);

/** The challenge's number for a calendar date (the player's local date). */
export const wedgeNumber = (year: number, month: number, day: number): number => Math.max(1, dailyNumber(year, month, day) - FIRST + 1);

/** The parties the player can lead against the coalition (the AfD sits behind every party's firewall: no wedge there). */
export const WEDGE_PARTIES: readonly Party[] = ['GRUNE', 'LINKE'];
/** How many months the world has run when the day's motion is tabled: a cycle of seven, so that the worlds differ day by day. */
const MONTHS = [0, 3, 1, 5, 2, 6, 4];

export interface WedgeChallenge {
  number: number;
  seed: number;
  party: Party;
  /** Months of the term already played (by the rules) before the day's motion. */
  months: number;
}

/** The challenge of a day: the party alternates, the months run in a cycle of seven (fourteen different worlds), a seed of its own. */
export function wedgeChallenge(number: number): WedgeChallenge {
  const index = Math.max(0, number - 1);
  return { number, seed: 11_000 + number * 7919, party: WEDGE_PARTIES[index % WEDGE_PARTIES.length], months: MONTHS[index % MONTHS.length] };
}

/** "Grüne in der Opposition" for the card and the share text. */
export const WEDGE_ICONS: Partial<Record<Party, string>> = { GRUNE: '🌻', LINKE: '✊' };
export const WEDGE_NAMES: Partial<Record<Party, string>> = { GRUNE: 'Grüne', LINKE: 'Linke' };

/**
 * The day's world: the 2025 opening with the player's party in opposition,
 * run month by month by the rules (each situation settled as the autopilot
 * would) until the challenge's month.
 */
export function wedgeWorld(challenge: WedgeChallenge): GameState {
  let state = loop.formOpposition(openingState(createInitialState(), challenge.party, challenge.seed));
  for (let month = 0; month < challenge.months; month++) {
    if (state.campaign.result || state.world?.meta.formationPending) break;
    state = loop.advanceRound(settleSituations(state));
  }
  return settleSituations(state);
}

/** The vote on the day's motion as the world played it. */
export interface WedgePlay {
  state: GameState;
  proposal: string | null;
  /** The Bundestag's record of the vote (null when the motion never came to the vote). */
  record: StageRecord | null;
  gate: Gate | null;
  outcome: WedgeOutcome;
  passes: boolean;
  score: WedgeScore;
  /** The vote as the world told it (the wedge scene in the log). */
  scene: { title: string; description: string } | null;
  /** Months from the motion to the vote. */
  months: number;
}

/** At most this many months until the Bundestag votes (an opposition motion is decided in the month after it is tabled). */
const MAX_MONTHS = 4;

/**
 * Tables the board's motion in the world, holds its talks, and runs the
 * world until the Bundestag has voted. The score is taken from the real
 * record: the vote the world decided, not the board's forecast.
 */
export function playWedge(state: GameState, board: WedgeBoard, talks: WedgeTalk[]): WedgePlay {
  const draft = { title: board.title, changes: board.changes.flatMap(change => (change.kind === 'set_parameter' ? [{ institution: change.institution, parameter: change.parameter, value: change.value }] : [])) };
  const before = state.world?.proposals?.length ?? 0;
  let next = loop.introduceBill(state, draft);
  const bill = (next.world?.proposals?.length ?? 0) > before ? next.world!.proposals!.at(-1)! : null;
  const held: WedgeTalk[] = [];
  for (const talk of bill ? talks.filter(entry => board.talks.includes(entry.person)) : []) {
    const count = next.world?.people?.assignments.length ?? 0;
    const after = loop.assignTask(next, talk.person, { kind: 'talk', proposal: bill!.id, actor: board.junior });
    if ((after.world?.people?.assignments.length ?? 0) > count) { next = after; held.push(talk); }
  }
  const start = next.round.number;
  let record: StageRecord | null = null;
  for (let month = 0; bill && month < MAX_MONTHS && !record; month++) {
    if (next.campaign.result || next.world?.meta.formationPending) break;
    next = loop.advanceRound(settleSituations(next));
    const current = next.world?.proposals?.find(proposal => proposal.id === bill.id);
    record = current?.record.find(entry => entry.kind === 'bundestag') ?? null;
    if (current && current.status !== 'pending' && !record) break;
  }
  const world = next.world!;
  const outcome: WedgeOutcome = record ? wedgeOutcomeOf(world, record, board.changes) : 'holds';
  const passes = !!record?.passed;
  const entry = bill ? world.log.find(log => log.id.startsWith(`wedge-vote:${bill.id}:`)) : undefined;
  const scene = entry?.kind === 'decision' ? { title: entry.title, description: entry.description } : null;
  return {
    state: next, proposal: bill?.id ?? null, record,
    gate: record ? recordGate(world, record, 'Bundestag', 'im Bundestag') : null,
    outcome, passes, score: scoreWedge(outcome, passes, board.wingsAgainst, held), scene,
    months: Math.max(1, next.round.number - start),
  };
}

/** The result kept for the streak and the start page (the first play of a day counts). */
export interface WedgeResult {
  number: number;
  party: string;
  outcome: WedgeOutcome;
  passes: boolean;
  score: number;
  talks: number;
  wings: number;
}

const MARK: Record<WedgeOutcome, string> = { split: '🟩', bound: '🟨', holds: '🟥' };

/** The result as a short text to send: the shape of the fight, not the motion (that would spoil the day). */
export function wedgeShareText(challenge: WedgeChallenge, result: WedgeResult, streak: number): string {
  const extras = [
    `${result.talks} ${result.talks === 1 ? 'Gespräch' : 'Gespräche'}`,
    ...(result.wings ? [`${result.wings} Flügel dagegen`] : []),
    `${result.score} Punkte`,
  ];
  const lines = [
    `Mehrheiten · Antrag des Tages #${challenge.number}`,
    `${WEDGE_ICONS[challenge.party] ?? '🗳️'} ${WEDGE_NAMES[challenge.party] ?? challenge.party} in der Opposition`,
    `${MARK[result.outcome]} ${OUTCOME_WORDS[result.outcome]}${result.passes ? ' · Antrag angenommen' : ''}`,
    extras.join(' · '),
  ];
  if (streak > 1) lines.push(`🔥 ${streak} Tage in Folge`);
  return lines.join('\n');
}
