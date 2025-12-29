import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useGameStore } from './gameStore';
import { createInitialState } from '../game-engine/GameState';

// Mock persist middleware to behave like a simple store
vi.mock('zustand/middleware', () => ({
    persist: (config: any) => (set: any, get: any, api: any) => config(set, get, api),
}));

describe('GameStore', () => {
    beforeEach(() => {
        // Reset store before each test
        const initialState = createInitialState();
        useGameStore.setState({ state: initialState });
    });

    it('should initialize with default state', () => {
        const state = useGameStore.getState().state;
        expect(state.gameStarted).toBe(false);
        expect(state.round.number).toBe(1);
    });

    it('should start game', () => {
        useGameStore.getState().startGame();
        expect(useGameStore.getState().state.gameStarted).toBe(true);
    });

    it('should set coalition', () => {
        const coalition: any = { isActive: true, partners: ['SPD', 'CDU'] }; // minimal mock
        useGameStore.getState().setCoalition(coalition);
        expect(useGameStore.getState().state.coalition).toEqual(coalition);
    });

    it('should set hand', () => {
        const hand: any[] = [{ id: 'card-1' }];
        useGameStore.getState().setHand(hand);
        expect(useGameStore.getState().state.hand).toEqual(hand);
    });

    it('should set debug resource', () => {
        useGameStore.getState().debugSetResource('politicalCapital', 99);
        expect(useGameStore.getState().state.resources.politicalCapital).toBe(99);
    });

    it('should advance round', () => {
        const initialRound = useGameStore.getState().state.round.number;
        useGameStore.getState().advanceRound();
        const newRound = useGameStore.getState().state.round.number;
        expect(newRound).toBe(initialRound + 1);
    });

    it('should skip to dashboard (dev helper)', () => {
        useGameStore.getState().devSkipToDashboard();
        const state = useGameStore.getState().state;
        expect(state.gameStarted).toBe(true);
        expect(state.coalition?.isActive).toBe(true);
    });

    it('should reset game', () => {
        useGameStore.getState().startGame();
        useGameStore.getState().resetGame();
        expect(useGameStore.getState().state.gameStarted).toBe(false);
    });
});
