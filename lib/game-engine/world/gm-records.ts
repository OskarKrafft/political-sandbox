/**
 * The Game Master's records in a world (data model 3 and 5): readings of the
 * player's intents, judgements of red lines and the persons' own choices
 * (G29). All are logged inputs, so a replay applies them from the log and
 * never asks a model again (pillar 9).
 */

import type { GmProvenance, GmReading, IssueId, LogEntry, PartyChoice, PersonChoice, PersonId, RedLineJudgement, World } from '@/lib/types/world';
import { gmFactor } from './situation';

type IntentEntry = Extract<LogEntry, { kind: 'intent' }>;
type JudgementEntry = Extract<LogEntry, { kind: 'judgement' }>;
type PersonsEntry = Extract<LogEntry, { kind: 'persons' }>;

/** A judgement as the model contract delivers it, before it is bounded and dated. */
export interface JudgedLine { actor: string; line: string; factor: number; reason: string }

/** The id the next intent will get (the GM's bills carry it before the reading is logged). */
export const nextIntentId = (world: World): string => `intent:${world.meta.round}:${world.log.length}`;

/** Logs a reading of the player's intent. Changes nothing else in the world. */
export function recordIntent(world: World, text: string, reading: GmReading, provenance: GmProvenance): World {
  const entry: IntentEntry = { id: nextIntentId(world), round: world.meta.round, kind: 'intent', text, reading, ...provenance };
  return { ...world, log: [...world.log, entry] };
}

/** Every reading in this world, oldest first. */
export function intents(world: World): IntentEntry[] {
  return world.log.filter((entry): entry is IntentEntry => entry.kind === 'intent');
}

export interface GapRecord { round: number; intent: string; gap: string }

/** What the world could not represent of the player's ideas: the work list for the rule smith (M4). */
export function gmGaps(world: World): GapRecord[] {
  return intents(world).flatMap(entry => entry.reading.gaps.map(gap => ({ round: entry.round, intent: entry.text, gap })));
}

/**
 * Records the GM's judgements of red lines on a pending bill: they enter the
 * bill's decisions from now on (as a factor on the rule-based firmness, held
 * within the model's bounds). Returns the world unchanged when the bill is not
 * pending any more (a replay under other assumptions may have decided it).
 */
export function recordJudgements(world: World, proposalId: string, judged: JudgedLine[], ruleFirmness: Record<string, number>, provenance: GmProvenance): World {
  const index = (world.proposals ?? []).findIndex(proposal => proposal.id === proposalId);
  if (index < 0 || world.proposals![index].status !== 'pending' || !judged.length) return world;
  const round = world.meta.round;
  const judgements = toJudgements(world, judged, ruleFirmness, provenance.model);
  return applyJudgementEntry(world, { id: `judgement:${round}:${world.log.length}`, round, kind: 'judgement', proposal: proposalId, judgements, ...provenance });
}

/** Judgements as a bill holds them: bounded, dated, with the rule-based firmness they were made against (also for previews). */
export function toJudgements(world: World, judged: JudgedLine[], ruleFirmness: Record<string, number>, model: string): RedLineJudgement[] {
  return judged.map(entry => ({
    actor: entry.actor, line: entry.line, factor: gmFactor(world, entry.factor), reason: entry.reason, round: world.meta.round,
    ruleFirmness: ruleFirmness[judgementKey(entry.actor, entry.line)] ?? 1, model,
  }));
}

/** Applies a logged judgement (live and on replay). */
export function applyJudgementEntry(world: World, entry: JudgementEntry): World {
  const index = (world.proposals ?? []).findIndex(proposal => proposal.id === entry.proposal);
  if (index < 0 || world.proposals![index].status !== 'pending') return world;
  const proposals = [...world.proposals!];
  proposals[index] = { ...proposals[index], judgements: [...(proposals[index].judgements ?? []), ...entry.judgements] };
  return { ...world, proposals, log: [...world.log, entry] };
}

/** Applies a logged reading on replay. */
export function applyIntentEntry(world: World, entry: IntentEntry): World {
  return { ...world, log: [...world.log, entry] };
}

export const judgementKey = (actor: string, line: string): string => `${actor}\u0000${line}`;

/**
 * Logs what persons chose to do on their own this month (G29; owner: "immer
 * KI"). The `persons` mechanic applies it in the next step, held to the
 * actions the engine offers then and to the month's limits; convictions for
 * talents are held to the configured spread.
 */
export function recordPersons(
  world: World, choices: PersonChoice[], convictions: Record<PersonId, Partial<Record<IssueId, number>>> | undefined, provenance: GmProvenance,
  parties?: PartyChoice[],
): World {
  const round = world.meta.round;
  const entry: PersonsEntry = {
    id: `persons:${round}:${world.log.length}`, round, kind: 'persons', choices,
    ...(convictions && Object.keys(convictions).length ? { convictions } : {}), ...(parties ? { parties } : {}), ...provenance,
  };
  return applyPersonsEntry(world, entry);
}

/** Applies a logged choice of persons (live and on replay): the mechanic reads it from the log. */
export function applyPersonsEntry(world: World, entry: PersonsEntry): World {
  return { ...world, log: [...world.log, entry] };
}
