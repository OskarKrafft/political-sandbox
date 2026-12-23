import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { OPENING_IDEAS } from '../game-data/opening-ideas';
import { beginIdea, dailyStart, exampleAnswer, exampleStart, type IdeaAnswer } from '../game-engine/idea-start';
import { dailyChallenge } from '../game-engine/daily';
import { quickGovernment, quickGovernmentDeal } from '../game-engine/quick-start';
import { adoptBargainSearches } from '../game-engine/bargains';
import { bestBoard, offersFor, talksFor } from '../game-engine/majority';
import { dailyBestSteps, handleEngineRequest } from './engine-handler';
import { governmentState } from '../game-engine/test-helpers';
import { goalSuggestions, setGoals } from '../game-engine/goals';
import { assess, knownCardForecasts } from '../game-engine/insights';
import { debateForecasts } from '../game-data/opposition-cards';
import { GameLoop } from '../game-engine/GameLoop';
import { createInitialState } from '../game-engine/GameState';
import { openingState } from '../game-engine/government';

describe('the engine worker answers what the screen would compute', () => {
  it('prepares the start page\'s example as the tap would, with the deal it was negotiated with (December 23, 2026)', () => {
    const [idea] = OPENING_IDEAS;
    const answer = handleEngineRequest({ id: 3, kind: 'example', seed: 42, text: idea.text, changes: idea.changes });
    if (!answer.ok || answer.kind !== 'example') throw new Error(JSON.stringify(answer));
    expect(answer.id).toBe(3);
    expect(JSON.stringify(answer.value.start)).toBe(JSON.stringify(exampleStart(42, idea.text, idea.changes)));
    expect(answer.value.deal).toEqual(quickGovernmentDeal());
    // The searches behind the builder's offers come along: on the copy they give the offers a fresh search gives.
    const start = structuredClone(answer.value.start);
    if (start.kind !== 'run') throw new Error('the example has a rule');
    expect(answer.value.searches.length).toBeGreaterThan(0);
    adoptBargainSearches(start.run.state.world!, structuredClone(answer.value.searches));
    const fresh = exampleStart(42, idea.text, idea.changes);
    if (fresh.kind !== 'run') throw new Error('the example has a rule');
    expect(JSON.stringify(offersFor(start.run.state.world!, start.run.changes))).toBe(JSON.stringify(offersFor(fresh.run.state.world!, fresh.run.changes)));
    // What its builder judges before the first frame comes along too: the offers, the boards, the package that carries.
    const builder = answer.value.builder!;
    expect(JSON.stringify(builder.offers)).toBe(JSON.stringify(offersFor(fresh.run.state.world!, fresh.run.changes)));
    expect(builder.boards.map(([key]) => key)).toContain('1||');
    expect('carrier' in builder).toBe(true);
    // The government it started on comes along, as it was before the example was read into it: the player's own words
    // are read against it.
    expect(JSON.stringify(answer.value.government)).toBe(JSON.stringify(quickGovernment(42)));
  });

  it('starts the player\'s own idea once it is read, as the screen would, with its builder\'s first frame (December 23, 2026)', () => {
    const text = 'Mindestlohn auf 15 Euro erhöhen';
    // The words as the Game Master read them (here the keyword search's reading, marked as the model's: no example's rule
    // stands in), and as the keyword search read them after the model failed.
    const read = exampleAnswer(quickGovernment(42), text);
    const answers: IdeaAnswer[] = [{ ...read, source: 'model' }, { ...read, fallback: 'Die KI hat nicht geantwortet.' }];
    for (const [index, said] of answers.entries()) {
      const answer = handleEngineRequest({ id: 10 + index, kind: 'idea', seed: 42, text, answer: said });
      if (!answer.ok || answer.kind !== 'idea') throw new Error(JSON.stringify(answer));
      const fresh = beginIdea(quickGovernment(42), text, said);
      if (fresh.kind !== 'run') throw new Error('the minimum wage has a rule');
      expect(JSON.stringify(answer.value.start)).toBe(JSON.stringify(fresh));
      expect(answer.value.deal).toEqual(quickGovernmentDeal());
      expect(answer.value.searches.length).toBeGreaterThan(0);
      // The builder's offers and boards come along; the package that carries it is searched by the builder while the
      // player reads, so that the builder opens at once.
      const builder = answer.value.builder!;
      expect(JSON.stringify(builder.offers)).toBe(JSON.stringify(offersFor(fresh.run.state.world!, fresh.run.changes)));
      expect(builder.boards.map(([key]) => key)).toContain('1||');
      expect('carrier' in builder).toBe(false);
    }
    // Words the world has no rule for: the start says so, with the world the rule smith drafts on.
    const unruled = 'Mehr Bänke im Stadtpark aufstellen';
    const none: IdeaAnswer = { ...exampleAnswer(quickGovernment(42), unruled), source: 'model' };
    const answer = handleEngineRequest({ id: 12, kind: 'idea', seed: 42, text: unruled, answer: none });
    if (!answer.ok || answer.kind !== 'idea') throw new Error(JSON.stringify(answer));
    expect(answer.value.start.kind).toBe('unruled');
    expect(JSON.stringify(answer.value.start)).toBe(JSON.stringify(beginIdea(quickGovernment(42), unruled, none)));
    expect(answer.value).toMatchObject({ builder: null, searches: [] });
  });

  it('prepares the day\'s challenge as the tap would, with the searches behind its offers (December 23, 2026)', () => {
    const answer = handleEngineRequest({ id: 5, kind: 'daily', number: 7 });
    if (!answer.ok || answer.kind !== 'daily') throw new Error(JSON.stringify(answer));
    expect(JSON.stringify(answer.value.run)).toBe(JSON.stringify(dailyStart(dailyChallenge(7))));
    expect(answer.value.deal).toEqual(quickGovernmentDeal());
    const run = structuredClone(answer.value.run);
    expect(answer.value.searches.length).toBeGreaterThan(0);
    adoptBargainSearches(run.state.world!, structuredClone(answer.value.searches));
    const fresh = dailyStart(dailyChallenge(7));
    expect(JSON.stringify(offersFor(run.state.world!, run.changes))).toBe(JSON.stringify(offersFor(fresh.state.world!, fresh.changes)));
    // The day's builder gets its boards, and no carrying package: the puzzle keeps its answer.
    expect(answer.value.builder?.boards.length).toBeGreaterThan(1);
    expect(answer.value.builder && 'carrier' in answer.value.builder).toBe(false);
  });

  it('searches the day\'s best package as the builder would, in steps the worker runs in slices (December 23, 2026)', () => {
    const fresh = dailyStart(dailyChallenge(1));
    const world = fresh.state.world!;
    const best = bestBoard(world, fresh.changes, offersFor(world, fresh.changes), talksFor(world, fresh.changes));
    const answer = handleEngineRequest({ id: 6, kind: 'dailyBest', number: 1 });
    if (!answer.ok || answer.kind !== 'dailyBest') throw new Error(JSON.stringify(answer));
    expect(answer.value).not.toBeNull();
    expect(JSON.stringify(answer.value)).toBe(JSON.stringify(best));
    // The worker's slices: many small steps, the same answer.
    const steps = dailyBestSteps({ id: 7, kind: 'dailyBest', number: 1 });
    let count = 0;
    for (let next = steps.next(); ; next = steps.next(), count++) {
      if (next.done) { expect(next.value).toEqual({ ...answer, id: 7 }); break; }
    }
    expect(count).toBeGreaterThan(10);
    // A day the pool does not know: a failure to answer, not a thrown error in the worker.
    expect(handleEngineRequest({ id: 8, kind: 'dailyBest', number: Number.NaN })).toMatchObject({ id: 8, ok: false });
  });

  it('makes the assessment\'s forecasts as the screen would, and hands them over (December 23, 2026)', () => {
    const state = governmentState(2, 42);
    const goals = { ...state, world: setGoals(state.world!, goalSuggestions(state.world!).slice(0, 4), state.round.number) };
    const answer = handleEngineRequest({ id: 9, kind: 'insights', state: structuredClone(goals) });
    if (!answer.ok || answer.kind !== 'insights') throw new Error(JSON.stringify(answer));
    const fresh = structuredClone(goals);
    expect(JSON.stringify(answer.value.items)).toBe(JSON.stringify(assess(fresh, { compute: true }).items));
    expect(answer.value.forecasts.length).toBeGreaterThan(0);
    expect(answer.value.forecasts).toEqual(knownCardForecasts(fresh.world!));
  }, 60_000);

  it('forecasts each topic an Aktuelle Stunde may take as the screen would (December 23, 2026)', () => {
    const state = new GameLoop().formOpposition(openingState(createInitialState(), 'GRUNE', 42));
    const answer = handleEngineRequest({ id: 11, kind: 'debate', state: structuredClone(state) });
    if (!answer.ok || answer.kind !== 'debate') throw new Error(JSON.stringify(answer));
    expect(answer.value).toEqual(debateForecasts(state.world!));
    expect(answer.value).toHaveLength(3);
    const governing = governmentState(4, 4);
    expect(handleEngineRequest({ id: 12, kind: 'debate', state: governing })).toMatchObject({ ok: true, value: [] });
  });

  it('answers a failure instead of throwing, so the screen computes it itself', () => {
    const answer = handleEngineRequest({ id: 4, kind: 'recommendations', state: null as unknown as GameState, limit: 1 });
    expect(answer).toMatchObject({ id: 4, ok: false });
  });
});
