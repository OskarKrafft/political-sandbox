import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENGINE_READY, type EngineRequest, type EngineResponse } from './workers/engine-protocol';
import { handleEngineRequest } from './workers/engine-handler';
import { OPENING_IDEAS } from './game-data/opening-ideas';
import { beginIdea, dailyStart, exampleAnswer, exampleStart } from './game-engine/idea-start';
import { dailyChallenge } from './game-engine/daily';
import { quickGovernment, quickGovernmentDeal } from './game-engine/quick-start';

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

const quickStart = { adopt: vi.fn(), prepare: vi.fn(), build: vi.fn() };
vi.mock('./game-engine/quick-start', async importOriginal => {
  const actual = await importOriginal<typeof import('./game-engine/quick-start')>();
  return {
    ...actual,
    adoptQuickGovernmentDeal: (...args: Parameters<typeof actual.adoptQuickGovernmentDeal>) => { quickStart.adopt(...args); actual.adoptQuickGovernmentDeal(...args); },
    prepareQuickGovernment: () => { quickStart.prepare(); actual.prepareQuickGovernment(); },
    quickGovernment: (...args: Parameters<typeof actual.quickGovernment>) => { quickStart.build(...args); return actual.quickGovernment(...args); },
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
  quickStart.build.mockClear();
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
    // The builder's offers search nothing: the worker's search stands for its world, and so do its offers and boards.
    const { findBargains } = await import('./game-engine/bargains');
    const run = answer.value.start.run;
    expect(answer.value.searches.map(([, search]) => search)).toContain(findBargains(run.state.world!, run.changes, { limit: 3 }));
    const { offersFor } = await import('./game-engine/majority');
    expect(offersFor(run.state.world!, run.changes)).toBe(answer.value.builder!.offers);
    expect(useIdeaStore.getState()).toMatchObject({ phase: 'routes', busy: null, reading: answer.value.start.reading });
    // Another example is built on this thread, as before.
    await useIdeaStore.getState().submitIdea(coal.text, coal.changes);
    expect(useIdeaStore.getState().run?.changes).toEqual(coal.changes);
    expect(worker().requests).toHaveLength(1);
  });
});

describe('the day\'s challenge, prepared after the example (December 23, 2026)', () => {
  it('waits for the example in flight, then hands the tap the day\'s run once', async () => {
    const { prepareExample, prepareDaily, takePreparedDaily, takePreparedExample } = await load();
    prepareExample(idea.text, idea.changes);
    prepareDaily(7);
    // Nothing finished yet: the tap computes it on this thread, and waits for nothing.
    expect(takePreparedDaily(7)).toBeNull();
    worker().load();
    await vi.waitFor(() => expect(worker().answers).toHaveLength(2));
    // The example went first: the start page's main door gets the worker first.
    expect(worker().requests.map(request => request.kind)).toEqual(['example', 'daily']);
    expect(takePreparedDaily(8)).toBeNull();
    const run = takePreparedDaily(7);
    expect(JSON.stringify(run)).toBe(JSON.stringify(dailyStart(dailyChallenge(7))));
    expect(takePreparedDaily(7)).toBeNull();
    expect((await takePreparedExample(idea.text, idea.changes))?.kind).toBe('run');
    // Asked again (back on the start page), it is prepared again.
    prepareDaily(7);
    await vi.waitFor(() => expect(worker().answers).toHaveLength(3));
    expect(takePreparedDaily(7)).not.toBeNull();
  });

  it('prepares nothing without a worker, and nothing where the worker fails: the tap computes it', async () => {
    const { prepareDaily, takePreparedDaily } = await load();
    prepareDaily(7);
    worker().fail();
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(takePreparedDaily(7)).toBeNull();
    vi.unstubAllGlobals();
    const without = await load();
    without.prepareDaily(7);
    expect(without.takePreparedDaily(7)).toBeNull();
  });

  it('opens the day\'s builder on the prepared run, whose offers search nothing', async () => {
    vi.resetModules();
    const { prepareDaily } = await import('./idea-prepare');
    const { useIdeaStore } = await import('./store/ideaStore');
    prepareDaily(7);
    worker().load();
    await vi.waitFor(() => expect(worker().answers).toHaveLength(1));
    const answer = worker().answers[0];
    if (!answer.ok || answer.kind !== 'daily') throw new Error('no prepared day');
    useIdeaStore.getState().startDaily(dailyChallenge(7));
    expect(useIdeaStore.getState().run).toBe(answer.value.run);
    expect(useIdeaStore.getState().daily).toMatchObject({ number: 7 });
    const { findBargains } = await import('./game-engine/bargains');
    const run = answer.value.run;
    expect(answer.value.searches.map(([, search]) => search)).toContain(findBargains(run.state.world!, run.changes, { limit: 3 }));
    const { offersFor } = await import('./game-engine/majority');
    expect(offersFor(run.state.world!, run.changes)).toBe(answer.value.builder!.offers);
    // Tomorrow's, or the same day again, is built on this thread.
    useIdeaStore.getState().startDaily(dailyChallenge(7));
    expect(useIdeaStore.getState().run).not.toBe(answer.value.run);
    expect(JSON.stringify(useIdeaStore.getState().run)).toBe(JSON.stringify(run));
  });
});

describe('the day\'s best package, searched by the worker while the player builds (December 23, 2026)', () => {
  it('lets the package go in at once and puts the best on the plan once the worker finds it', async () => {
    vi.resetModules();
    const { searchDailyBest, dailyBest } = await import('./idea-prepare');
    const { useIdeaStore } = await import('./store/ideaStore');
    const { bestBoard, buildBoard, offersFor, talksFor } = await import('./game-engine/majority');
    useIdeaStore.getState().startDaily(dailyChallenge(1));
    const run = useIdeaStore.getState().run!;
    const world = run.state.world!;
    const offers = offersFor(world, run.changes);
    const talks = talksFor(world, run.changes);
    expect(searchDailyBest(1)).toBe(true);
    expect(searchDailyBest(1)).toBe(true);
    expect(dailyBest(2)).toBeNull();
    // The worker still loads: the package goes in without the best, nothing waits.
    const board = buildBoard(world, run.changes, 1, offers, [], talks, [])!;
    await useIdeaStore.getState().introduceBoard(board, offers, null, talks);
    expect(useIdeaStore.getState().plan).toMatchObject({ best: null, daily: { number: 1 } });
    worker().load();
    const best = bestBoard(world, run.changes, offers, talks)!;
    await vi.waitFor(() => expect(useIdeaStore.getState().plan?.best).toEqual({ score: best.score.total, share: best.share, offers: best.offers, chance: best.chance, talks: best.talks }));
    // Asked once for the day.
    expect(worker().requests.filter(request => request.kind === 'dailyBest')).toHaveLength(1);
  });

  it('leaves the search to the builder where no worker runs', async () => {
    vi.unstubAllGlobals();
    const { searchDailyBest, dailyBest } = await load();
    expect(searchDailyBest(1)).toBe(false);
    expect(dailyBest(1)).toBeNull();
  });
});

describe('the player\'s own idea, read against the example\'s government and started in the worker (December 23, 2026)', () => {
  const words = 'Mindestlohn auf 15 Euro erhöhen';

  it('hands the own words the government the example started on, and starts them in the worker once read', async () => {
    const { prepareExample, preparedGovernment, startInWorker } = await load();
    expect(preparedGovernment()).toBeNull();
    prepareExample(idea.text, idea.changes);
    worker().load();
    await vi.waitFor(() => expect(preparedGovernment()).not.toBeNull());
    const government = preparedGovernment()!;
    expect(government.seed).toBe(42);
    const before = JSON.stringify(government.state);
    expect(before).toBe(JSON.stringify(quickGovernment(42)));
    const read = { ...exampleAnswer(government.state, words), source: 'model' as const };
    const start = await startInWorker(government.seed, words, read);
    expect(JSON.stringify(start)).toBe(JSON.stringify(beginIdea(quickGovernment(42), words, read)));
    expect(worker().requests.at(-1)).toMatchObject({ kind: 'idea', seed: 42, text: words });
    // Its builder's first frame is taken, as for the example.
    if (start?.kind !== 'run') throw new Error('the minimum wage has a rule');
    const answer = worker().answers.at(-1)!;
    if (!answer.ok || answer.kind !== 'idea') throw new Error('no start');
    const { offersFor } = await import('./game-engine/majority');
    expect(offersFor(start.run.state.world!, start.run.changes)).toBe(answer.value.builder!.offers);
    // Every own idea starts on it: an idea started on it here leaves it as it was, and it stays for the next.
    beginIdea(government.state, words, read);
    expect(JSON.stringify(government.state)).toBe(before);
    expect(preparedGovernment()).toBe(government);
  });

  it('leaves the start to this thread while the worker loads, and where there is none', async () => {
    const read = { ...exampleAnswer(quickGovernment(42), words), source: 'model' as const };
    const { prepareExample, preparedGovernment, startInWorker } = await load();
    prepareExample(idea.text, idea.changes);
    expect(preparedGovernment()).toBeNull();
    expect(await startInWorker(42, words, read)).toBeNull();
    vi.unstubAllGlobals();
    const without = await load();
    expect(await without.startInWorker(42, words, read)).toBeNull();
  });

  it('opens the builder on the worker\'s start: this thread builds no government and starts nothing', async () => {
    vi.resetModules();
    const { prepareExample, preparedGovernment } = await import('./idea-prepare');
    const { useIdeaStore } = await import('./store/ideaStore');
    // No model is configured: the keyword search reads the words, as on a game without a key.
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify({ available: false }), { status: 200, headers: { 'Content-Type': 'application/json' } }))));
    prepareExample(idea.text, idea.changes);
    worker().load();
    await vi.waitFor(() => expect(preparedGovernment()).not.toBeNull());
    const built = quickStart.build.mock.calls.length;
    await useIdeaStore.getState().submitIdea(words);
    const answer = worker().answers.at(-1)!;
    if (!answer.ok || answer.kind !== 'idea' || answer.value.start.kind !== 'run') throw new Error('no start from the worker');
    expect(useIdeaStore.getState().run).toBe(answer.value.start.run);
    expect(useIdeaStore.getState()).toMatchObject({ phase: 'routes', busy: null, reading: answer.value.start.reading });
    expect(answer.value.start.reading.source).toBe('local');
    // Only the worker built a government (one for the start); the screen's thread read the words against the prepared one.
    expect(quickStart.build.mock.calls.length - built).toBe(1);
  });
});
