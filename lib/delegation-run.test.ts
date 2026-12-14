// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from './types/game-state';
import { GameLoop } from './game-engine/GameLoop';
import { goalSuggestions, setGoals } from './game-engine/goals';
import { governmentState } from './game-engine/test-helpers';
import { adviserMoves, delegate } from './game-engine/delegation';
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
    // From the second month, so that nothing else asks to stop first: since the world outside arrived (December 14) the advisers'
    // housing bill from the first month fails in the coalition committee, and a failed bill hands back before the player's stop.
    const start = withGoals(governmentState(2, 42));
    const { io, now } = game(start, 1);
    const summary = await runDelegation(io, 6, { bills: true });
    expect(summary.months).toHaveLength(1);
    expect(summary.stop).toEqual(STOPPED_BY_PLAYER);
    expect(now().round.number).toBe(start.round.number + 1);
  }, 30_000);

  it('reaches the same world when the advisers compute elsewhere (a worker gets a copy of the game)', async () => {
    const start = withGoals(governmentState(1, 42));
    const { io, now } = game(start);
    let asked = 0;
    // What a worker does: a structured copy in, the engine's answer out, after a while.
    io.moves = async (state, policy) => {
      asked++;
      await new Promise(resolve => setTimeout(resolve, 1));
      const answer = adviserMoves(structuredClone(state), policy);
      return answer.moves.length ? answer : { state, moves: [] };
    };
    const summary = await runDelegation(io, 4, { bills: true });
    const engine = delegate(start, 4, { bills: true });
    expect(JSON.stringify(now().world)).toBe(JSON.stringify(engine.state.world));
    expect(summary).toEqual(engine.digest);
    expect(asked).toBe(summary.months.length);
  }, 30_000);

  it('decides on the game as it is now when something landed while the advisers computed', async () => {
    const start = withGoals(governmentState(1, 42));
    const { io } = game(start);
    const landed: GameState[] = [];
    const inner = io.state;
    let current: GameState | null = null;
    io.state = () => current ?? inner();
    io.adopt = state => { current = state; };
    io.advance = () => { current = loop.advanceRound(io.state()); };
    io.moves = async (state, policy) => {
      // An answer arrives meanwhile (here: the same game as a new object, as a store update makes it).
      const changed = { ...state };
      landed.push(changed);
      current = changed;
      return adviserMoves(state, policy);
    };
    await runDelegation(io, 1, { bills: true });
    expect(landed).toHaveLength(1);
    const expected = adviserMoves(landed[0], { bills: true }).state;
    expect(JSON.stringify(loop.advanceRound(expected).world)).toBe(JSON.stringify(io.state().world));
  }, 30_000);
});
