
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { GameState, createInitialState } from '../game-engine/GameState';
import { Coalition } from '@/types/game';
import { GameLoop } from '../game-engine/GameLoop';

interface GameStore {
    state: GameState;
    startGame: () => void;
    advanceRound: () => void;
    resetGame: () => void;
    setCoalition: (coalition: Coalition) => void;
    // Temporary debug actions
    debugSetResource: (resource: keyof GameState['resources'], value: number) => void;
    setHand: (hand: import('@/types/game').GameAction[]) => void;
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
                    gameStarted: true
                }
            })),

            advanceRound: () => set((store) => {
                // Stop at round 55 if needed, but for now just loop
                if (store.state.round.number >= 55) {
                    // Optional: Handle game end
                    return {};
                }
                return {
                    state: gameLoop.advanceRound(store.state)
                };
            }),

            resetGame: () => {
                // Clear localStorage to ensure clean reset
                if (typeof window !== 'undefined') {
                    localStorage.removeItem('political-sandbox-v1');
                }
                return set({ state: createInitialState() });
            },

            setCoalition: (coalition) => set((store) => ({
                state: {
                    ...store.state,
                    coalition
                }
            })),

            debugSetResource: (resource, value) => set((store) => ({
                state: {
                    ...store.state,
                    resources: {
                        ...store.state.resources,
                        [resource]: value
                    }
                }
            })),

            setHand: (hand) => set((store) => ({
                state: {
                    ...store.state,
                    hand
                }
            })),

            devSkipToDashboard: () => set((store) => {
                const initialState = createInitialState();
                return {
                    state: {
                        ...initialState,
                        gameStarted: true,
                        election: initialState.election,
                        // Create a default coalition so we skip the coalition formation phase
                        coalition: {
                            isActive: true,
                            partners: ['SPD', 'GRUNE'],
                            leadingParty: 'SPD',
                            playerRole: 'chancellor',
                            ministries: {},
                            agreement: {
                                priorities: ['Climate', 'Social Justice'],
                                stability: 80
                            }
                        }
                    }
                };
            })
        }),
        {
            name: 'political-sandbox-v4', // unique name for localStorage key
        }
    )
);
