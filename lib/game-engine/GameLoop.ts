
import { GameState } from './GameState';

export class GameLoop {
    /**
     * Advances the game state to the next round (month).
     * This is a pure function that returns a new state object.
     */
    advanceRound(state: GameState): GameState {
        const nextMonth = state.round.month === 12 ? 1 : state.round.month + 1;
        const nextYear = state.round.month === 12 ? state.round.year + 1 : state.round.year;

        return {
            ...state,
            round: {
                number: state.round.number + 1,
                month: nextMonth,
                year: nextYear
            },
            resources: {
                ...state.resources,
                // Reset actions to specific amount (e.g. 3) each round
                actions: 3,
                // Budget and others persist for now (or change via events)
            }
        };
    }
}
