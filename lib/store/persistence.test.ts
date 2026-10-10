import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore, migratePersistedState } from './gameStore';
import { createInitialState } from '../game-engine/GameState';
import { ACTION_DECKS } from '../game-data/action-cards';
import { roundDate } from '../game-engine/Campaign';

describe('campaign save compatibility with real persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    useGameStore.setState({ state: createInitialState() });
  });

  it('migrates a version-one government without losing metrics, cabinet or action history', async () => {
    const previous = createInitialState();
    previous.gameStarted = true;
    previous.round = { number: 55, month: 9, year: 2029 };
    previous.coalition = { isActive: true, partners: ['SPD', 'CDU'], leadingParty: 'CDU', playerRole: 'vice-chancellor', ministryAllocation: { Finanzen: 'SPD' }, stability: 60 };
    previous.cabinet = [{ ministry: 'Finanzen', politicianId: 'spd-klingbeil', party: 'SPD', chemistry: 70 }];
    previous.hand = [{ ...ACTION_DECKS.party[0], name: 'Old saved card content' }];
    previous.discardedActionIds = ['media-tv-interview'];
    previous.events = [{ id: 'old-action', round: 54, title: 'Old event', description: '', type: 'neutral', sourceActionId: 'media-tv-interview' }];
    const { campaign: _campaign, ...versionOne } = previous;
    void _campaign;
    localStorage.setItem('political-sandbox-v5', JSON.stringify({ version: 1, state: { state: versionOne } }));
    await useGameStore.persist.rehydrate();
    const loaded = useGameStore.getState().state;
    expect(loaded.round).toEqual(roundDate(55));
    expect(loaded.coalition).toEqual(previous.coalition);
    expect(loaded.cabinet).toEqual(previous.cabinet);
    expect(loaded.polls).toEqual(previous.polls);
    expect(loaded.events).toEqual(previous.events);
    expect(loaded.hand[0].name).toBe(ACTION_DECKS.party[0].name);
    expect(loaded.campaign).toEqual(createInitialState().campaign);
    expect(JSON.parse(localStorage.getItem('political-sandbox-v5')!).version).toBe(2);
    useGameStore.getState().advanceRound();
    expect(useGameStore.getState().state.campaign.result?.reason).toBe('election');
  });

  it('retains a pending dilemma, delivers a saved consequence only once, and persists the ending', async () => {
    const state = createInitialState();
    state.gameStarted = true;
    state.round = roundDate(4);
    state.coalition = { isActive: true, partners: ['SPD', 'CDU'], leadingParty: 'CDU', playerRole: 'vice-chancellor', ministryAllocation: {}, stability: 70 };
    state.campaign.pendingDilemma = { instanceId: 'first-hundred-days:4', dilemmaId: 'first-hundred-days', round: 4 };
    useGameStore.setState({ state });
    await useGameStore.persist.rehydrate();
    useGameStore.getState().resolveDilemma('first-hundred-days:4', 'listen');
    await useGameStore.persist.rehydrate();
    expect(useGameStore.getState().state.campaign.scheduledConsequences).toHaveLength(1);
    useGameStore.getState().advanceRound();
    useGameStore.getState().advanceRound();
    await useGameStore.persist.rehydrate();
    const delivered = useGameStore.getState().state;
    expect(delivered.campaign.decisions).toHaveLength(1);
    expect(delivered.campaign.scheduledConsequences).toEqual([]);
    expect(delivered.events.filter(event => event.title === 'Mitgliederforen zeigen Wirkung')).toHaveLength(1);
    useGameStore.setState({ state: { ...delivered, round: roundDate(55), campaign: { ...delivered.campaign, pendingDilemma: null } } });
    useGameStore.getState().advanceRound();
    await useGameStore.persist.rehydrate();
    const ended = useGameStore.getState().state;
    expect(ended.campaign.result?.reason).toBe('election');
    useGameStore.getState().advanceRound();
    useGameStore.getState().drawCard('party');
    useGameStore.getState().setHand([ACTION_DECKS.party[0]]);
    expect(useGameStore.getState().state).toBe(ended);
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
    expect(migrated.polls.CDU).toBe(33);
    expect(migrated.hand).toEqual([ACTION_DECKS.party[0]]);
  });
});
