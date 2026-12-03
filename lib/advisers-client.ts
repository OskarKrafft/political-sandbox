/**
 * The advisers off the screen's thread (UI layer). `adviceFor` and `movesFor`
 * answer what `recommendations` and `adviserMoves` would, computed in a Web
 * Worker so that the screen stays responsive while the forecasts run. Where
 * no worker can be started (tests, old browsers, a worker that failed), they
 * compute on this thread instead: same answer, only later.
 */
import type { GameState } from './types/game-state';
import { recommendations, type Recommendation } from './game-engine/briefing';
import { adviserMoves, type DelegationPolicy } from './game-engine/delegation';

type Moves = ReturnType<typeof adviserMoves>;

export type AdviserRequest =
  | { id: number; kind: 'recommendations'; state: GameState; limit: number }
  | { id: number; kind: 'moves'; state: GameState; policy: DelegationPolicy };

export type AdviserResponse =
  | { id: number; ok: true; kind: 'recommendations'; value: Recommendation[] }
  | { id: number; ok: true; kind: 'moves'; value: Moves }
  | { id: number; ok: false; error: string };

type Unsent = AdviserRequest extends infer R ? (R extends AdviserRequest ? Omit<R, 'id'> : never) : never;

type Pending = { resolve: (value: AdviserResponse) => void; reject: (error: Error) => void };

let worker: Worker | null = null;
let broken = false;
let nextId = 1;
const pending = new Map<number, Pending>();

function workerOrNull(): Worker | null {
  if (broken || typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./workers/advisers.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    broken = true;
    return null;
  }
  worker.onmessage = (event: MessageEvent<AdviserResponse>) => {
    const entry = pending.get(event.data.id);
    if (!entry) return;
    pending.delete(event.data.id);
    entry.resolve(event.data);
  };
  worker.onerror = () => {
    // A worker that cannot load or crashed: every open request and all later ones are computed here.
    broken = true;
    worker?.terminate();
    worker = null;
    for (const entry of pending.values()) entry.reject(new Error('adviser worker failed'));
    pending.clear();
  };
  return worker;
}

/** Lets the screen draw before a long computation on its own thread. */
const breathe = () => new Promise<void>(resolve => setTimeout(resolve, 0));

async function ask(request: Unsent): Promise<AdviserResponse | null> {
  const target = workerOrNull();
  if (!target) return null;
  const id = nextId++;
  try {
    return await new Promise<AdviserResponse>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      target.postMessage({ ...request, id } as AdviserRequest);
    });
  } catch {
    return null;
  }
}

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
    const answer = await ask({ kind: 'recommendations', state, limit });
    if (answer?.ok && answer.kind === 'recommendations') return answer.value;
    await breathe();
    return recommendations(state, limit);
  })();
  byLimit.set(limit, promise);
  return promise;
}

/** The advisers' moves for this month, as `adviserMoves(state, policy)` gives them (a new state, or this one if nothing is done). */
export async function movesFor(state: GameState, policy: DelegationPolicy): Promise<Moves> {
  const answer = await ask({ kind: 'moves', state, policy });
  if (answer?.ok && answer.kind === 'moves') return answer.value.moves.length ? answer.value : { state, moves: [] };
  await breathe();
  return adviserMoves(state, policy);
}
