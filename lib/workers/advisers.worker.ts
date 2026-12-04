/**
 * The advisers in a Web Worker: their forecasts step the world six months for
 * each candidate (about thirty world steps a month), too long for the screen's
 * thread. The worker runs the very same engine functions on a copy of the
 * game, so the advice is identical to the main thread's; it only moves where
 * the computing happens (UI layer: the engine stays synchronous and pure).
 */
import { recommendations } from '@/lib/game-engine/briefing';
import { adviserMoves } from '@/lib/game-engine/delegation';
import type { AdviserRequest, AdviserResponse } from '../advisers-client';

const scope = self as unknown as { onmessage: ((event: MessageEvent<AdviserRequest>) => void) | null; postMessage: (message: AdviserResponse) => void };

scope.onmessage = event => {
  const request = event.data;
  try {
    const result = request.kind === 'recommendations'
      ? { kind: request.kind, value: recommendations(request.state, request.limit) }
      : { kind: request.kind, value: adviserMoves(request.state, request.policy) };
    scope.postMessage({ id: request.id, ok: true, ...result } as AdviserResponse);
  } catch (error) {
    scope.postMessage({ id: request.id, ok: false, error: (error as Error)?.message ?? String(error) });
  }
};
