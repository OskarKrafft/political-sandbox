import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENGINE_READY, type EngineRequest, type EngineResponse } from './workers/engine-protocol';
import { handleEngineRequest } from './workers/engine-handler';
import { OPENING_IDEAS } from './game-data/opening-ideas';
import { exampleStart } from './game-engine/idea-start';
import { quickGovernmentDeal } from './game-engine/quick-start';

/** A worker on this thread: it loads when told to, then answers each request with the worker's own handler. */
class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  requests: EngineRequest[] = [];
  answers: EngineResponse[] = [];
  private queue: EngineRequest[] = [];
  private loaded = false;
  constructor() { FakeWorker.instances.push(this); }
  postMessage(request: EngineRequest) { this.requests.push(request); this.queue.push(request); if (this.loaded) this.flush(); }
  load() { this.loaded = true; this.onmessage?.({ data: ENGINE_READY } as MessageEvent); this.flush(); }
  fail() { this.onerror?.(new Event('error')); }
  terminate() {}
  private flush() {
    for (const request of this.queue.splice(0)) {
      const answer = structuredClone(handleEngineRequest(request));
      setTimeout(() => { this.answers.push(answer); this.onmessage?.({ data: answer } as MessageEvent); }, 0);
    }
  }
}

const quickStart = { adopt: vi.fn(), prepare: vi.fn() };
vi.mock('./game-engine/quick-start', async importOriginal => {
  const actual = await importOriginal<typeof import('./game-engine/quick-start')>();
  return {
    ...actual,
    adoptQuickGovernmentDeal: (...args: Parameters<typeof actual.adoptQuickGovernmentDeal>) => { quickStart.adopt(...args); actual.adoptQuickGovernmentDeal(...args); },
    prepareQuickGovernment: () => { quickStart.prepare(); actual.prepareQuickGovernment(); },
  };
});

const [idea, coal, wage] = OPENING_IDEAS;
const worker = () => FakeWorker.instances[0];
/** The module afresh, with its worker unborn. */
const load = async () => { vi.resetModules(); return import('./idea-prepare'); };

beforeEach(() => {
  FakeWorker.instances = [];
  quickStart.adopt.mockClear();
  quickStart.prepare.mockClear();
  vi.stubGlobal('Worker', FakeWorker);
  window.history.replaceState({}, '', '/de?seed=42');
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, '', '/');
});

describe('the start page\'s example, prepared off the screen\'s thread (December 23, 2026)', () => {
  it('hands the tap the start the worker prepared, once, and the deal to this thread', async () => {
    const { prepareExample, takePreparedExample } = await load();
    prepareExample(idea.text, idea.changes);
    worker().load();
    const start = await takePreparedExample(idea.text, idea.changes);
    expect(JSON.stringify(start)).toBe(JSON.stringify(exampleStart(42, idea.text, idea.changes)));
    expect(quickStart.adopt).toHaveBeenCalledWith(quickGovernmentDeal());
    // The next tap builds its own world.
    expect(await takePreparedExample(idea.text, idea.changes)).toBeNull();
    expect(quickStart.prepare).not.toHaveBeenCalled();
  });

  it('gives no start for another example, and leaves this one for its tap', async () => {
    const { prepareExample, takePreparedExample } = await load();
    prepareExample(idea.text, idea.changes);
    worker().load();
    expect(await takePreparedExample(coal.text, coal.changes)).toBeNull();
    expect((await takePreparedExample(` ${idea.text} `, idea.changes))?.kind).toBe('run');
  });

  it('lets this thread compute while the worker still loads, and keeps the start for a later tap', async () => {
    const { prepareExample, takePreparedExample } = await load();
    prepareExample(idea.text, idea.changes);
    expect(await takePreparedExample(idea.text, idea.changes)).toBeNull();
    worker().load();
    expect((await takePreparedExample(idea.text, idea.changes))?.kind).toBe('run');
  });

  it('prepares one example at a time: the last one turned to waits, those in between are skipped', async () => {
    const { prepareExample, takePreparedExample } = await load();
    prepareExample(idea.text, idea.changes);
    prepareExample(coal.text, coal.changes);
    prepareExample(wage.text, wage.changes);
    worker().load();
    await vi.waitFor(() => expect(worker().requests).toHaveLength(2));
    expect(worker().requests.map(request => request.kind === 'example' && request.text)).toEqual([idea.text, wage.text]);
    expect((await takePreparedExample(wage.text, wage.changes))?.kind).toBe('run');
  });

  it('works the deal out on this thread where the worker fails, or where there is none', async () => {
    const { prepareExample, takePreparedExample } = await load();
    prepareExample(idea.text, idea.changes);
    worker().fail();
    await vi.waitFor(() => expect(quickStart.prepare).toHaveBeenCalledTimes(1));
    expect(await takePreparedExample(idea.text, idea.changes)).toBeNull();
    vi.unstubAllGlobals();
    const without = await load();
    without.prepareExample(idea.text, idea.changes);
    expect(quickStart.prepare).toHaveBeenCalledTimes(2);
    expect(await without.takePreparedExample(idea.text, idea.changes)).toBeNull();
  });

  it('opens the builder on the prepared start: the tap builds no government of its own', async () => {
    vi.resetModules();
    const { prepareExample } = await import('./idea-prepare');
    const { useIdeaStore } = await import('./store/ideaStore');
    prepareExample(idea.text, idea.changes);
    worker().load();
    await vi.waitFor(() => expect(worker().answers).toHaveLength(1));
    const answer = worker().answers[0];
    if (!answer.ok || answer.kind !== 'example' || answer.value.start.kind !== 'run') throw new Error('no prepared run');
    await useIdeaStore.getState().submitIdea(idea.text, idea.changes);
    expect(useIdeaStore.getState().run).toBe(answer.value.start.run);
    // The builder's offers search nothing: the worker's search stands for its world.
    const { findBargains } = await import('./game-engine/bargains');
    const run = answer.value.start.run;
    expect(answer.value.searches.map(([, search]) => search)).toContain(findBargains(run.state.world!, run.changes, { limit: 3 }));
    expect(useIdeaStore.getState()).toMatchObject({ phase: 'routes', busy: null, reading: answer.value.start.reading });
    // Another example is built on this thread, as before.
    await useIdeaStore.getState().submitIdea(coal.text, coal.changes);
    expect(useIdeaStore.getState().run?.changes).toEqual(coal.changes);
    expect(worker().requests).toHaveLength(1);
  });
});
