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
  playAction: (action: ActionCard, moduleOutcome?: ActionOutcome) => void;
  devSkipToDashboard: () => void;
}

const gameLoop = new GameLoop();

export const migratePersistedState = (persistedState: unknown) => {
  const persistedStore = persistedState as { state?: Partial<GameState> };
  return {
    ...persistedStore,
    state: {
      ...createInitialState(),
      ...persistedStore.state,
      discardedActionIds: persistedStore.state?.discardedActionIds ?? [],
    },
  };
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
        if (store.state.round.number >= 55) {
          return {};
        }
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

      formGovernment: (coalition, agreement, cabinet) => set((store) => ({
        state: {
          ...store.state,
          coalition,
          agreement,
          cabinet,
        },
      })),

      setHand: (hand) => set((store) => ({
        state: {
          ...store.state,
          hand,
        },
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
      version: 1,
      migrate: migratePersistedState,
    },
  ),
);
