/**
 * What the engine worker computes for a request: the very same engine
 * functions the screen's thread would call, on a copy of the game, so the
 * answer is identical; only where the computing happens moves (UI layer: the
 * engine stays synchronous and pure). Kept apart from the worker's shell so
 * that tests can run it.
 */
import { recommendations } from '@/lib/game-engine/briefing';
import { assess, knownCardForecasts } from '@/lib/game-engine/insights';
import { adviserMoves } from '@/lib/game-engine/delegation';
import { beginIdea, dailyStart, exampleStart } from '@/lib/game-engine/idea-start';
import { dailyChallenge } from '@/lib/game-engine/daily';
import { quickGovernment, quickGovernmentDeal } from '@/lib/game-engine/quick-start';
import { bargainSearches } from '@/lib/game-engine/bargains';
import { bestBoardSteps, offersFor, prepareBuilder, talksFor } from '@/lib/game-engine/majority';
import type { IdeaRun } from '@/lib/game-engine/idea';
import { debateForecasts } from '@/lib/game-data/opposition-cards';
import { withoutLaw } from '@/lib/game-engine/without-law';
import { whatRemains } from '@/lib/game-engine/remains';
import type { EngineRequest, EngineResponse } from './engine-protocol';

type DailyBestRequest = Extract<EngineRequest, { kind: 'dailyBest' }>;

/** The day's challenge on this side: the run prepared for the start page, kept for the search of its best package. */
let daily: { number: number; run: IdeaRun } | null = null;

/** The day's run by its number: the one prepared before, else afresh (the same run: the same seed, the same code). */
function dailyRun(number: number): IdeaRun {
  if (daily?.number !== number) daily = { number, run: dailyStart(dailyChallenge(number)) };
  return daily.run;
}

/**
 * The day's best package, one step per few boards (December 23, 2026: on five
 * of eighteen days the search takes one to three seconds on a desktop, many
 * on a phone). The worker runs the steps in slices, so that a request after
 * this one waits a slice, not the search.
 */
export function* dailyBestSteps(request: DailyBestRequest): Generator<void, EngineResponse, void> {
  try {
    const run = dailyRun(request.number);
    const world = run.state.world!;
    const steps = bestBoardSteps(world, run.changes, offersFor(world, run.changes), talksFor(world, run.changes));
    for (;;) {
      const next = steps.next();
      if (next.done) return { id: request.id, ok: true, kind: request.kind, value: next.value };
      yield;
    }
  } catch (error) {
    return { id: request.id, ok: false, error: (error as Error)?.message ?? String(error) };
  }
}

export function handleEngineRequest(request: EngineRequest): EngineResponse {
  try {
    switch (request.kind) {
      case 'debate':
        return { id: request.id, ok: true, kind: request.kind, value: request.state.world ? debateForecasts(request.state.world) : [] };
      case 'withoutLaw':
        return { id: request.id, ok: true, kind: request.kind, value: withoutLaw(request.world, request.bill, request.law) };
      case 'remains':
        return { id: request.id, ok: true, kind: request.kind, value: whatRemains(request.world, request.law) };
      case 'recommendations':
        return { id: request.id, ok: true, kind: request.kind, value: recommendations(request.state, request.limit) };
      case 'moves':
        return { id: request.id, ok: true, kind: request.kind, value: adviserMoves(request.state, request.policy) };
      case 'insights': {
        // The assessment's forecasts (December 23, 2026): one card's half year held a phone's screen for 0.3 to 0.6 s,
        // and the month's report waited for them.
        const { items } = assess(request.state, { compute: true });
        return { id: request.id, ok: true, kind: request.kind, value: { items, forecasts: request.state.world ? knownCardForecasts(request.state.world) : [] } };
      }
      case 'example': {
        // The start page's example (December 23, 2026), with the default deal it was negotiated with, the searches
        // behind the builder's offers and what its builder judges before the first frame: the screen's thread takes
        // them and works none of them out. The government it started on comes along for the player's own words.
        const government = quickGovernment(request.seed);
        const start = exampleStart(request.seed, request.text, request.changes, government);
        const builder = start.kind === 'run' ? prepareBuilder(start.run, { carrier: true }) : null;
        const world = start.kind === 'run' ? start.run.state.world! : null;
        return { id: request.id, ok: true, kind: request.kind, value: { start, deal: quickGovernmentDeal(), searches: world ? bargainSearches(world) : [], builder, government } };
      }
      case 'idea': {
        // The player's own idea once it is read (December 23, 2026), the same way. Its builder searches the carrying
        // package itself while the player reads: worked out here, it would hold the builder back.
        const start = beginIdea(quickGovernment(request.seed), request.text, request.answer);
        const builder = start.kind === 'run' ? prepareBuilder(start.run, { carrier: false }) : null;
        const world = start.kind === 'run' ? start.run.state.world! : null;
        return { id: request.id, ok: true, kind: request.kind, value: { start, deal: quickGovernmentDeal(), searches: world ? bargainSearches(world) : [], builder } };
      }
      case 'daily': {
        // The day's challenge, prepared while the start page is idle (December 23, 2026), the same way.
        const run = dailyRun(request.number);
        // The day's builder searches no carrying package (the puzzle keeps its answer); its best package comes later.
        const builder = prepareBuilder(run, { carrier: false });
        return { id: request.id, ok: true, kind: request.kind, value: { run, deal: quickGovernmentDeal(), searches: bargainSearches(run.state.world!), builder } };
      }
      case 'dailyBest': {
        // The worker runs it in slices (`dailyBestSteps`); here at once (tests).
        const steps = dailyBestSteps(request);
        for (;;) {
          const next = steps.next();
          if (next.done) return next.value;
        }
      }
    }
  } catch (error) {
    return { id: request.id, ok: false, error: (error as Error)?.message ?? String(error) };
  }
}
