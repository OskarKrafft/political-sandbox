
import { describe, it, expect } from 'vitest';
import { GameLoop } from './GameLoop';
import { createInitialState } from './GameState';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';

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

    it('should record a poll snapshot when advancing the round', () => {
        const state = createInitialState();
        state.polls.SPD = 20.5;

        const nextState = gameLoop.advanceRound(state);

        expect(nextState.pollHistory).toHaveLength(2);
        expect(nextState.pollHistory[1]).toMatchObject({
            round: 2,
            date: '2025-03',
        });
        expect(nextState.pollHistory[1].results.SPD).toBe(20.5);
    });

    it('should resolve typed card effects and create an auditable event', () => {
        const state = createInitialState();
        const action = ACTION_DECKS.government[0];
        state.hand = [action];

        const resolvedState = gameLoop.resolveAction(state, action);

        expect(resolvedState).not.toBe(state);
        expect(resolvedState.publicApproval).toBe(42);
        expect(resolvedState.memberApproval).toBe(68);
        expect(resolvedState.factionApproval.jusos).toBe(74);
        expect(resolvedState.partyRelationships.CDU).toBe(47);
        expect(resolvedState.polls.SPD).toBe(19.8);
        expect(resolvedState.actionPlayed).toBe(true);
        expect(resolvedState.hand).toHaveLength(0);
        expect(resolvedState.discardedActionIds).toContain(action.id);
        expect(resolvedState.events[0]).toMatchObject({
            sourceActionId: action.id,
            round: 1,
        });
    });

    it('should not resolve a second action in the same round', () => {
        const state = createInitialState();
        const firstAction = ACTION_DECKS.government[0];
        const secondAction = ACTION_DECKS.party[0];
        state.hand = [firstAction, secondAction];
        const afterFirstAction = gameLoop.resolveAction(state, firstAction);

        const afterSecondAction = gameLoop.resolveAction(afterFirstAction, secondAction);

        expect(afterSecondAction).toBe(afterFirstAction);
    });

    it('should clamp bounded metrics to the 0-100 range', () => {
        const state = createInitialState();
        state.publicApproval = 99;
        const action = {
            ...ACTION_DECKS.media[0],
            execution: {
                kind: 'immediate' as const,
                outcome: {
                    effects: [{ type: 'adjust_public_approval' as const, delta: 50 }],
                    event: {
                        title: 'Test',
                        description: 'Test',
                        type: 'neutral' as const,
                    },
                },
            },
        };
        state.hand = [action];

        const resolvedState = gameLoop.resolveAction(state, action);

        expect(resolvedState.publicApproval).toBe(100);
    });

    it('should ignore a card that is not in the player hand', () => {
        const state = createInitialState();
        const action = ACTION_DECKS.government[0];

        expect(gameLoop.resolveAction(state, action)).toBe(state);
    });
});
