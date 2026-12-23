/**
 * The engine in a Web Worker: the advisers' forecasts step the world six
 * months for each candidate (about thirty world steps a month), the start
 * page's example builds a government and plays the idea's first routes, and
 * the day's best package is a search of up to some thousand boards; all too
 * long for the screen's thread on a phone. `handleEngineRequest` runs the
 * very same engine functions on a copy of the game.
 */
import { ENGINE_READY, type EngineRequest, type EngineResponse } from './engine-protocol';
import { dailyBestSteps, handleEngineRequest } from './engine-handler';

/** Milliseconds of a long search per slice: a request that arrives meanwhile waits at most this long. */
const SLICE_MS = 40;

const scope = self as unknown as { onmessage: ((event: MessageEvent<EngineRequest>) => void) | null; postMessage: (message: EngineResponse | typeof ENGINE_READY) => void };

scope.onmessage = event => {
  const request = event.data;
  if (request.kind !== 'dailyBest') {
    scope.postMessage(handleEngineRequest(request));
    return;
  }
  // The day's best package takes seconds on a phone: in slices, with the requests that arrive meanwhile in between.
  const steps = dailyBestSteps(request);
  const slice = () => {
    const until = performance.now() + SLICE_MS;
    while (performance.now() < until) {
      const next = steps.next();
      if (next.done) { scope.postMessage(next.value); return; }
    }
    setTimeout(slice, 0);
  };
  slice();
};
scope.postMessage(ENGINE_READY);
