import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetGameMasterAvailability } from '@/lib/game-master-client';
import { useIdeaStore } from '@/lib/store/ideaStore';
import { choose, nextFork } from '@/lib/game-engine/idea';
import { IDEA_EXAMPLES } from '@/lib/game-data/idea-examples';

const respond = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

/**
 * The Game Master's turn is asked while the player reads the month before
 * (persona playtest, December 4: every persona waited 25–45 s on "Der Game
 * Master entscheidet …"), so moving on needs no new request.
 */
describe('the idea mode asks the Game Master ahead', () => {
  let asked: { task: string; at: number }[];
  let phase: 'before' | 'advance';
  beforeEach(() => {
    resetGameMasterAvailability();
    asked = [];
    phase = 'before';
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'GET') return respond(200, { available: true });
      const body = JSON.parse(String(init?.body ?? '{}'));
      asked.push({ task: body.task, at: phase === 'before' ? 0 : 1 });
      if (body.task === 'persons') return respond(200, { ok: true, choices: [], convictions: {}, provenance: { model: 'stub', hash: 'p1', raw: '{}' } });
      if (body.task === 'judge') return respond(200, { ok: true, judgements: [], provenance: { model: 'stub', hash: 'j1', raw: '{}' } });
      // The reading and the narrator fail (a model is configured, it just did not answer): the keyword search stands in.
      return respond(502, { error: 'unknown' });
    }));
    useIdeaStore.setState({ open: true, phase: 'idea', run: null, reading: null, busy: null, problem: null, unruled: null, paused: false, narrations: {}, narrating: null, epilogue: null });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('asks for the coming month as soon as a route starts, and moving on uses that answer', async () => {
    // Find a route whose first month has no fork ahead (a fork changes the world first, so nothing is asked early).
    let started = false;
    for (const example of IDEA_EXAMPLES.filter(e => e.changes.length)) {
      useIdeaStore.setState({ run: null, phase: 'idea', busy: null });
      await useIdeaStore.getState().submitIdea(example.text, example.changes);
      const run = useIdeaStore.getState().run!;
      const route = run.fork!.options.find(option => {
        const after = choose(run, option.id);
        return after.outcome === 'running' && !after.fork && !nextFork(after);
      });
      if (!route) continue;
      useIdeaStore.getState().chooseOption(route.id);
      const after = useIdeaStore.getState().run!;
      if (after.outcome === 'running' && !after.fork && !nextFork(after)) { started = true; break; }
    }
    expect(started).toBe(true);
    await vi.waitFor(() => expect(asked.some(entry => entry.task === 'persons' && entry.at === 0)).toBe(true));
    const before = asked.length;
    phase = 'advance';
    const round = useIdeaStore.getState().run!.state.round.number;
    await useIdeaStore.getState().advance();
    expect(useIdeaStore.getState().run!.state.round.number).toBe(round + 1);
    // No second request for the month that was asked ahead; only the month after may be asked ahead in turn.
    const after = useIdeaStore.getState().run!;
    const aheadAgain = after.outcome === 'running' && !after.fork && !nextFork(after);
    expect(asked.slice(before).filter(entry => entry.task === 'persons')).toHaveLength(aheadAgain ? 1 : 0);
    expect(useIdeaStore.getState().busy).toBeNull();
  }, 60_000);

  it('a new idea leaves the last run behind at once: no old debrief while it is read', async () => {
    const example = IDEA_EXAMPLES.find(e => e.changes.length)!;
    await useIdeaStore.getState().submitIdea(example.text, example.changes);
    useIdeaStore.setState({ phase: 'debrief' });
    const pending = useIdeaStore.getState().submitIdea(example.text, example.changes);
    expect(useIdeaStore.getState().phase).toBe('idea');
    expect(useIdeaStore.getState().run).toBeNull();
    await pending;
    expect(useIdeaStore.getState().phase).toBe('routes');
  }, 60_000);
});
