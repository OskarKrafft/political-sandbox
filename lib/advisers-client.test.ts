import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameState } from './types/game-state';
import { ENGINE_READY, type EngineRequest, type EngineResponse } from './workers/engine-protocol';
import { handleEngineRequest } from './workers/engine-handler';
import { governmentState } from './game-engine/test-helpers';
import { goalSuggestions, setGoals } from './game-engine/goals';
import { assess } from './game-engine/insights';

/** A worker on this thread that has loaded: it answers each request with the worker's own handler, on a copy. */
class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  requests: EngineRequest[] = [];
  constructor() { FakeWorker.instances.push(this); setTimeout(() => this.onmessage?.({ data: ENGINE_READY } as MessageEvent), 0); }
  postMessage(request: EngineRequest) {
    this.requests.push(request);
    const answer: EngineResponse = structuredClone(handleEngineRequest(structuredClone(request)));
    setTimeout(() => this.onmessage?.({ data: answer } as MessageEvent), 0);
  }
  terminate() {}
}

const withGoals = (state: GameState): GameState => ({ ...state, world: setGoals(state.world!, goalSuggestions(state.world!).slice(0, 4), state.round.number) });
const load = async () => { vi.resetModules(); return import('./advisers-client'); };

beforeEach(() => { FakeWorker.instances = []; vi.stubGlobal('Worker', FakeWorker); });
afterEach(() => vi.unstubAllGlobals());

describe('the assessment\'s forecasts, made in the engine worker (December 23, 2026)', () => {
  it('answers what the screen would make, once per state, and leaves the forecasts with this thread\'s world', async () => {
    const { insightsFor } = await load();
    const { assess: here } = await import('./game-engine/insights');
    const state = withGoals(governmentState(2, 42));
    expect(here(state).next).not.toBeNull();
    const asked = insightsFor(state)!;
    expect(insightsFor(state)).toBe(asked);
    const items = await asked;
    expect(JSON.stringify(items)).toBe(JSON.stringify(assess(structuredClone(state), { compute: true }).items));
    expect(FakeWorker.instances[0].requests.filter(request => request.kind === 'insights')).toHaveLength(1);
    // The next assessment of this world here makes no forecast: they came along.
    const again = here({ ...state, actionPlayed: false });
    expect(again.next).toBeNull();
    expect(JSON.stringify(again.items)).toBe(JSON.stringify(items));
  }, 60_000);

  it('leaves them to the screen where no worker runs', async () => {
    vi.unstubAllGlobals();
    const { insightsFor } = await load();
    expect(insightsFor(withGoals(governmentState(2, 42)))).toBeNull();
  });
});
