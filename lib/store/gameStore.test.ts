import { describe, it, expect, beforeEach, vi } from 'vitest';
import { migratePersistedState, useGameStore } from './gameStore';
import { createInitialState } from '../game-engine/GameState';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import type { CoalitionAgreement, CoalitionState } from '@/lib/types/game-state';
import { governmentState } from '../game-engine/test-helpers';
import { negotiationContext, runDelegation, toAgreement } from '../game-engine/negotiation';
import { roundDate } from '../game-engine/Campaign';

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
        const world = useGameStore.getState().state.world!;
        expect(world.meta.partner).toBe('CDU');
        expect(world.variables['coalition.stability']).toBeCloseTo(70, 6);
    });

    it('starts the government with the moods the negotiated agreement implies, not numbers passed in by the UI', () => {
        const ctx = negotiationContext(null);
        const session = runDelegation(ctx);
        const moods = createInitialState().factionApproval;
        const agreement = toAgreement(ctx, session, { wings: moods }, roundDate(1));
        const tampered = { ...agreement, stabilityAtSigning: 99, assessment: { ...agreement.assessment!, partnerSatisfaction: 99, memberApproval: 99 } };
        const coalition: CoalitionState = {
            isActive: true, partners: ['CDU', 'SPD'], leadingParty: 'CDU', playerRole: 'vice-chancellor',
            ministryAllocation: agreement.ministryAllocation, stability: 99,
        };
        useGameStore.getState().formGovernment(coalition, tampered, [], 5);
        const state = useGameStore.getState().state;
        expect(state.agreement!.assessment).toEqual(agreement.assessment);
        expect(state.coalition!.stability).toBe(agreement.stabilityAtSigning);
        expect(state.world!.variables['satisfaction.CDU']).toBeCloseTo(agreement.assessment!.partnerSatisfaction, 6);
        expect(state.world!.variables['members.SPD']).toBeCloseTo(agreement.assessment!.memberApproval, 6);
        expect(state.world!.variables['coalition.stability']).toBeCloseTo(agreement.stabilityAtSigning, 6);
        expect(state.memberApproval).toBe(Math.round(agreement.assessment!.memberApproval));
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
                round: { number: 56, month: 9, year: 2029 },
            },
        });

        useGameStore.getState().advanceRound();

        expect(useGameStore.getState().state.round.number).toBe(56);
    });

    it('should add new canonical defaults to an older persisted state', () => {
        const migrated = migratePersistedState({
            state: { gameStarted: true },
        });

        expect(migrated.state.gameStarted).toBe(true);
        expect(migrated.state.discardedActionIds).toEqual([]);
        expect(migrated.state.polls.SPD).toBe(16.4);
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

    it('should resolve a card and keep the month open until the player ends it', () => {
        useGameStore.setState({ state: governmentState(2) });
        const action = ACTION_DECKS.government[0];

        // Played straight from the action menu, without drawing it first.
        useGameStore.getState().playAction(action);
        let state = useGameStore.getState().state;
        expect(state.round.number).toBe(2);
        expect(state.actionPlayed).toBe(true);
        expect(state.events.find(event => event.sourceActionId === action.id)).toBeDefined();
        expect(state.world!.proposals![0]).toMatchObject({ author: 'SPD', procedure: 'federal_law', record: [] });

        useGameStore.getState().advanceRound();
        state = useGameStore.getState().state;
        expect(state.round.number).toBe(3);
        // After one month the coalition committee has decided.
        expect(state.world!.proposals![0].record[0].kind).toBe('coalition');
        expect(state.actionPlayed).toBe(false);
    });

    it('should let the player change a contested assumption of the world', () => {
        useGameStore.setState({ state: governmentState(2) });
        useGameStore.getState().setAssumption('rent_control_supply', 'strong');
        expect(useGameStore.getState().state.world!.assumptions.rent_control_supply.current).toBe('strong');
        useGameStore.getState().setAssumption('rent_control_supply', 'not-an-option');
        expect(useGameStore.getState().state.world!.assumptions.rent_control_supply.current).toBe('strong');
    });

    it('accepts only goals the world can measure, and none after the term has ended', () => {
        const valid = { text: 'Mindestlohn 15 Euro', summary: 'Mindestlohn mindestens 15 €/h', conditions: [{ measure: { kind: 'parameter' as const, institution: 'minimum_wage', parameter: 'hourlyEur' }, op: '>=' as const, target: 15 }] };
        const unknown = { ...valid, conditions: [{ measure: { kind: 'variable' as const, variable: 'gdp.growth' }, op: '>=' as const, target: 2 }] };
        useGameStore.getState().setGoals([valid]);
        expect(useGameStore.getState().state.world).toBeNull();
        const base = { ...governmentState(2), world: { ...governmentState(2).world!, goals: undefined } };
        useGameStore.setState({ state: base });
        useGameStore.getState().setGoals([unknown]);
        expect(useGameStore.getState().state.world!.goals).toBeUndefined();
        useGameStore.getState().setGoals([]);
        expect(useGameStore.getState().state.world!.goals).toBeUndefined();
        useGameStore.getState().setGoals([valid]);
        expect(useGameStore.getState().state.world!.goals).toEqual([expect.objectContaining({ text: 'Mindestlohn 15 Euro', createdRound: 2 })]);
    });

    it('draws only available cards and enforces the hand limit', () => {
        const store = useGameStore.getState();
        store.drawCard('media');
        store.drawCard('media', ACTION_DECKS.media[0].id);
        expect(useGameStore.getState().state.hand).toHaveLength(1);
        store.drawCard('government', 'reform-fair-tax');
        expect(useGameStore.getState().state.hand).toHaveLength(1);
        store.drawCard('media');
        store.drawCard('media');
        store.drawCard('party');
        store.drawCard('party');
        store.drawCard('economy');
        expect(useGameStore.getState().state.hand).toHaveLength(5);
    });

    it('will not accept forged card acts or spend a month for a rejected action', () => {
        useGameStore.setState({ state: governmentState(2) });
        const action = ACTION_DECKS.party[0];
        const store = useGameStore.getState();
        store.playAction({ ...action, execution: ACTION_DECKS.media[0].execution });
        const after = useGameStore.getState().state;
        expect(after.round.number).toBe(2);
        // The card's own acts count, not the forged ones.
        expect(after.events.find(event => event.sourceActionId === action.id)?.title).toBe('Parteitag fordert sichtbares SPD-Profil');
        // One card per month: a second one is rejected and changes nothing.
        store.playAction(ACTION_DECKS.media[0]);
        expect(useGameStore.getState().state).toBe(after);
    });
});
