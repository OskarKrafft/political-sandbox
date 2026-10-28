import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { governmentState } from './game-engine/test-helpers';
import { GameLoop } from './game-engine/GameLoop';
import { askGameMaster, checkGameMaster, decidePersons, gameMasterAvailable, judgeDueBills, lastModelFailure, narrate, resetGameMasterAvailability, testModelConnection } from './game-master-client';
import { useAiSettings } from './store/aiSettings';
import { personsRequest } from './game-engine/game-master';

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
    expect(answer).toMatchObject({ source: 'local', fallback: 'Die Antwort der KI war nicht lesbar.', provenance: { model: 'local' } });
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

  it('lets the model decide what persons do, records it, and the next month applies it', async () => {
    const introduced = loop.introduceBill(governmentState(4, 4), { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] });
    const proposal = introduced.world!.proposals!.at(-1)!;
    const motion = personsRequest(introduced.world!)!.partyOptions.LINKE.find(option => option.action.kind === 'bill')!;
    const fetcher = gmFetch(true, body => respond(200, body.task === 'persons' ? {
      ok: true, choices: [{ person: 'csu-soeder', ref: `statement:${proposal.id}:against`, reason: 'Nicht mit Bayern.' }],
      convictions: { 'talent-hartwig': { climate_energy: 0.1 } }, parties: [{ party: 'LINKE', ref: motion.ref, reason: 'Für die Mieterinnen.' }], provenance: { model: 'stub', hash: '2' },
    } : { ok: false }));
    let state = introduced;
    const record = vi.fn((choices, convictions, provenance, parties) => { state = loop.recordPersons(state, choices, convictions, provenance, parties); });
    expect(await decidePersons(introduced.world!, record, fetcher)).toBe(2);
    expect(record).toHaveBeenCalledWith(
      [{ person: 'csu-soeder', action: { kind: 'statement', proposal: proposal.id, stance: 'against' }, reason: 'Nicht mit Bayern.' }], { 'talent-hartwig': { climate_energy: 0.1 } }, { model: 'stub', hash: '2' },
      [{ party: 'LINKE', action: motion.action, reason: 'Für die Mieterinnen.' }],
    );
    const next = loop.advanceRound(state);
    expect(next.world!.proposals!.find(entry => entry.id === proposal.id)!.voices!.map(voice => voice.person)).toEqual(['csu-soeder']);
    expect(next.world!.people!.persons['talent-hartwig'].convictions).toEqual({ climate_energy: 0.1 });
    expect(next.world!.log.some(entry => entry.kind === 'decision' && entry.description.includes('„Nicht mit Bayern.“'))).toBe(true);
    // The model's choice for the parties: only the Left acts, with its reason.
    const acts = next.world!.log.flatMap(entry => (entry.kind === 'decision' && entry.id.startsWith('party:') ? [entry] : []));
    expect(acts.map(entry => entry.actor)).toEqual(['LINKE']);
    expect(acts[0].description).toContain('„Für die Mieterinnen.“');

    // Without a model nothing is asked and the rules choose.
    resetGameMasterAvailability();
    const none = gmFetch(false, () => respond(503, {}));
    expect(await decidePersons(introduced.world!, record, none)).toBeNull();
    expect((none as unknown as ReturnType<typeof vi.fn>).mock.calls.filter(call => (call[1] as RequestInit | undefined)?.method === 'POST')).toEqual([]);
    expect(record).toHaveBeenCalledTimes(1);
  });
});

describe('the AI connection test (owner, October 14: "make sure this is an AI-centric game")', () => {
  it('reports what works and what failed, and remembers the last failure for the status line', async () => {
    resetGameMasterAvailability();
    const ok = vi.fn(() => respond(200, { available: true, ok: true, model: 'gpt-5-mini', ms: 1800 })) as unknown as typeof fetch;
    expect(await testModelConnection(ok)).toMatchObject({ ok: true, model: 'gpt-5-mini' });
    expect(lastModelFailure()).toBeNull();
    const rejected = vi.fn(() => respond(200, { available: true, ok: false, error: 'auth', message: 'Der API-Schlüssel wurde abgelehnt.' })) as unknown as typeof fetch;
    expect(await testModelConnection(rejected)).toMatchObject({ ok: false, error: 'auth' });
    expect(lastModelFailure()).toBe('Der API-Schlüssel wurde abgelehnt.');
    // A failed reading says why, in the player's words.
    resetGameMasterAvailability();
    const timedOut = gmFetch(true, () => respond(504, { error: 'timeout', message: 'Die KI hat zu lange gebraucht und wurde abgebrochen.' }));
    const answer = await askGameMaster(governmentState(4, 4), 'Ich möchte eine Vermögensteuer', timedOut);
    expect(answer).toMatchObject({ source: 'local', fallback: 'Die KI hat zu lange gebraucht und wurde abgebrochen.' });
  });
});

describe('the AI settings travel with every request (owner, October 28)', () => {
  afterEach(() => { useAiSettings.getState().reset(); });

  it('sends the Game Master its model, effort and waiting time, the narrator its own, and tests the chosen model', async () => {
    resetGameMasterAvailability();
    useAiSettings.getState().setRole('gm', { model: 'gpt-5', effort: 'high' });
    useAiSettings.getState().setRole('narrator', { model: 'gpt-4.1', effort: 'high' });
    useAiSettings.getState().setWaitMinutes(10);
    const bodies: Record<string, unknown>[] = [];
    const fetcher = gmFetch(true, body => { bodies.push(body as Record<string, unknown>); return respond(200, { ok: false, error: 'unreadable' }); });
    await askGameMaster(governmentState(4, 4), 'Ich möchte eine Vermögensteuer', fetcher);
    expect(bodies[0]).toMatchObject({ task: 'interpret', model: 'gpt-5', effort: 'high', timeoutMs: 600_000 });
    await narrate({ occasion: 'month', month: 'März 2025', facts: ['Der Haushalt fehlt.'], standing: 'Regierung' }, fetcher);
    // A model that does not think gets no effort.
    expect(bodies[1]).toMatchObject({ task: 'narrate', model: 'gpt-4.1', timeoutMs: 600_000 });
    expect(bodies[1].effort).toBeUndefined();
    const check = vi.fn(() => respond(200, { available: true, ok: true, model: 'gpt-5', ms: 900 })) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
    await testModelConnection(check, 'gm');
    expect(String(check.mock.calls[0][0])).toBe('/api/game-master?check=1&model=gpt-5&effort=high&timeoutMs=600000');
  });
});
