import { describe, it, expect, beforeEach, vi } from 'vitest';
import { migratePersistedState, useGameStore } from './gameStore';
import { createInitialState } from '../game-engine/GameState';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import type { CoalitionAgreement, CoalitionState } from '@/lib/types/game-state';

// Mock persist middleware to behave like a simple store
vi.mock('zustand/middleware', () => ({
    persist: <T,>(config: T): T => config,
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

    it('should persist the formed government', () => {
        const coalition: CoalitionState = {
            isActive: true,
            partners: ['SPD', 'CDU'],
            leadingParty: 'CDU',
            playerRole: 'vice-chancellor',
            ministryAllocation: {},
            stability: 70,
        };
        const agreement: CoalitionAgreement = {
            id: 'agreement-test',
            parties: ['SPD', 'CDU'],
            signedAt: { number: 1, month: 2, year: 2025 },
            policyPriorities: {
                wirtschaft_arbeit_finanzen: { level: 'medium', owningParty: 'CDU' },
                klima_umwelt_infrastruktur: { level: 'medium', owningParty: 'SPD' },
                staat_gesellschaft_recht: { level: 'medium', owningParty: 'CDU' },
                bildung_zukunft_innovation: { level: 'medium', owningParty: 'SPD' },
                aussen_europa_verteidigung: { level: 'medium', owningParty: 'CDU' },
            },
            ministryAllocation: {},
            negotiationRounds: 1,
            stabilityAtSigning: 70,
        };
        const cabinet = [{ ministry: 'Finanzen' as const, politicianId: 'spd-test', party: 'SPD' as const, chemistry: 75 }];
        useGameStore.getState().formGovernment(coalition, agreement, cabinet);
        expect(useGameStore.getState().state.coalition).toEqual(coalition);
        expect(useGameStore.getState().state.agreement).toEqual(agreement);
        expect(useGameStore.getState().state.cabinet).toEqual(cabinet);
    });

    it('should set hand', () => {
        const hand = [ACTION_DECKS.party[0]];
        useGameStore.getState().setHand(hand);
        expect(useGameStore.getState().state.hand).toEqual(hand);
    });

    it('should advance round', () => {
        const initialRound = useGameStore.getState().state.round.number;
        useGameStore.getState().advanceRound();
        const newRound = useGameStore.getState().state.round.number;
        expect(newRound).toBe(initialRound + 1);
    });

    it('should stop advancing after the final round', () => {
        useGameStore.setState({
            state: {
                ...createInitialState(),
                round: { number: 55, month: 9, year: 2029 },
            },
        });

        useGameStore.getState().advanceRound();

        expect(useGameStore.getState().state.round.number).toBe(55);
    });

    it('should add new canonical defaults to an older persisted state', () => {
        const migrated = migratePersistedState({
            state: { gameStarted: true },
        });

        expect(migrated.state.gameStarted).toBe(true);
        expect(migrated.state.discardedActionIds).toEqual([]);
        expect(migrated.state.polls.SPD).toBe(19);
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

    it('should resolve a card and advance the round atomically', () => {
        const action = ACTION_DECKS.government[0];
        useGameStore.getState().setHand([action]);

        useGameStore.getState().playAction(action);

        const state = useGameStore.getState().state;
        expect(state.round.number).toBe(2);
        expect(state.publicApproval).toBe(42);
        expect(state.hand).toHaveLength(0);
        expect(state.events[0].sourceActionId).toBe(action.id);
        expect(state.actionPlayed).toBe(false);
    });
});
