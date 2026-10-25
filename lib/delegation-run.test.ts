// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from './types/game-state';
import { GameLoop } from './game-engine/GameLoop';
import { goalSuggestions, setGoals } from './game-engine/goals';
import { governmentState } from './game-engine/test-helpers';
import { delegate } from './game-engine/delegation';
import { runDelegation, STOPPED_BY_PLAYER, type DelegationIo } from './delegation-run';

const loop = new GameLoop();
const withGoals = (state: GameState): GameState => ({ ...state, world: setGoals(state.world!, goalSuggestions(state.world!).slice(0, 3), state.round.number) });

/** A game as the store holds it: adopted and advanced in place, the Game Master's wait counted. */
function game(start: GameState, stopAfter = Infinity) {
  let current = start;
  const log = { settled: 0, adopted: 0, months: 0 };
  const io: DelegationIo = {
    state: () => current,
    adopt: state => { current = state; log.adopted++; },
    advance: () => { current = loop.advanceRound(current); },
    settle: async () => { log.settled++; },
    stopped: () => log.months >= stopAfter,
    onMonth: months => { log.months = months.length; },
  };
  return { io, log, now: () => current };
}

describe('delegation on the screen: month by month through the store, the Game Master in between', () => {
  it('reaches the world the engine\'s delegation reaches, waiting for the Game Master each month', async () => {
    const start = withGoals(governmentState(1, 42));
    const { io, log, now } = game(start);
    const summary = await runDelegation(io, 4, { bills: true });
    const engine = delegate(start, 4, { bills: true });
    expect(JSON.stringify(now().world)).toBe(JSON.stringify(engine.state.world));
    expect(summary).toEqual(engine.digest);
    expect(log.settled).toBe(summary.months.length);
    expect(log.adopted).toBeGreaterThan(0);
  }, 30_000);

  it('stops after the month under way when the player asks', async () => {
    const start = withGoals(governmentState(1, 42));
    const { io, now } = game(start, 1);
    const summary = await runDelegation(io, 6, { bills: true });
    expect(summary.months).toHaveLength(1);
    expect(summary.stop).toEqual(STOPPED_BY_PLAYER);
    expect(now().round.number).toBe(start.round.number + 1);
  }, 30_000);
});
