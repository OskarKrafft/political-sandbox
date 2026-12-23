import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { OPENING_IDEAS } from '../game-data/opening-ideas';
import { exampleStart } from '../game-engine/idea-start';
import { quickGovernmentDeal } from '../game-engine/quick-start';
import { adoptBargainSearches } from '../game-engine/bargains';
import { offersFor } from '../game-engine/majority';
import { handleEngineRequest } from './engine-handler';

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
  });

  it('answers a failure instead of throwing, so the screen computes it itself', () => {
    const answer = handleEngineRequest({ id: 4, kind: 'recommendations', state: null as unknown as GameState, limit: 1 });
    expect(answer).toMatchObject({ id: 4, ok: false });
  });
});
