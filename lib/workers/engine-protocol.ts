/**
 * The messages between the screen's thread and the engine worker (UI layer).
 * Kept apart from the worker's client, which names the worker's file, so that
 * the worker's own code does not reference itself.
 */
import type { CoalitionAgreement, GameState } from '../types/game-state';
import type { World, WorldChange } from '../types/world';
import type { WithoutLaw } from '../game-engine/without-law';
import type { WhatRemains } from '../game-engine/remains';
import type { Recommendation } from '../game-engine/briefing';
import type { adviserMoves, DelegationPolicy } from '../game-engine/delegation';
import type { IdeaAnswer, IdeaStart } from '../game-engine/idea-start';
import type { IdeaRun } from '../game-engine/idea';
import type { BargainSearch } from '../game-engine/bargains';
import type { Board, BuilderAhead } from '../game-engine/majority';
import type { Insight } from '../game-engine/insights';
import type { ForecastItem } from '../game-engine/world/forecast';
import type { DebateForecast } from '../game-data/opposition-cards';

type Moves = ReturnType<typeof adviserMoves>;

export type EngineRequest =
  | { id: number; kind: 'recommendations'; state: GameState; limit: number }
  | { id: number; kind: 'moves'; state: GameState; policy: DelegationPolicy }
  /** The situation assessment with its forecasts (`assess(state, { compute: true })`): half a year of the world per card. */
  | { id: number; kind: 'insights'; state: GameState }
  /** An example's start on a fresh government, and the default deal it was negotiated with. */
  | { id: number; kind: 'example'; seed: number; text: string; changes: WorldChange[] }
  /** The player's own idea as the Game Master (or the keyword search) read it, started on the government of `seed` (`beginIdea`). */
  | { id: number; kind: 'idea'; seed: number; text: string; answer: IdeaAnswer }
  /** The day's challenge by its number (`dailyStart`), with the default deal and the searches behind its offers. */
  | { id: number; kind: 'daily'; number: number }
  /** The best package of the day's challenge (`bestBoardSteps`), searched in slices: a request after it is not held up. */
  | { id: number; kind: 'dailyBest'; number: number }
  /** The forecast of each topic an Aktuelle Stunde may take today (`debateForecasts`): half a year of the world per topic. */
  | { id: number; kind: 'debate'; state: GameState }
  /** The game rerun without one law: where the party that stopped the failed bill would stand (`withoutLaw`). */
  | { id: number; kind: 'withoutLaw'; world: World; bill: string; law: string }
  /** The game rerun without one law: what is different today because of it (`whatRemains`). */
  | { id: number; kind: 'remains'; world: World; law: string };

export type EngineResponse =
  | { id: number; ok: true; kind: 'recommendations'; value: Recommendation[] }
  | { id: number; ok: true; kind: 'moves'; value: Moves }
  | { id: number; ok: true; kind: 'insights'; value: AssessedState }
  | { id: number; ok: true; kind: 'example'; value: PreparedExample }
  | { id: number; ok: true; kind: 'idea'; value: PreparedStart }
  | { id: number; ok: true; kind: 'daily'; value: PreparedDaily }
  | { id: number; ok: true; kind: 'dailyBest'; value: Board | null }
  | { id: number; ok: true; kind: 'debate'; value: DebateForecast[] }
  | { id: number; ok: true; kind: 'withoutLaw'; value: WithoutLaw | null }
  | { id: number; ok: true; kind: 'remains'; value: WhatRemains | null }
  | { id: number; ok: false; error: string };

/** The assessment as the worker made it, and the cards' forecasts it made for it (for the screen's own lever). */
export interface AssessedState {
  items: Insight[];
  forecasts: [string, ForecastItem[]][];
}

/**
 * An idea's start as the worker worked it out: the run, the default deal it
 * was negotiated with, and the bargain searches the builder's offers run on
 * its world (so the screen's thread need not run them again).
 */
export interface PreparedStart {
  start: IdeaStart;
  deal: CoalitionAgreement;
  searches: [string, BargainSearch][];
  /** What its builder judges before the first frame (`prepareBuilder`); null where the idea has no run. */
  builder: BuilderAhead | null;
}

/**
 * An example's start as the worker prepared it, and the government it started
 * on, before the example was read into it: the player's own words are read
 * against that government (the Game Master's vocabulary, the keyword search).
 */
export interface PreparedExample extends PreparedStart {
  government: GameState;
}

/** The day's challenge as the worker prepared it: its run, the deal, the searches and its builder's work, as for an example. */
export interface PreparedDaily {
  run: IdeaRun;
  deal: CoalitionAgreement;
  searches: [string, BargainSearch][];
  builder: BuilderAhead | null;
}

/** What the worker posts once its code has loaded, before any answer. */
export const ENGINE_READY = 'engine-ready';

export type UnsentEngineRequest = EngineRequest extends infer R ? (R extends EngineRequest ? Omit<R, 'id'> : never) : never;
