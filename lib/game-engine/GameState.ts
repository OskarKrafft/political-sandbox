/**
 * GameState — Initial state factory.
 * Type definition lives in lib/types/game-state.ts.
 * This file creates the initial state for a new game.
 */

import type { GameState, PartyDynamicState } from '../types/game-state';
import type { Party } from '../types/enums';
import { PARTY_IDS } from '../types/enums';
import { ELECTION_2025 } from '../game-data/election-2025';

function createInitialPartyStates(): Record<Party, PartyDynamicState> {
  const states = {} as Record<Party, PartyDynamicState>;
  for (const id of PARTY_IDS) {
    states[id] = {
      partyId: id,
      relationshipScore: 50,
      aggressionModifier: 0,
      patience: 50,
      negotiationHistory: [],
    };
  }
  return states;
}

export type { GameState };

export function createInitialState(): GameState {
  return {
    gameStarted: false,
    campaign: {
      pendingDilemma: null,
      decisions: [],
      scheduledConsequences: [],
      result: null,
    },

    round: {
      number: 1,
      month: 2, // Feb 2025
      year: 2025,
    },

    actionPlayed: false,

    // Public Standing
    publicApproval: 40,
    polls: {
      CDU: 33.0,
      AFD: 24.1,
      SPD: 19.0,
      GRUNE: 13.5,
      LINKE: 10.2,
      FDP: 3.5,
      BSW: 3.7,
      SSW: 0.2,
    },
    pollHistory: [
      {
        round: 1,
        date: '2025-02',
        results: {
          CDU: 33.0,
          AFD: 24.1,
          SPD: 19.0,
          GRUNE: 13.5,
          LINKE: 10.2,
          FDP: 3.5,
          BSW: 3.7,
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
    partyStates: createInitialPartyStates(),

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

    // Active Module State
    negotiation: null,

    // Events & Actions
    events: [],
    hand: [],
    discardedActionIds: [],
    campaignPromises: [],
  };
}
