import type { GameState } from '../types/game-state';

export class GameLoop {
  /**
   * Advances the game state to the next round (month).
   * Pure function — returns a new state object.
   */
  advanceRound(state: GameState): GameState {
    const nextMonth = state.round.month === 12 ? 1 : state.round.month + 1;
    const nextYear = state.round.month === 12 ? state.round.year + 1 : state.round.year;

    return {
      ...state,
      round: {
        number: state.round.number + 1,
        month: nextMonth,
        year: nextYear,
      },
      actionPlayed: false, // Reset action for new round
    };
  }
}
