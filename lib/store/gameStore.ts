import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActionCard,
  ActionOutcome,
  CabinetAssignment,
  CoalitionAgreement,
  CoalitionState,
  GameState,
} from '../types/game-state';
import { createInitialState } from '../game-engine/GameState';
import { GameLoop } from '../game-engine/GameLoop';
import { ACTION_DECKS, type ActionDeckId } from '../game-data/action-cards';
import { getAvailableCards, HAND_LIMIT } from '../game-engine/action-availability';
import { CAMPAIGN_END_ROUND, concludeCampaign, roundDate } from '../game-engine/Campaign';

export interface GameStore {
  state: GameState;
  startGame: () => void;
  advanceRound: () => void;
  resetGame: () => void;
  formGovernment: (
    coalition: CoalitionState,
    agreement: CoalitionAgreement,
    cabinet: CabinetAssignment[],
  ) => void;
  setHand: (hand: ActionCard[]) => void;
  drawCard: (deck: ActionDeckId, cardId?: string) => void;
  resolveDilemma: (instanceId: string, choiceId: string) => void;
  playAction: (action: ActionCard, moduleOutcome?: ActionOutcome) => void;
  devSkipToDashboard: () => void;
}

const gameLoop = new GameLoop();

export const migratePersistedState = (persistedState: unknown) => {
  const defaults = createInitialState();
  const persisted = persistedState && typeof persistedState === 'object' && 'state' in persistedState
    && persistedState.state && typeof persistedState.state === 'object'
    ? persistedState.state as Partial<GameState> : {};
  const round = Number.isFinite(persisted.round?.number)
    ? Math.max(1, Math.min(CAMPAIGN_END_ROUND, Math.floor(persisted.round!.number))) : 1;
  const authoredCards = Object.values(ACTION_DECKS).flat();
  const handIds = new Set(Array.isArray(persisted.hand) ? persisted.hand.map(card => card?.id) : []);
  const migrated: GameState = {
    ...defaults, ...persisted,
    round: roundDate(round),
    polls: { ...defaults.polls, ...persisted.polls },
    factionApproval: { ...defaults.factionApproval, ...persisted.factionApproval },
    partyRelationships: { ...defaults.partyRelationships, ...persisted.partyRelationships },
    hand: authoredCards.filter(card => handIds.has(card.id)).slice(0, HAND_LIMIT),
    events: Array.isArray(persisted.events) ? persisted.events : [],
    discardedActionIds: Array.isArray(persisted.discardedActionIds) ? [...new Set(persisted.discardedActionIds)] : [],
    campaign: { ...defaults.campaign, ...persisted.campaign },
  };
  return { state: concludeCampaign(migrated) };
};

export const useGameStore = create<GameStore>()(
  persist(
    (set) => ({
      state: createInitialState(),

      startGame: () => set((store) => ({
        state: {
          ...store.state,
          gameStarted: true,
        },
      })),

      advanceRound: () => set((store) => {
        return {
          state: gameLoop.advanceRound(store.state),
        };
      }),

      resetGame: () => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('political-sandbox-v5');
        }
        return set({ state: createInitialState() });
      },

      formGovernment: (coalition, agreement, cabinet) => set((store) => store.state.campaign.result ? {} : ({
        state: {
          ...store.state,
          coalition,
          agreement,
          cabinet,
        },
      })),

      setHand: (hand) => set((store) => store.state.campaign.result ? {} : ({
        state: {
          ...store.state,
          hand,
        },
      })),

      drawCard: (deck, cardId) => set((store) => {
        const available = getAvailableCards(store.state, deck);
        const card = cardId ? available.find(candidate => candidate.id === cardId) : available[0];
        return card ? { state: { ...store.state, hand: [...store.state.hand, card] } } : {};
      }),

      resolveDilemma: (instanceId, choiceId) => set((store) => ({
        state: gameLoop.resolveDilemma(store.state, instanceId, choiceId),
      })),

      playAction: (action, moduleOutcome) => set((store) => {
        const resolvedState = gameLoop.resolveAction(store.state, action, moduleOutcome);
        if (resolvedState === store.state) return {};

        return {
          state: gameLoop.advanceRound(resolvedState),
        };
      }),

      devSkipToDashboard: () => set(() => {
        const initialState = createInitialState();
        return {
          state: {
            ...initialState,
            gameStarted: true,
            coalition: {
              isActive: true,
              partners: ['SPD', 'CDU'],
              leadingParty: 'CDU',
              playerRole: 'vice-chancellor',
              ministryAllocation: {},
              stability: 80,
            },
          },
        };
      }),
    }),
    {
      name: 'political-sandbox-v5',
      version: 2,
      migrate: migratePersistedState,
    },
  ),
);
