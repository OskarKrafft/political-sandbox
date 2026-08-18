
import { describe, it, expect } from 'vitest';
import { GameLoop } from './GameLoop';
import { createInitialState } from './GameState';

describe('GameLoop', () => {
    const gameLoop = new GameLoop();

    it('should advance month and round number', () => {
        const initialState = createInitialState();
        // Start: Feb 2025 (Round 1)

        const nextState = gameLoop.advanceRound(initialState);

        expect(nextState.round.number).toBe(2);
        expect(nextState.round.month).toBe(3);
        expect(nextState.round.year).toBe(2025);
    });

    it('should rollover year after December', () => {
        const state = createInitialState();
        state.round.month = 12;
        state.round.year = 2025;

        const nextState = gameLoop.advanceRound(state);

        expect(nextState.round.month).toBe(1);
        expect(nextState.round.year).toBe(2026);
    });

    it('should reset actionPlayed to false each round', () => {
        const state = createInitialState();
        state.actionPlayed = true; // Used action this round

        const nextState = gameLoop.advanceRound(state);

        expect(nextState.actionPlayed).toBe(false);
    });
});
