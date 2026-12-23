/**
 * The engine in a Web Worker: the advisers' forecasts step the world six
 * months for each candidate (about thirty world steps a month), and the start
 * page's example builds a government and plays the idea's first routes; both
 * too long for the screen's thread on a phone. `handleEngineRequest` runs the
 * very same engine functions on a copy of the game.
 */
import { ENGINE_READY, type EngineRequest, type EngineResponse } from './engine-protocol';
import { handleEngineRequest } from './engine-handler';

const scope = self as unknown as { onmessage: ((event: MessageEvent<EngineRequest>) => void) | null; postMessage: (message: EngineResponse | typeof ENGINE_READY) => void };

scope.onmessage = event => scope.postMessage(handleEngineRequest(event.data));
scope.postMessage(ENGINE_READY);
