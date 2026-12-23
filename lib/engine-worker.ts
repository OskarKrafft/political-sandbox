/**
 * The engine off the screen's thread (UI layer). One Web Worker runs the very
 * same engine functions on a copy of the game, so that the screen stays
 * responsive while they compute: the advisers' forecasts (`advisers-client`)
 * and the start page's example (`idea-prepare`). Where no worker can be
 * started (tests, old browsers, a worker that failed), `askEngine` answers
 * null and the caller computes on this thread: the same answer, only later.
 */
import { ENGINE_READY, type EngineRequest, type EngineResponse, type UnsentEngineRequest } from './workers/engine-protocol';

export type { EngineRequest, EngineResponse, UnsentEngineRequest } from './workers/engine-protocol';

type Pending = { resolve: (value: EngineResponse) => void; reject: (error: Error) => void };

let worker: Worker | null = null;
let broken = false;
let ready = false;
let nextId = 1;
const pending = new Map<number, Pending>();

function workerOrNull(): Worker | null {
  if (broken || typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./workers/engine.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    broken = true;
    return null;
  }
  worker.onmessage = (event: MessageEvent<EngineResponse | typeof ENGINE_READY>) => {
    if (event.data === ENGINE_READY) { ready = true; return; }
    const entry = pending.get(event.data.id);
    if (!entry) return;
    pending.delete(event.data.id);
    entry.resolve(event.data);
  };
  worker.onerror = () => {
    // A worker that cannot load or crashed: every open request and all later ones are computed here.
    broken = true;
    ready = false;
    worker?.terminate();
    worker = null;
    for (const entry of pending.values()) entry.reject(new Error('engine worker failed'));
    pending.clear();
  };
  return worker;
}

/** Whether a worker can take requests here (it may still be loading). */
export function engineWorkerAvailable(): boolean {
  return !!workerOrNull();
}

/** Whether the worker's code has loaded: a request now is computed as soon as the ones before it are. */
export function engineWorkerReady(): boolean {
  return ready && !broken;
}

/** The worker's answer, or null where there is no worker or it failed (then the caller computes on this thread). */
export async function askEngine(request: UnsentEngineRequest): Promise<EngineResponse | null> {
  const target = workerOrNull();
  if (!target) return null;
  const id = nextId++;
  try {
    return await new Promise<EngineResponse>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      target.postMessage({ ...request, id } as EngineRequest);
    });
  } catch {
    return null;
  }
}
