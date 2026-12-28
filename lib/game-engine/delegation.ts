/**
 * Delegation: the advisers play the routine, the player keeps the judgement
 * (vision pillar 8: "stay high-level (delegate to advisers, play cards, read
 * the briefing)"; 9.1, pacing: "Delegation and useful summaries should reduce
 * repetitive administration while preserving strategic control"; 11.5,
 * criterion 3: a player directing at a high level can pursue their goals).
 *
 * Each month the advisers make the move they recommend — by the player's own
 * goals, today's procedures and the model's forecast (`recommendations`) — and
 * use a free assignment for a talk they suggest. They stop where the player's
 * judgement is needed: a political decision, a challenge for the chair, a bill
 * of the player's failed, a goal reached, a crisis, the coalition or
 * the members in danger, the election in sight. Everything they do is an
 * ordinary move of the player, logged and replayed; nothing is decided that
 * the player could not have decided by hand.
 */

import { numbers } from '../text/model-numbers';
import type { GameState } from '../types/game-state';
import type { AssignmentTask } from '../types/world';
import { GameLoop } from './GameLoop';
import { recommendations, monthReport, type ReportLine } from './briefing';
import { billBlockReason, monthLabel } from './bills';
import { evaluateGoal } from './goals';
import { monthsToElection } from './world/situation';
import { assignmentBlockReason } from './world/people';
import { assignmentTitle, suggestedTalk } from './team';
import { pressedCoalition, sorestIssue } from './opposition';

const loop = new GameLoop();

export type StopReason = 'decision' | 'contest' | 'bill' | 'goal' | 'crisis' | 'coalition' | 'members' | 'election' | 'limit' | 'player' | 'end';

export interface DelegationStop {
  reason: StopReason;
  /** Why the advisers hand back, in one sentence. */
  text: string;
}

/** What the advisers did in a month and what came of it, for the digest. */
export interface DelegatedMonth {
  round: number;
  /** "April 2025" — the month played. */
  label: string;
  moves: string[];
  /** What the month report says happened: laws first, then events. */
  lines: ReportLine[];
}

/** Below this stability the coalition needs the player (or after a fall of this much in a month). */
export const COALITION_DANGER = 35;
const COALITION_FALL = 10;
/** Members within this distance of the statute's threshold need the player. */
const MEMBERS_MARGIN = 10;
/** The election in sight: this many months before it. */
const ELECTION_SIGHT = 6;

/** What the player lets the advisers do: the month's card and talks always, own bills only if allowed (they bind the Gestaltungskraft). */
export interface DelegationPolicy {
  bills: boolean;
}

export const DEFAULT_POLICY: DelegationPolicy = { bills: true };

/**
 * The advisers' moves for this month, applied. Each of the player's three
 * budgets is used on its own: the month's card (the best recommended card that
 * more speaks for than against), the Gestaltungskraft (a draft to a goal, if
 * the player allows own bills) and the team (a talk for a bill a decider would
 * reject today, one per month). Returns the state and what was done; nothing,
 * if nothing is worth doing.
 */
export function adviserMoves(state: GameState, policy: DelegationPolicy = DEFAULT_POLICY): { state: GameState; moves: string[] } {
  if (!state.world || state.campaign.result || state.campaign.pendingDilemma) return { state, moves: [] };
  let current = state;
  const moves: string[] = [];
  // Forecasts are computed only for cards, and only while the card is open: the second look is cheap.
  let advice = recommendations(current, 8);
  const card = current.actionPlayed ? undefined : advice.find(entry => entry.promising && entry.kind === 'card' && entry.card?.execution.kind === 'immediate');
  if (card?.card) {
    const next = loop.resolveAction(current, card.card);
    if (next !== current) {
      current = next;
      moves.push(`Karte: ${card.title}`);
      advice = recommendations(current, 8);
    }
  }
  if (policy.bills && !current.campaign.pendingDilemma) {
    // Only a draft with a majority today: the Gestaltungskraft it binds is the player's.
    const draft = advice.find(entry => entry.promising && entry.kind === 'draft' && entry.draft && !entry.risk && !billBlockReason(current, entry.draft));
    const next = draft?.draft ? loop.introduceBill(current, draft.draft) : current;
    if (next !== current) { current = next; moves.push(draft!.title); }
  }
  const talk = current.world && !current.campaign.pendingDilemma ? suggestedTalk(current.world) : null;
  if (talk) {
    const task: AssignmentTask = { kind: 'talk', proposal: talk.proposal.id, actor: talk.actor };
    const next = assignmentBlockReason(current.world!, talk.person.id, task) ? current : loop.assignTask(current, talk.person.id, task);
    if (next !== current) {
      moves.push(`${assignmentTitle(current.world!, talk.person.id, task)} zu „${talk.proposal.title}“`);
      current = next;
    }
  }
  // In opposition the group chair files a parliamentary question where the government lies furthest from the party.
  const sore = current.world && !current.campaign.pendingDilemma && pressedCoalition(current.world) ? sorestIssue(current.world) : null;
  const chair = sore ? Object.values(current.world!.people?.offices ?? {}).find(office => office.kind === 'group_leader' && office.holder)?.holder : null;
  if (sore && chair) {
    const task: AssignmentTask = { kind: 'inquiry', issue: sore };
    const next = assignmentBlockReason(current.world!, chair, task) ? current : loop.assignTask(current, chair, task);
    if (next !== current) {
      moves.push(assignmentTitle(current.world!, chair, task));
      current = next;
    }
  }
  return { state: current, moves };
}

/** Before a month is played: what only the player may decide. */
export function stopBefore(state: GameState): DelegationStop | null {
  const world = state.world;
  if (!world || state.campaign.result) return { reason: 'end', text: 'Die Kampagne ist zu Ende.' };
  if (world.meta.formationPending) return { reason: 'election', text: 'Gewählt ist: Jetzt wird eine Regierung gebildet, und darüber entscheidest du.' };
  if (state.campaign.pendingDilemma) return { reason: 'decision', text: 'Eine politische Entscheidung wartet; die trifft niemand für dich.' };
  const contest = world.people?.contest;
  if (contest && contest.backing === undefined) {
    const challenger = world.people!.persons[contest.challenger]?.name ?? contest.challenger;
    return { reason: 'contest', text: `${challenger} kandidiert gegen den Parteivorsitz. Wie sich die Parteiführung stellt, entscheidest du.` };
  }
  return null;
}

/**
 * After a month: what changed enough that the player should look. `start` is
 * the game when the player handed over: a goal hands back when it is reached
 * and was not met then (a milestone); one that slips back is told in the digest.
 */
export function stopAfter(before: GameState, after: GameState, start: GameState = before): DelegationStop | null {
  const was = before.world;
  const world = after.world;
  if (!was || !world) return null;
  if (after.campaign.result) return { reason: 'end', text: 'Die Kampagne ist entschieden.' };
  const player = world.meta.player;
  // A bill that passes needs no judgement (the digest reports it); one that fails does: try again, bargain, or let it go.
  // In opposition a motion that fails against the government's majority is the rule, not news: the digest reports it.
  const governing = (world.meta.governingParties as string[]).includes(player);
  for (const proposal of world.proposals ?? []) {
    if (!governing || proposal.author !== player || proposal.status !== 'failed') continue;
    if (was.proposals?.find(entry => entry.id === proposal.id)?.status === 'pending') {
      return { reason: 'bill', text: `„${proposal.title}“ ist gescheitert. Wie es weitergeht, entscheidest du.` };
    }
  }
  for (const goal of world.goals ?? []) {
    if (evaluateGoal(after, goal).met && !evaluateGoal(before, goal).met && !evaluateGoal(start, goal).met) {
      return { reason: 'goal', text: `Ein Ziel ist erreicht: ${goal.summary}.` };
    }
  }
  const shock = world.log.slice(was.log.length).find(entry => entry.kind === 'shock');
  if (shock && shock.kind === 'shock') return { reason: 'crisis', text: `${shock.title}. Darauf antwortet die Regierung – mit dir.` };
  // In opposition the government's coalition is the one that wobbles — and its fall is the opposition's moment (December 2026).
  if (!governing) {
    const fell = world.log.slice(was.log.length).find(entry => entry.kind === 'decision' && entry.id.startsWith('decision:exit:'));
    if (fell && fell.kind === 'decision') return { reason: 'coalition', text: `${fell.title}. Es wird neu gewählt – der Wahlkampf gehört dir.` };
  }
  const stabilityBefore = was.variables['coalition.stability'];
  const stability = world.variables['coalition.stability'];
  const watched = governing || pressedCoalition(world) !== null;
  if (watched && stability !== undefined && stabilityBefore !== undefined && (stability < COALITION_DANGER && stabilityBefore >= COALITION_DANGER || stabilityBefore - stability >= COALITION_FALL)) {
    return { reason: 'coalition', text: governing ? `Die Koalition wackelt ${numbers(`Stabilität ${Math.round(stability)} von 100`)}.` : `Die Regierung wackelt ${numbers(`Zusammenhalt ${Math.round(stability)} von 100`)}. Deine Chance – wie nutzt du sie?` };
  }
  const threshold = world.actors[player]?.traits.leadershipThreshold ?? 20;
  const members = world.variables[`members.${player}`];
  const membersBefore = was.variables[`members.${player}`];
  if (members !== undefined && membersBefore !== undefined && members <= threshold + MEMBERS_MARGIN && membersBefore > threshold + MEMBERS_MARGIN) {
    return { reason: 'members', text: `Die Mitglieder verlieren die Geduld ${numbers(`Zustimmung ${Math.round(members)} von 100`)}.` };
  }
  const months = monthsToElection(world);
  const monthsBefore = monthsToElection(was);
  if (months !== null && monthsBefore !== null && months <= ELECTION_SIGHT && monthsBefore > ELECTION_SIGHT) {
    return { reason: 'election', text: `Noch ${months} Monate bis zur Wahl. Der Wahlkampf gehört dir.` };
  }
  return null;
}

/** The month just played, as the digest tells it: what the advisers did, goals reached or slipped, and what the month report says happened. */
export function monthPlayed(before: GameState, after: GameState, moves: string[]): DelegatedMonth {
  const report = monthReport(after);
  const world = after.world!;
  const goals: ReportLine[] = (world.goals ?? []).flatMap(goal => {
    const then = evaluateGoal(before, goal).met;
    const now = evaluateGoal(after, goal).met;
    return then === now ? [] : [{ tone: now ? 'positive' as const : 'negative' as const, text: now ? `Ziel erreicht: ${goal.summary}` : `Ziel wieder offen: ${goal.summary}` }];
  });
  return {
    round: world.meta.round - 1,
    label: report?.month ?? monthLabel(world, world.meta.round - 1),
    moves,
    // Of the world's events, those that changed the month come first, as in the month report (screen audit 2).
    lines: [...goals, ...(report ? [...report.laws, ...report.events.filter(line => line.pivotal), ...report.events.filter(line => !line.pivotal)].map(({ tone, text }) => ({ tone, text })) : [])].slice(0, 5),
  };
}

export interface DelegationDigest {
  months: DelegatedMonth[];
  stop: DelegationStop;
  /** The headline numbers from before to after. */
  numbers: { label: string; before: number; after: number; unit: string }[];
}

/** The digest of a delegated stretch: the months, the reason the advisers stopped, the numbers that moved. */
export function digest(before: GameState, after: GameState, months: DelegatedMonth[], stop: DelegationStop): DelegationDigest {
  const was = before.world!;
  const world = after.world!;
  const player = world.meta.player;
  const numbers = [
    { id: `poll.${player}`, label: `${world.actors[player]?.displayName ?? player} in Umfragen`, unit: ' %' },
    { id: 'gov.approval', label: 'Zustimmung zur Regierung', unit: '' },
    { id: `members.${player}`, label: 'Parteibasis', unit: '' },
    // In opposition the coalition is the others': the digest shows how firmly it holds (December 2026).
    ...((world.meta.governingParties as string[]).includes(player) ? [{ id: 'coalition.stability', label: 'Koalition', unit: '' }]
      : pressedCoalition(world) ? [{ id: 'coalition.stability', label: 'Regierung hält', unit: '' }] : []),
  ].filter(entry => was.variables[entry.id] !== undefined && world.variables[entry.id] !== undefined)
    .map(entry => ({ label: entry.label, unit: entry.unit, before: Math.round(was.variables[entry.id] * 10) / 10, after: Math.round(world.variables[entry.id] * 10) / 10 }));
  return { months, stop, numbers };
}

/**
 * Delegates up to `limit` months without a model (the rules decide for the
 * other actors): for tests, simulations and a game without a key. The screen
 * takes the same steps month by month, with the Game Master in between
 * (`lib/delegation-run.ts`).
 */
export function delegate(state: GameState, limit: number, policy: DelegationPolicy = DEFAULT_POLICY): { state: GameState; digest: DelegationDigest } {
  let current = state;
  const months: DelegatedMonth[] = [];
  let stop: DelegationStop | null = null;
  for (let month = 0; month < limit && !stop; month++) {
    stop = stopBefore(current);
    if (stop) break;
    const { state: moved, moves } = adviserMoves(current, policy);
    const after = loop.advanceRound(moved);
    if (after === moved) { stop = { reason: 'end', text: 'Die Kampagne ist zu Ende.' }; current = moved; break; }
    months.push(monthPlayed(moved, after, moves));
    stop = handBack(moved, after, state);
    current = after;
  }
  return { state: current, digest: digest(state, current, months, stop ?? limitReached(months.length)) };
}

/** After a month: why the advisers hand back now — something changed, or the new month waits for the player. */
export const handBack = (before: GameState, after: GameState, start: GameState = before): DelegationStop | null => stopAfter(before, after, start) ?? stopBefore(after);

export const limitReached = (months: number): DelegationStop => ({
  reason: 'limit',
  text: months === 1 ? 'Ein Monat ist gespielt, wie verabredet. Die Berater geben zurück.' : `${months} Monate sind gespielt, wie verabredet. Die Berater geben zurück.`,
});
