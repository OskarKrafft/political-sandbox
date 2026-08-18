import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { GameState, CoalitionState, ActionCard } from '../types/game-state';
import { createInitialState } from '../game-engine/GameState';
import { GameLoop } from '../game-engine/GameLoop';

interface GameStore {
  state: GameState;
  startGame: () => void;
  advanceRound: () => void;
  resetGame: () => void;
  setCoalition: (coalition: CoalitionState) => void;
  setHand: (hand: ActionCard[]) => void;
  devSkipToDashboard: () => void;
}

const gameLoop = new GameLoop();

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

      setCoalition: (coalition) => set((store) => ({
        state: {
          ...store.state,
          coalition,
        },
      })),

      setHand: (hand) => set((store) => ({
        state: {
          ...store.state,
          hand,
        },
      })),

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
    },
  ),
);
