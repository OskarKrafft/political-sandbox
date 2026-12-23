/**
 * How an idea's run begins, from a reading of the player's words: the intent
 * is logged, its bill drafted from the reading, and the run starts on the
 * world's changes, or the world has no rule for it yet.
 *
 * The idea store runs these steps on the screen's thread. The engine worker
 * runs the very same steps for the start page's example while the visitor
 * reads (December 23, 2026), so that „Hol sie dir“ opens the builder at once
 * instead of computing for about three seconds on a phone. Pure: no store, no
 * model call, no clock.
 */
import type { GameState } from '../types/game-state';
import type { GmProvenance, GmReading, WorldChange } from '../types/world';
import { GameLoop } from './GameLoop';
import { draftChanges } from './bills';
import { localReading, resolveReading } from './game-master';
import { startIdea, type IdeaRun } from './idea';
import { quickGovernment } from './quick-start';
import type { DailyChallenge } from './daily';
import { nextIntentId } from './world/gm-records';
import { requestHash } from '../modules/game-master';

const loop = new GameLoop();

/** The reading of the player's words, as the idea screen shows it. */
export interface IdeaReading {
  text: string;
  summary: string;
  note?: string;
  level?: string;
  gaps: string[];
  source: 'model' | 'local';
  /** Why the keyword search answered instead of the model. */
  fallback?: string;
}

/** A reading of the words with its provenance: the Game Master's, or the keyword search's. */
export interface IdeaAnswer {
  reading: GmReading;
  provenance: GmProvenance;
  source: 'model' | 'local';
  /** Why the keyword search answered instead of the model. */
  fallback?: string;
}

export type IdeaStart =
  | { kind: 'run'; run: IdeaRun; reading: IdeaReading }
  /** The world has no rule for the words: the rule smith can draft one, and the run starts on it. */
  | { kind: 'unruled'; reading: IdeaReading; gm: GmReading; state: GameState; intent: { id: string; text: string } };

/**
 * The reading of an example, which brings its own rule: the model is not
 * asked, and nothing failed, so there is no fallback to report (persona quick
 * check, December 23, 2026: three of five waits were an example being read,
 * five to twenty-five seconds each). The keyword search records what the
 * words name; the Game Master reads the player's own words.
 */
export function exampleAnswer(state: GameState, text: string): IdeaAnswer {
  return { reading: localReading(state, text), provenance: { model: 'local', hash: requestHash('local', text) }, source: 'local' };
}

/**
 * The run of the words as read. An example's own changes stand where the
 * keyword search read the words, or where the reading drafts no bill.
 */
export function beginIdea(state: GameState, words: string, answer: IdeaAnswer, preset?: WorldChange[]): IdeaStart {
  const id = nextIntentId(state.world!);
  const recorded = loop.recordIntent(state, words, answer.reading, answer.provenance);
  const intent = { id, text: words };
  const reading: IdeaReading = { text: words, summary: answer.reading.summary, note: answer.reading.note, level: answer.reading.level, gaps: answer.reading.gaps ?? [], source: answer.source, ...(answer.fallback ? { fallback: answer.fallback } : {}) };
  const bill = resolveReading(recorded, answer.reading).find(move => move.move.kind === 'bill' && move.draft);
  const read = bill?.draft ? draftChanges(recorded.world!, bill.draft) : [];
  const changes: WorldChange[] = preset && (answer.source === 'local' || !read.length) ? preset : read;
  if (!changes.length) return { kind: 'unruled', reading, gm: answer.reading, state: recorded, intent };
  return { kind: 'run', run: startIdea(recorded, words, changes, intent), reading };
}

/**
 * An example's start on a fresh government: what „Hol sie dir“ starts, and what the engine worker prepares (on the
 * government it hands to the screen's thread as well).
 */
export function exampleStart(seed: number, words: string, changes: WorldChange[], state: GameState = quickGovernment(seed)): IdeaStart {
  return beginIdea(state, words, exampleAnswer(state, words), changes);
}

/**
 * The day's challenge on its own world (December 13, 2026): the same government
 * and idea for everyone, no model asked. The idea store starts it on a tap, and
 * the engine worker prepares it while the start page is idle (December 23,
 * 2026: the tap froze a slow phone for about two seconds).
 */
export function dailyStart(challenge: DailyChallenge): IdeaRun {
  return startIdea(quickGovernment(challenge.seed), challenge.idea.text, challenge.idea.changes);
}
