/**
 * The advisers off the screen's thread (UI layer). `adviceFor`, `movesFor`
 * and `insightsFor` answer what `recommendations`, `adviserMoves` and the
 * assessment's forecasts would, computed in the engine worker
 * (`engine-worker`) so that the screen stays responsive while the forecasts
 * run. Where no worker can be started (tests, old browsers, a
 * worker that failed), they compute on this thread instead: same answer, only
 * later.
 */
import type { GameState } from './types/game-state';
import type { World } from './types/world';
import { recommendations, type Recommendation } from './game-engine/briefing';
import { adviserMoves, type DelegationPolicy } from './game-engine/delegation';
import { adoptCardForecasts, type Insight } from './game-engine/insights';
import { askEngine, engineWorkerAvailable } from './engine-worker';
import { withoutLaw, type WithoutLaw } from './game-engine/without-law';
import { whatRemains, type WhatRemains } from './game-engine/remains';
import { debateForecasts, type DebateForecast } from './game-data/opposition-cards';

type Moves = ReturnType<typeof adviserMoves>;

/** Lets the screen draw before a long computation on its own thread. */
const breathe = () => new Promise<void>(resolve => setTimeout(resolve, 0));

/*
 * Answers per game state: a screen that renders the same state again (or two
 * panels that ask for it) gets the same promise, not a second computation.
 */
const adviceCache = new WeakMap<GameState, Map<number, Promise<Recommendation[]>>>();

/** The advisers' recommendations for this state, as `recommendations(state, limit)` gives them. */
export function adviceFor(state: GameState, limit = 3): Promise<Recommendation[]> {
  let byLimit = adviceCache.get(state);
  if (!byLimit) { byLimit = new Map(); adviceCache.set(state, byLimit); }
  const known = byLimit.get(limit);
  if (known) return known;
  const promise = (async () => {
    const answer = await askEngine({ kind: 'recommendations', state, limit });
    if (answer?.ok && answer.kind === 'recommendations') return answer.value;
    await breathe();
    return recommendations(state, limit);
  })();
  byLimit.set(limit, promise);
  return promise;
}

/** The advisers' moves for this month, as `adviserMoves(state, policy)` gives them (a new state, or this one if nothing is done). */
export async function movesFor(state: GameState, policy: DelegationPolicy): Promise<Moves> {
  const answer = await askEngine({ kind: 'moves', state, policy });
  if (answer?.ok && answer.kind === 'moves') return answer.value.moves.length ? answer.value : { state, moves: [] };
  await breathe();
  return adviserMoves(state, policy);
}

const insightCache = new WeakMap<GameState, Promise<Insight[] | null>>();

/**
 * The situation assessment with its forecasts, as `assess(state, { compute:
 * true })` gives it, made in the engine worker (December 23, 2026: on a phone
 * the forecasts held the month's report back by about a second and a half,
 * in blocks of 0.3 to 0.6 s). The cards' forecasts come along into this
 * thread's cache, so that a lever asked here and the next assessment of the
 * same world make none of them again. Null where no worker runs, and a
 * promise of null where it fails: the screen makes them here then, one per tick.
 */
export function insightsFor(state: GameState): Promise<Insight[] | null> | null {
  if (!engineWorkerAvailable()) return null;
  let known = insightCache.get(state);
  if (!known) {
    known = askEngine({ kind: 'insights', state }).then(answer => {
      if (!answer?.ok || answer.kind !== 'insights') return null;
      if (state.world) adoptCardForecasts(state.world, answer.value.forecasts);
      return answer.value.items;
    });
    insightCache.set(state, known);
  }
  return known;
}

const debateCache = new WeakMap<GameState, Promise<DebateForecast[]>>();

/**
 * The forecast of each topic an Aktuelle Stunde may take this month, as
 * `debateForecasts(world)` gives it, made in the engine worker (a phone needs
 * about a second for three topics); on this thread where no worker runs.
 */
export function debateFor(state: GameState): Promise<DebateForecast[]> {
  let known = debateCache.get(state);
  if (!known) {
    known = (async () => {
      const answer = await askEngine({ kind: 'debate', state });
      if (answer?.ok && answer.kind === 'debate') return answer.value;
      await breathe();
      return state.world ? debateForecasts(state.world) : [];
    })();
    debateCache.set(state, known);
  }
  return known;
}

/** The game rerun without one law, as `withoutLaw(world, bill, law)` gives it, made in the engine worker: a rerun takes seconds after some years. */
export async function withoutLawFor(world: World, bill: string, law: string): Promise<WithoutLaw | null> {
  const answer = await askEngine({ kind: 'withoutLaw', world, bill, law });
  if (answer?.ok && answer.kind === 'withoutLaw') return answer.value;
  await breathe();
  return withoutLaw(world, bill, law);
}

/** What is different today because of a law, as `whatRemains(world, law)` gives it, made in the engine worker. */
export async function remainsFor(world: World, law: string): Promise<WhatRemains | null> {
  const answer = await askEngine({ kind: 'remains', world, law });
  if (answer?.ok && answer.kind === 'remains') return answer.value;
  await breathe();
  return whatRemains(world, law);
}
