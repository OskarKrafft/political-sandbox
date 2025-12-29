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

export interface GameState {
  currentRound: number;
  maxRounds: number;
  date: string;
  phase: 'coalition' | 'governance' | 'campaign' | 'election';
  resources: {
    politicalCapital: number;
    publicTrust: number;
    mediaAttention: number;
    partyUnity: number;
  };
  polls: PartyPoll[];
  pollHistory: PollDataPoint[];
  cabinet: Politician[];
  events: GameEvent[];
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
