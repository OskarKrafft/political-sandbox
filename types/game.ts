export interface Politician {
  id: string;
  name: string;
  role: string;
  party: 'spd' | 'cdu' | 'greens' | 'fdp' | 'linke' | 'afd' | 'bsw';
  image?: string;
  stats: {
    technocrat: number;
    orator: number;
    dealmaker: number;
    attackDog: number;
  };
  chemistry: number;
  trust: number;
}

export interface PartyPoll {
  party: 'spd' | 'cdu' | 'greens' | 'fdp' | 'linke' | 'afd' | 'bsw';
  percentage: number;
  change: number;
}

export interface PollDataPoint {
  date: string;
  month: string;
  cdu: number;
  afd: number;
  spd: number;
  greens: number;
  linke: number;
  bsw: number;
  fdp: number;
  // Individual poll scatter points (optional)
  cduPolls?: number[];
  afdPolls?: number[];
  spdPolls?: number[];
  greensPolls?: number[];
  linkePolls?: number[];
  bswPolls?: number[];
  fdpPolls?: number[];
}

// i18n Types
export type LocalizedString = string | { en: string; de: string };

export interface GameEvent {
  id: string;
  title: LocalizedString;
  description: LocalizedString;
  type: 'crisis' | 'opportunity' | 'neutral' | 'wildcard';
  date: string;
}

/**
 * UI View Model for Game Dashboard
 * This is a transformed version of the engine GameState (lib/game-engine/GameState.ts)
 * optimized for UI rendering with computed/formatted fields.
 *
 * DO NOT confuse with lib/game-engine/GameState - that is the source of truth.
 * This is derived FROM the engine state.
 */
export interface DashboardGameState {
  currentRound: number;        // Derived from engine: state.round.number
  maxRounds: number;            // Hardcoded: 55
  date: string;                 // Formatted from: state.round.year, state.round.month
  phase: 'coalition' | 'governance' | 'campaign' | 'election'; // Computed from: state.coalition
  resources: {
    politicalCapital: number;   // From engine: state.resources.politicalCapital
    publicTrust: number;        // From engine: state.resources.publicApproval (RENAMED!)
    mediaAttention: number;     // From engine: state.resources.mediaAttention
    partyUnity: number;         // From engine: state.resources.partyUnity
  };
  polls: PartyPoll[];          // Derived from: state.pollHistory (latest datapoint)
  pollHistory: PollDataPoint[]; // From engine: state.pollHistory
  cabinet: Politician[];       // From engine: state.cabinet
  events: GameEvent[];         // From engine: state.events
}

export type ActionCategory = 'legislative' | 'media' | 'coalition' | 'resource';

export interface GameAction {
  id: string;
  name: LocalizedString;
  category: ActionCategory;
  description: LocalizedString;
  cost: {
    politicalCapital?: number;
    mediaAttention?: number;
  };
  effects: string[];
}

export type Ministry =
  | 'Kanzleramt' | 'Finanzen' | 'Inneres' | 'Auswärtiges' | 'Wirtschaft & Energie'
  | 'Verteidigung' | 'Justiz' | 'Arbeit & Soziales' | 'Gesundheit' | 'Verkehr'
  | 'Umwelt & Klimaschutz' | 'Landwirtschaft' | 'Bildung & Familie' | 'Entwicklung'
  | 'Wohnen & Bau' | 'Forschung & Raumfahrt' | 'Digitales';

export interface ElectionResult {
  totalSeats: number;
  majorityThreshold: number;
  results: Record<string, {
    seats: number;
    percentage: number;
  }>;
}

export interface Coalition {
  isActive: boolean;
  partners: string[];
  leadingParty: string; // e.g. 'CDU'
  playerRole: 'chancellor' | 'vice-chancellor';
  ministries: Partial<Record<Ministry, string>>; // Ministry -> Party Name
  agreement: {
    priorities: string[];
    stability: number; // 0-100
  };
}
