import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { governmentState } from './game-engine/test-helpers';
import { GameLoop } from './game-engine/GameLoop';
import { askGameMaster, checkGameMaster, gameMasterAvailable, judgeDueBills, resetGameMasterAvailability } from './game-master-client';

const loop = new GameLoop();
const respond = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const gmFetch = (available: boolean, answer: (body: { task: string }) => Promise<Response>) =>
  vi.fn((_url: string, init?: RequestInit) => (init?.method === 'GET' ? respond(200, { available }) : answer(JSON.parse(String(init?.body))))) as unknown as typeof fetch & ReturnType<typeof vi.fn>;

describe('calling the Game Master', () => {
  beforeEach(() => resetGameMasterAvailability());
  afterEach(() => vi.restoreAllMocks());

  it('asks the server once per session whether a model is configured', async () => {
    const fetcher = gmFetch(false, () => respond(500, {}));
    expect(await checkGameMaster(fetcher)).toBe(false);
    expect(await checkGameMaster(fetcher)).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(gameMasterAvailable()).toBe(false);
    // A failed check is not remembered.
    resetGameMasterAvailability();
    const broken = vi.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
    expect(await checkGameMaster(broken)).toBe(false);
    expect(gameMasterAvailable()).toBe(true);
  });

  it('falls back to the keyword search when the answer cannot be read', async () => {
    const answer = await askGameMaster(governmentState(4, 4), 'Ich möchte den Mindestlohn auf 15 Euro anheben', gmFetch(true, () => respond(200, { ok: false, error: 'unreadable' })));
    expect(answer).toMatchObject({ source: 'local', fallback: 'die Antwort der KI war nicht lesbar', provenance: { model: 'local' } });
    expect(answer.reading.moves[0]).toMatchObject({ kind: 'bill', changes: [{ institution: 'minimum_wage', value: 15 }] });
  });

  it('judges the red lines due before the month ends and records the answers', async () => {
    const introduced = loop.introduceBill(governmentState(4, 4), { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 0.5 }] });
    const proposal = introduced.world!.proposals!.at(-1)!;
    const fetcher = gmFetch(true, body => respond(200, { ok: true, judgements: [{ actor: 'CDU', line: 'Keine Wiedereinführung der Vermögensteuer', factor: 0.4, reason: 'Befristet.' }], provenance: { model: 'stub', hash: '1' }, task: body.task }));
    const record = vi.fn();
    expect(await judgeDueBills(introduced.world!, record, undefined, fetcher)).toBe(1);
    expect(record).toHaveBeenCalledWith(proposal.id, [{ actor: 'CDU', line: 'Keine Wiedereinführung der Vermögensteuer', factor: 0.4, reason: 'Befristet.' }], expect.any(Object), { model: 'stub', hash: '1' });
    // Without a model nothing is asked.
    resetGameMasterAvailability();
    const none = gmFetch(false, () => respond(503, {}));
    expect(await judgeDueBills(introduced.world!, record, undefined, none)).toBe(0);
    expect((none as unknown as ReturnType<typeof vi.fn>).mock.calls.filter(call => (call[1] as RequestInit | undefined)?.method === 'POST')).toEqual([]);
  });
});
