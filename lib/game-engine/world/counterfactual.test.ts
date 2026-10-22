// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from '@/lib/types/game-state';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { dilemmaFor } from '@/lib/game-data/campaign-events';
import { GameLoop } from '../GameLoop';
import { getAvailableCards } from '../action-availability';
import { governmentState } from '../test-helpers';
import { setAssumption } from './engine';
import { assumptionAlternatives, assumptionImpact, canReplay, rebuildWorld } from './counterfactual';

const loop = new GameLoop();

/** Twenty months with cards, situation choices and one assumption change by the player. */
function playedGame(): GameState {
  let state = loop.advanceRound(governmentState(1, 11));
  for (let month = 0; month < 20 && !state.campaign.result; month++) {
    const pending = state.campaign.pendingDilemma;
    if (pending) {
      state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world)!.choices[0].id);
      continue;
    }
    // Once, from the seventh month on (a situation may take the month itself).
    if (month >= 6 && state.world!.assumptions.retrospective_voting.current !== 'strong') state = { ...state, world: setAssumption(state.world!, 'retrospective_voting', 'strong') };
    const card = getAvailableCards(state, month % 2 ? 'economy' : 'government').find(candidate => candidate.execution.kind === 'immediate');
    if (card) state = loop.resolveAction({ ...state, hand: [card] }, card);
    state = loop.advanceRound(state);
  }
  return state;
}

describe('replay from the log', () => {
  const state = playedGame();
  const world = state.world!;

  it('logs the player\'s assumption change as an input', () => {
    expect(world.log.filter(entry => entry.kind === 'assumption')).toEqual([
      expect.objectContaining({ assumption: 'retrospective_voting', option: 'strong' }),
    ]);
    expect(world.meta.start).toBeDefined();
  });

  it('rebuilds the exact world from its start and logged inputs, without asking anyone again (L9)', () => {
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.meta.round).toBe(world.meta.round);
    expect(rebuilt.meta.rng).toBe(world.meta.rng);
    expect(rebuilt.variables).toEqual(world.variables);
    expect(rebuilt.institutions).toEqual(world.institutions);
    expect(rebuilt.assumptions).toEqual(world.assumptions);
    expect(rebuilt.actors).toEqual(world.actors);
    expect(rebuilt.narratives).toEqual(world.narratives);
    expect(rebuilt.log).toEqual(world.log);
  });

  it('replays the game under another assumption and shows the difference it made (L8)', () => {
    const metric = `poll.${world.meta.player}`;
    const none = assumptionImpact(world, SCENARIO_2025, { id: 'cost_of_ruling', option: 'none' }, [metric])!;
    const strong = assumptionImpact(world, SCENARIO_2025, { id: 'cost_of_ruling', option: 'strong' }, [metric])!;
    // Without a cost of ruling the governing SPD keeps more support; with a strong one, less.
    expect(none.deltas[metric]).toBeGreaterThan(0);
    expect(strong.deltas[metric]).toBeLessThan(0);
    expect(none).toMatchObject({ question: world.assumptions.cost_of_ruling.question, optionLabel: 'Nein' });
    // Holding an assumption the player changed mid-game at its old setting is a different history.
    const weak = assumptionImpact(world, SCENARIO_2025, { id: 'retrospective_voting', option: 'medium' }, [metric])!;
    expect(weak.deltas[metric]).not.toBe(0);
  });

  it('offers every option the game did not have throughout, and needs a recorded start', () => {
    const alternatives = assumptionAlternatives(world);
    expect(alternatives).toContainEqual({ id: 'cost_of_ruling', option: 'none' });
    expect(alternatives).not.toContainEqual({ id: 'cost_of_ruling', option: world.assumptions.cost_of_ruling.current });
    expect(alternatives).toContainEqual({ id: 'retrospective_voting', option: 'strong' });
    const { start: _start, ...meta } = world.meta;
    void _start;
    expect(rebuildWorld({ ...world, meta }, SCENARIO_2025)).toBeNull();
    // A save from before the legislative process enacted changes at once: it cannot be replayed through procedures.
    const { procedures: _procedures, ...legacy } = world;
    void _procedures;
    expect(canReplay(legacy, SCENARIO_2025)).toBe(false);
    expect(rebuildWorld(legacy, SCENARIO_2025)).toBeNull();
    const { fiscal: _fiscal, ...noBudget } = world;
    void _fiscal;
    expect(canReplay(noBudget, SCENARIO_2025)).toBe(false);
    expect(canReplay(world, SCENARIO_2025)).toBe(true);
  });
});
