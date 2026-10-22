import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameState } from './types/game-state';
import type { GmPersonsRequest } from './modules/game-master';
import { governmentState } from './game-engine/test-helpers';
import { GameLoop } from './game-engine/GameLoop';
import { monthReport } from './game-engine/briefing';
import { askedThisMonth, offerKey, personsRequest } from './game-engine/game-master';
import { loggedPersons } from './game-engine/world/gm-records';
import { limitOf, personsLimits } from './game-engine/world/persons';
import { dilemmaFor } from './game-data/campaign-events';
import { billBlockReason } from './game-engine/bills';
import { rebuildWorld } from './game-engine/world/counterfactual';
import { SCENARIO_2025 } from './game-data/scenario-2025';
import { decidePersons, resetGameMasterAvailability } from './game-master-client';
import { GameMasterMonth } from './game-master-month';

const loop = new GameLoop();
const WEALTH_TAX = { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] };
const respond = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
type Body = { task: string; crossings?: { actor: string; line: string }[] } & Omit<Partial<GmPersonsRequest>, 'task'>;

/** A stub Game Master: the first person and the first party with a motive above zero take their first such option; on red lines it abstains. */
function stubGm(options: { fail?: () => boolean } = {}) {
  const bodies: Body[] = [];
  const fetcher = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method === 'GET') return respond(200, { available: true });
    const body = JSON.parse(String(init?.body)) as Body;
    bodies.push(body);
    if (options.fail?.()) return respond(502, { error: 'model_failed' });
    if (body.task === 'persons') {
      const person = (body.persons ?? []).find(entry => entry.options.some(option => option.motive > 0));
      const option = person?.options.find(entry => entry.motive > 0);
      const party = (body.parties ?? []).find(entry => entry.options.some(candidate => candidate.motive > 0));
      const act = party?.options.find(entry => entry.motive > 0);
      return respond(200, {
        ok: true, choices: person && option ? [{ person: person.id, ref: option.ref, reason: 'Jetzt ist der Moment.' }] : [], convictions: {},
        parties: party && act ? [{ party: party.id, ref: act.ref, reason: 'Farbe bekennen.' }] : [],
        provenance: { model: 'stub', effort: 'low', hash: String(bodies.length) },
      });
    }
    return respond(200, { ok: true, judgements: [], provenance: { model: 'stub', hash: 'j' } });
  }) as unknown as typeof fetch;
  return { fetcher, bodies, persons: () => bodies.filter(body => body.task === 'persons'), judges: () => bodies.filter(body => body.task === 'judge') };
}

/** A game whose store is a variable: the coordinator reads the latest state, the recorders write to it. */
function game(start: GameState, fetcher: typeof fetch) {
  const holder = { state: start };
  const month = new GameMasterMonth(() => holder.state.world, {
    recordJudgements: (...args) => { holder.state = loop.recordJudgements(holder.state, ...args); },
    recordPersons: (...args) => { holder.state = loop.recordPersons(holder.state, ...args); },
  }, undefined, fetcher);
  return { holder, month };
}

describe('the Game Master keeps pace with the move (pillar 10)', () => {
  beforeEach(() => resetGameMasterAvailability());
  afterEach(() => vi.restoreAllMocks());

  it('asks when the month opens, and again only for what the move opened, naming what is already decided', async () => {
    const gm = stubGm();
    const { holder, month } = game(governmentState(4, 4), gm.fetcher);
    month.sync();
    await month.settle();
    expect(gm.persons()).toHaveLength(1);
    const first = gm.persons()[0];
    // Nothing is pending yet: only the parties have options, and one of them acts.
    const opening = loggedPersons(holder.state.world!, holder.state.world!.meta.round)!;
    expect(opening.choices).toEqual([]);
    expect(opening.parties).toHaveLength(1);
    const actingParty = opening.parties![0].party;

    // Nothing changed: nothing is asked again.
    month.sync();
    await month.settle();
    expect(gm.persons()).toHaveLength(1);

    // The player introduces a wealth tax: only the new options are asked about, without the party that already acted.
    holder.state = loop.introduceBill(holder.state, WEALTH_TAX);
    const proposal = holder.state.world!.proposals!.at(-1)!;
    month.sync();
    await month.settle();
    expect(gm.persons()).toHaveLength(2);
    const followUp = gm.persons()[1];
    const keys = (body: Body) => [...(body.persons ?? []), ...(body.parties ?? [])].flatMap(entry => entry.options.map(option => offerKey(entry.id, option.ref)));
    const offeredBefore = new Set(keys(first));
    expect(keys(followUp).length).toBeGreaterThan(0);
    expect(keys(followUp).filter(key => offeredBefore.has(key))).toEqual([]);
    expect(followUp.persons!.every(person => person.options.every(option => option.ref.includes(proposal.id)))).toBe(true);
    expect((followUp.parties ?? []).map(party => party.id)).not.toContain(actingParty);
    expect(followUp.earlier).toEqual([expect.stringContaining(holder.state.world!.actors[actingParty].displayName)]);
    // The limits are what the month has left.
    expect(followUp.limits!.parties).toBe(Math.max(0, first.limits!.parties - 1));
    // A contested bill on the table makes room for more statements (disposition × situation).
    expect(followUp.limits!.statements).toBe(limitOf(personsLimits(holder.state.world!).statements));

    // The bill is decided next month: its red lines are judged once; the Game Master abstains and is not asked again for nothing.
    expect(gm.judges()).toHaveLength(1);
    month.sync();
    await month.settle();
    expect(gm.judges()).toHaveLength(1);

    // The month counts both answers, in the order they were logged, and says the Game Master decided.
    const entries = loggedPersons(holder.state.world!, holder.state.world!.meta.round)!;
    expect(entries.entries).toHaveLength(2);
    const next = loop.advanceRound(holder.state);
    const report = monthReport(next)!;
    if (report.persons.length) expect(report.personsBy).toBe('model');
    expect(next.world!.log.filter(entry => entry.kind === 'decision' && entry.id.startsWith('person:') && entry.description.includes('„Jetzt ist der Moment.“')).length)
      .toBe(entries.choices.length > 0 ? next.world!.log.filter(entry => entry.kind === 'decision' && entry.id.startsWith('person:')).length : 0);
  });

  it('drops an answer that arrives after the month has ended', async () => {
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const gm = stubGm();
    const slow = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== 'GET') await gate;
      return (gm.fetcher as unknown as (url: string, init?: RequestInit) => Promise<Response>)(url, init);
    }) as unknown as typeof fetch;
    const { holder, month } = game(governmentState(4, 4), slow);
    month.sync();
    expect(month.busy).toBe(true);
    holder.state = loop.advanceRound(holder.state);
    const round = holder.state.world!.meta.round;
    release();
    await month.settle();
    expect(holder.state.world!.log.filter(entry => entry.kind === 'persons' && entry.round === round - 1)).toEqual([]);
    expect(month.busy).toBe(false);
  });

  it('forgets a failed call, so the next attempt asks the same and the month is not left to a partial answer', async () => {
    let failing = true;
    const gm = stubGm({ fail: () => failing });
    const world = governmentState(4, 4).world!;
    const asked = askedThisMonth(world);
    expect(await decidePersons(world, vi.fn(), gm.fetcher, asked)).toBeNull();
    expect(asked).toMatchObject({ calls: 0, failures: 1 });
    expect(asked.offered.size).toBe(0);
    failing = false;
    const record = vi.fn();
    expect(await decidePersons(world, record, gm.fetcher, asked)).toBe(1);
    expect(gm.persons()[1].persons).toEqual(gm.persons()[0].persons);
    expect(asked.calls).toBe(1);
    expect(asked.offered.size).toBe([...gm.persons()[1].persons!, ...gm.persons()[1].parties!].reduce((sum, entry) => sum + entry.options.length, 0));
    // Without new options worth a call, a follow-up asks nothing.
    expect(personsRequest(world, asked)).toBeNull();
  });

  it('plays several months asked in the background; the log replays them exactly without a model', async () => {
    const gm = stubGm();
    const { holder, month } = game(governmentState(4, 8), gm.fetcher);
    const callsPerMonth: number[] = [];
    for (let index = 0; index < 6; index++) {
      const before = gm.persons().length;
      month.sync();
      await month.settle();
      // A political decision (the budget draft) comes first; the Game Master is asked again about what it changed.
      const pending = holder.state.campaign.pendingDilemma;
      if (pending) {
        holder.state = loop.resolveDilemma(holder.state, pending.instanceId, dilemmaFor(pending, holder.state.world!)!.choices[0].id);
        month.sync();
        await month.settle();
      }
      if (index === 0) {
        expect(billBlockReason(holder.state, WEALTH_TAX)).toBeNull();
        const introduced = loop.introduceBill(holder.state, WEALTH_TAX);
        holder.state = introduced;
        month.sync();
      }
      await month.settle();
      callsPerMonth.push(gm.persons().length - before);
      holder.state = loop.advanceRound(holder.state);
    }
    // One call when the month opens; a follow-up only where a move opened new options (the decision, the bill).
    expect(callsPerMonth.every(count => count >= 1 && count <= 3)).toBe(true);
    expect(callsPerMonth[0]).toBeGreaterThanOrEqual(2);
    const world = holder.state.world!;
    expect(world.log.filter(entry => entry.kind === 'persons').length).toBe(gm.persons().length);
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.variables).toEqual(world.variables);
    expect(rebuilt.people).toEqual(world.people);
    expect(rebuilt.proposals).toEqual(world.proposals);
  });
});
