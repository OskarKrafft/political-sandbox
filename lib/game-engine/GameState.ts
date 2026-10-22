/**
 * GameState — Initial state factory.
 * Type definition lives in lib/types/game-state.ts.
 * This file creates the initial state for a new game.
 */

import type { GameState } from '../types/game-state';
import { ELECTION_2025 } from '../game-data/election-2025';

export type { GameState };

export function createInitialState(): GameState {
  return {
    gameStarted: false,
    campaign: {
      pendingDilemma: null,
      decisions: [],
      result: null,
    },
    world: null,

    round: {
      number: 1,
      month: 2, // Feb 2025
      year: 2025,
    },

    actionPlayed: false,

    // Public Standing
    publicApproval: 40,
    // The 2025 second-vote result. The world shares the modelled parties' votes
    // among themselves (no 'others'), so its first polls are these, scaled to 100 %.
    polls: {
      CDU: 28.6,
      AFD: 20.8,
      SPD: 16.4,
      GRUNE: 11.6,
      LINKE: 8.8,
      FDP: 4.3,
      BSW: 4.97,
      SSW: 0.2,
    },
    pollHistory: [
      {
        round: 1,
        date: '2025-02',
        results: {
          CDU: 28.6,
          AFD: 20.8,
          SPD: 16.4,
          GRUNE: 11.6,
          LINKE: 8.8,
          FDP: 4.3,
          BSW: 4.97,
          SSW: 0.2,
        },
      },
    ],
    mediaNarratives: [],

    // Internal Standing (SPD)
    factionApproval: {
      jusos: 70,
      seeheimer: 60,
      parlamentarische_linke: 65,
    },
    memberApproval: 65,

    // Coalition Standing
    partyRelationships: {
      SPD: 100,
      CDU: 50,
      GRUNE: 70,
      FDP: 40,
      LINKE: 55,
      AFD: 0,
      BSW: 30,
      SSW: 60,
    },

    // Coalition & Government
    election: ELECTION_2025,
    coalition: null,
    cabinet: [],
    agreement: null,

    // Budget (placeholder)
    budget: {
      totalBudget: 476, // Bundeshaushalt 2025 in billions EUR
      schuldenbremseActive: true,
      sondervermoegen: 100, // Infrastructure fund
    },

    // Events & Actions
    events: [],
    hand: [],
    discardedActionIds: [],
    campaignPromises: [],
  };
}
