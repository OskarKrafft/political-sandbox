/**
 * What the engine worker computes for a request: the very same engine
 * functions the screen's thread would call, on a copy of the game, so the
 * answer is identical; only where the computing happens moves (UI layer: the
 * engine stays synchronous and pure). Kept apart from the worker's shell so
 * that tests can run it.
 */
import { recommendations } from '@/lib/game-engine/briefing';
import { adviserMoves } from '@/lib/game-engine/delegation';
import { dailyStart, exampleStart } from '@/lib/game-engine/idea-start';
import { dailyChallenge } from '@/lib/game-engine/daily';
import { quickGovernmentDeal } from '@/lib/game-engine/quick-start';
import { bargainSearches } from '@/lib/game-engine/bargains';
import { offersFor } from '@/lib/game-engine/majority';
import type { EngineRequest, EngineResponse } from './engine-protocol';

export function handleEngineRequest(request: EngineRequest): EngineResponse {
  try {
    switch (request.kind) {
      case 'recommendations':
        return { id: request.id, ok: true, kind: request.kind, value: recommendations(request.state, request.limit) };
      case 'moves':
        return { id: request.id, ok: true, kind: request.kind, value: adviserMoves(request.state, request.policy) };
      case 'example': {
        // The start page's example (December 23, 2026), with the default deal it was negotiated with and the
        // searches behind the builder's offers: the screen's thread takes all three and works none of them out.
        const start = exampleStart(request.seed, request.text, request.changes);
        const world = start.kind === 'run' ? start.run.state.world! : null;
        if (world && start.kind === 'run') offersFor(world, start.run.changes);
        return { id: request.id, ok: true, kind: request.kind, value: { start, deal: quickGovernmentDeal(), searches: world ? bargainSearches(world) : [] } };
      }
      case 'daily': {
        // The day's challenge, prepared while the start page is idle (December 23, 2026), the same way.
        const run = dailyStart(dailyChallenge(request.number));
        const world = run.state.world!;
        offersFor(world, run.changes);
        return { id: request.id, ok: true, kind: request.kind, value: { run, deal: quickGovernmentDeal(), searches: bargainSearches(world) } };
      }
    }
  } catch (error) {
    return { id: request.id, ok: false, error: (error as Error)?.message ?? String(error) };
  }
}
