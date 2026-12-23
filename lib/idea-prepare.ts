/**
 * The start page's example and the day's challenge, prepared off the screen's
 * thread while the visitor reads, and the day's best package, searched there
 * while the player builds (December 23, 2026; UI layer). „Hol sie dir“ used to build a
 * government and play the idea's first routes on the screen's thread: about
 * three seconds of a frozen phone before the builder. The engine worker now
 * does it ahead with the very same functions (`exampleStart`), and the tap
 * takes its answer. Without a worker the screen's thread works out only the
 * default deal in idle time, as before, and the tap computes the rest.
 *
 * A cache, not game state: a prepared start is what the tap would compute
 * (the same seed, the same code), and it is taken once.
 */
import type { WorldChange } from './types/world';
import type { IdeaStart } from './game-engine/idea-start';
import type { IdeaRun } from './game-engine/idea';
import { adoptBuilderAhead, type Board } from './game-engine/majority';
import { adoptQuickGovernmentDeal, prepareQuickGovernment } from './game-engine/quick-start';
import { adoptBargainSearches } from './game-engine/bargains';
import { askEngine, engineWorkerAvailable, engineWorkerReady } from './engine-worker';
import { chooseSeed } from './store/gameStore';

/** Longest wait for a start the worker is computing; then the screen's thread computes it after all. */
const WAIT_MS = 5_000;

type Example = { key: string; text: string; changes: WorldChange[] };
type Prepared = { key: string; promise: Promise<IdeaStart | null>; settled: boolean; value: IdeaStart | null };

const keyOf = (text: string, changes: WorldChange[]) => `${text.trim()}|${JSON.stringify(changes)}`;

/** The latest example sent to the worker, in flight or done. */
let current: Prepared | null = null;
/** The example to prepare once the current one is done (the visitor turned to another while it ran). */
let waiting: Example | null = null;

function send(example: Example): void {
  const entry: Prepared = { key: example.key, promise: Promise.resolve(null), settled: false, value: null };
  current = entry;
  entry.promise = askEngine({ kind: 'example', seed: chooseSeed(), text: example.text.trim(), changes: example.changes })
    .then(answer => {
      if (!answer?.ok || answer.kind !== 'example') return null;
      const { start, deal, searches, builder } = answer.value;
      adoptQuickGovernmentDeal(deal);
      // The builder's offers, boards and search on the copied world: the worker's are its own (the same world).
      if (start.kind === 'run') {
        adoptBargainSearches(start.run.state.world!, searches);
        if (builder) adoptBuilderAhead(start.run.state.world!, builder);
      }
      return start;
    })
    .catch(() => null)
    .then(value => {
      entry.settled = true;
      entry.value = value;
      // A worker that failed: the deal is worked out here instead, as without a worker.
      if (!value && !engineWorkerAvailable()) prepareQuickGovernment();
      const next = waiting;
      waiting = null;
      if (next && current === entry) send(next);
      return value;
    });
}

/**
 * Prepares an example's start in the engine worker, for a screen with time to
 * spare. One at a time: an example asked while another runs waits for it, and
 * a later one replaces it.
 */
export function prepareExample(text: string, changes: WorldChange[]): void {
  const key = keyOf(text, changes);
  if (current?.key === key) { waiting = null; return; }
  if (!engineWorkerAvailable()) { prepareQuickGovernment(); return; }
  if (current && !current.settled) { waiting = { key, text, changes }; return; }
  send({ key, text, changes });
}

/**
 * The prepared start of this example, or null: none was prepared, the worker
 * is still loading (this thread is sooner then), or it failed. A start the
 * worker is computing is waited for. Each start is taken once.
 */
export async function takePreparedExample(text: string, changes: WorldChange[]): Promise<IdeaStart | null> {
  const entry = current;
  if (!entry || entry.key !== keyOf(text, changes)) return null;
  if (!entry.settled && !engineWorkerReady()) return null;
  current = null;
  if (entry.settled) return entry.value;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), WAIT_MS); });
  const value = await Promise.race([entry.promise, late]);
  clearTimeout(timer);
  return value;
}

/** The day's challenge, prepared after the example (the main door gets the worker first). */
let daily: { number: number; settled: boolean; value: IdeaRun | null } | null = null;

/**
 * Prepares the day's challenge in the engine worker, for a start page with
 * time to spare (December 23, 2026: the tap on the day's sheet froze a slow
 * phone for about two seconds). It waits for an example in flight. Without a
 * worker nothing happens: the tap computes it, as before.
 */
export function prepareDaily(number: number): void {
  if (daily?.number === number || !engineWorkerAvailable()) return;
  const entry: { number: number; settled: boolean; value: IdeaRun | null } = { number, settled: false, value: null };
  daily = entry;
  const before = current && !current.settled ? current.promise : Promise.resolve(null);
  void before
    .catch(() => null)
    .then(() => askEngine({ kind: 'daily', number }))
    .then(answer => {
      if (!answer?.ok || answer.kind !== 'daily') return null;
      const { run, deal, searches, builder } = answer.value;
      adoptQuickGovernmentDeal(deal);
      adoptBargainSearches(run.state.world!, searches);
      if (builder) adoptBuilderAhead(run.state.world!, builder);
      return run;
    })
    .catch(() => null)
    .then(value => { entry.settled = true; entry.value = value; });
}

/**
 * The day's challenge as the worker prepared it, or null: none prepared, not
 * finished yet, or failed (the tap computes it then; waiting would be no
 * sooner). Taken once.
 */
export function takePreparedDaily(number: number): IdeaRun | null {
  const entry = daily;
  if (!entry || entry.number !== number || !entry.settled || !entry.value) return null;
  daily = null;
  return entry.value;
}

/** The search for the day's best package in the engine worker, by the day's number. */
let best: { number: number; promise: Promise<Board | null> } | null = null;

/**
 * Has the engine worker search the day's best package while the player builds
 * (December 23, 2026: on five of eighteen days the search takes seconds on a
 * phone, and „Einbringen“ finished it on the screen's thread, a frozen phone).
 * Only the day's first package compares with it, and only on the result card,
 * so nothing waits for it. False where no worker runs: the builder searches
 * in slices then, as before.
 */
export function searchDailyBest(number: number): boolean {
  if (best?.number === number) return true;
  if (!engineWorkerAvailable()) return false;
  best = {
    number,
    promise: askEngine({ kind: 'dailyBest', number })
      .then(answer => (answer?.ok && answer.kind === 'dailyBest' ? answer.value : null))
      .catch(() => null),
  };
  return true;
}

/** The day's best package as the worker finds it (null: none carries, or the worker failed); null if it was never asked. */
export function dailyBest(number: number): Promise<Board | null> | null {
  return best?.number === number ? best.promise : null;
}

/** Forgets what was prepared (tests). */
export function resetPreparedExamples(): void {
  current = null;
  waiting = null;
  daily = null;
  best = null;
}
