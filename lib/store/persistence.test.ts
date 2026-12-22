import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore, migratePersistedState, SCHEMA_VERSION, STORAGE_KEY } from './gameStore';
import { governmentState } from '../game-engine/test-helpers';
import { createInitialState } from '../game-engine/GameState';
import { ACTION_DECKS } from '../game-data/action-cards';
import { roundDate } from '../game-engine/Campaign';

describe('campaign save compatibility with real persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    useGameStore.setState({ state: createInitialState() });
  });

  it('migrates a version-one government into a world calibrated to its saved standing', async () => {
    const previous = createInitialState();
    previous.gameStarted = true;
    previous.round = { number: 55, month: 9, year: 2029 };
    previous.publicApproval = 31;
    previous.memberApproval = 52;
    previous.coalition = { isActive: true, partners: ['SPD', 'CDU'], leadingParty: 'CDU', playerRole: 'vice-chancellor', ministryAllocation: { Finanzen: 'SPD' }, stability: 60 };
    previous.cabinet = [{ ministry: 'Finanzen', politicianId: 'spd-lorenz', party: 'SPD', chemistry: 70 }];
    previous.hand = [{ ...ACTION_DECKS.party[0], name: 'Old saved card content' }];
    previous.discardedActionIds = ['media-tv-interview'];
    previous.events = [{ id: 'old-action', round: 54, title: 'Old event', description: '', type: 'neutral', sourceActionId: 'media-tv-interview' }];
    const { campaign: _campaign, world: _world, ...versionOne } = previous;
    void _campaign; void _world;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: { state: versionOne } }));
    await useGameStore.persist.rehydrate();
    const loaded = useGameStore.getState().state;
    expect(loaded.round).toEqual(roundDate(55));
    expect(loaded.coalition).toEqual(previous.coalition);
    expect(loaded.cabinet).toEqual(previous.cabinet);
    expect(loaded.publicApproval).toBe(31);
    expect(loaded.memberApproval).toBe(52);
    expect(loaded.events).toEqual(previous.events);
    expect(loaded.hand[0].name).toBe(ACTION_DECKS.party[0].name);
    expect(loaded.campaign).toEqual(createInitialState().campaign);
    expect(loaded.world?.meta.round).toBe(55);
    expect(loaded.world?.variables['coalition.stability']).toBeCloseTo(60, 6);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).version).toBe(SCHEMA_VERSION);
    // A save from before the causal core keeps its election in round 56 (September 2029, as it was made); the term goes
    // into the record and a government is formed next.
    useGameStore.getState().advanceRound();
    expect(useGameStore.getState().state.world?.meta.formationPending).toBe(true);
    expect(useGameStore.getState().state.campaign.terms).toHaveLength(1);
  });

  it('drops delta-based consequences from version-two saves and keeps decisions and pending situations', async () => {
    const saved = createInitialState() as unknown as Record<string, unknown>;
    Object.assign(saved, {
      gameStarted: true, round: roundDate(4),
      coalition: { isActive: true, partners: ['SPD', 'CDU'], leadingParty: 'CDU', playerRole: 'vice-chancellor', ministryAllocation: {}, stability: 70 },
      campaign: {
        pendingDilemma: { instanceId: 'first-hundred-days:4', dilemmaId: 'first-hundred-days', round: 4 },
        decisions: [], result: null,
        scheduledConsequences: [{ id: 'x', dueRound: 6, title: 'Old', description: '', effects: [{ type: 'adjust_poll', party: 'SPD', delta: 30 }] }],
      },
      events: [{ id: 'e', round: 3, title: 'Old card', description: '', type: 'neutral', effects: [{ type: 'adjust_public_approval', delta: 5 }] }],
    });
    delete saved.world;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, state: { state: saved } }));
    await useGameStore.persist.rehydrate();
    const loaded = useGameStore.getState().state;
    expect(loaded.campaign).toEqual({ pendingDilemma: { instanceId: 'first-hundred-days:4', dilemmaId: 'first-hundred-days', round: 4 }, decisions: [], result: null });
    expect(loaded.events[0]).not.toHaveProperty('effects');
    expect(loaded.world).not.toBeNull();

    useGameStore.getState().resolveDilemma('first-hundred-days:4', 'listen');
    await useGameStore.persist.rehydrate();
    expect(useGameStore.getState().state.campaign.decisions).toHaveLength(1);
    expect(useGameStore.getState().state.world!.actors.jusos.memory).toHaveLength(1);
    const chosen = useGameStore.getState().state;
    useGameStore.setState({ state: { ...chosen, round: roundDate(55), world: { ...chosen.world!, meta: { ...chosen.world!.meta, round: 55 } } } });
    useGameStore.getState().advanceRound();
    await useGameStore.persist.rehydrate();
    const ended = useGameStore.getState().state;
    expect(ended.world?.meta.formationPending).toBe(true);
    expect(ended.campaign.terms?.[0]).toMatchObject({ number: 1, governing: true });
    useGameStore.getState().advanceRound();
    useGameStore.getState().drawCard('party');
    useGameStore.getState().setHand([ACTION_DECKS.party[0]]);
    expect(useGameStore.getState().state).toBe(ended);
  });

  it('drops the pre-world party moods and negotiation state from version-three saves and keeps the world', async () => {
    const government = governmentState(5);
    const saved = { ...government, partyStates: { CDU: { partyId: 'CDU', relationshipScore: 50, aggressionModifier: 0, patience: 50, negotiationHistory: [] } }, negotiation: null };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 3, state: { state: saved } }));
    await useGameStore.persist.rehydrate();
    const loaded = useGameStore.getState().state;
    expect(loaded).not.toHaveProperty('partyStates');
    expect(loaded).not.toHaveProperty('negotiation');
    // The world is kept; saves from before player-defined goals keep the former win condition as their goal.
    expect({ ...loaded.world, goals: undefined }).toEqual({ ...government.world, goals: undefined });
    expect(loaded.world!.goals).toEqual([expect.objectContaining({ source: 'legacy', conditions: expect.arrayContaining([
      { measure: { kind: 'variable', variable: 'poll.SPD' }, op: '>=', target: 22 },
    ]) })]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).version).toBe(SCHEMA_VERSION);
  });

  it('turns a finished version-four result with a win flag into a goal balance', () => {
    const ended = { ...governmentState(56), campaign: { pendingDilemma: null, decisions: [], result: { reason: 'election', won: true, endedAt: roundDate(56), voteShares: governmentState(56).polls } } };
    const migrated = migratePersistedState({ state: ended }).state;
    expect(migrated.campaign.result).not.toHaveProperty('won');
    expect(migrated.campaign.result!.goals).toEqual([]);
  });

  it('handles missing legacy fields and removes unknown or duplicate saved hand cards', () => {
    expect(migratePersistedState(null).state).toEqual(createInitialState());
    expect(migratePersistedState({ state: null }).state).toEqual(createInitialState());
    const migrated = migratePersistedState({ state: {
      round: { number: -8 }, polls: { SPD: 22 },
      hand: [{ id: ACTION_DECKS.party[0].id }, { id: ACTION_DECKS.party[0].id }, { id: 'removed-card' }],
    } }).state;
    expect(migrated.round).toEqual(roundDate(1));
    expect(migrated.polls.SPD).toBe(22);
    expect(migrated.polls.CDU).toBe(28.6);
    expect(migrated.hand).toEqual([ACTION_DECKS.party[0]]);
  });
});
