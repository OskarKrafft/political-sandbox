/**
 * The advisers off the screen's thread (UI layer). `adviceFor` and `movesFor`
 * answer what `recommendations` and `adviserMoves` would, computed in the
 * engine worker (`engine-worker`) so that the screen stays responsive while
 * the forecasts run. Where no worker can be started (tests, old browsers, a
 * worker that failed), they compute on this thread instead: same answer, only
 * later.
 */
import type { GameState } from './types/game-state';
import { recommendations, type Recommendation } from './game-engine/briefing';
import { adviserMoves, type DelegationPolicy } from './game-engine/delegation';
import { askEngine } from './engine-worker';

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
