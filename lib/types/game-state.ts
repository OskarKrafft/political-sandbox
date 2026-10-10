/**
 * Dynamic Game State — The Engine State.
 * Single source of truth persisted in Zustand store.
 * See docs/ai_context/data_model.md for full specification.
 */

import type { Party, Ministry, PolicyCluster, PolicyField, SPDFaction } from './enums';
import type { ElectionResult, PoliticianProfile } from './static-data';
import type { NegotiationState } from './negotiation';
import type { CampaignState } from './campaign';

// ==========================================
// TOP-LEVEL GAME STATE
// ==========================================

export interface GameState {
  // --- Lifecycle ---
  gameStarted: boolean;
  campaign: CampaignState;

  // --- Time ---
  round: RoundInfo;

  // --- Player Agency ---
  actionPlayed: boolean;

  // --- Public Standing ---
  publicApproval: number;
  polls: Record<Party, number>;
  pollHistory: PollSnapshot[];
  mediaNarratives: MediaNarrative[];

  // --- Internal Standing (SPD) ---
  factionApproval: Record<SPDFaction, number>;
  memberApproval: number;

  // --- Coalition Standing ---
  partyRelationships: Record<Party, number>;
  partyStates: Record<Party, PartyDynamicState>;

  // --- Coalition & Government ---
  election: ElectionResult;
  coalition: CoalitionState | null;
  cabinet: CabinetAssignment[];
  agreement: CoalitionAgreement | null;

  // --- Budget (placeholder for Budget Module) ---
  budget: BudgetState;

  // --- Active Module State ---
  negotiation: NegotiationState | null;

  // --- Events & Actions ---
  events: GameEvent[];
  hand: ActionCard[];
  discardedActionIds: string[];
  campaignPromises: CampaignPromise[];
}

// ==========================================
// SUB-TYPES
// ==========================================

export interface RoundInfo {
  number: number;  // 1-56 (February 2025 through September 2029)
  month: number;   // 1-12
  year: number;    // 2025-2029
}

export interface PollSnapshot {
  round: number;
  date: string;                         // "2025-03"
  results: Record<Party, number>;       // Percentage per party
}

export interface MediaNarrative {
  id: string;
  round: number;
  topic: string;
  trigger: string;
  reactions: {
    bild: MediaReaction;
    taz: MediaReaction;
    faz: MediaReaction;
  };
  analystAssessment: {
    summary: string;
    publicImpact: number;
    factionImpacts: Partial<Record<SPDFaction, number>>;
  };
}

export interface MediaReaction {
  sentiment: 'positive' | 'negative' | 'neutral';
  headline: string;
  summary: string;
}

export interface PartyDynamicState {
  partyId: Party;
  relationshipScore: number;            // 0-100
  aggressionModifier: number;
  patience: number;
  negotiationHistory: NegotiationEvent[];
}

export interface NegotiationEvent {
  round: number;
  action: 'concession' | 'conflict' | 'betrayal';
  intensity: number;                    // 0-100
  topic?: string;
}

export interface CoalitionState {
  isActive: boolean;
  partners: Party[];
  leadingParty: Party;
  playerRole: 'chancellor' | 'vice-chancellor';
  ministryAllocation: Partial<Record<Ministry, Party>>;
  stability: number;                    // 0-100
}

export interface CoalitionAgreement {
  id: string;
  parties: Party[];
  signedAt: RoundInfo;
  policyPriorities: Record<PolicyCluster, {
    level: 'high' | 'medium' | 'low';
    owningParty: Party;
  }>;
  ministryAllocation: Partial<Record<Ministry, Party>>;
  negotiationRounds: number;
  stabilityAtSigning: number;
}

export interface CabinetAssignment {
  ministry: Ministry;
  politicianId: string;
  party: Party;
  chemistry: number;
}

export interface BudgetState {
  totalBudget: number;
  schuldenbremseActive: boolean;
  sondervermoegen: number;
}

export interface CampaignPromise {
  id: string;
  party: Party;
  category: 'ministry' | 'policy';
  priority: 'high' | 'medium' | 'low';
  text: string;
  policyField?: PolicyField;
  fulfilled: boolean;
}

/**
 * Atomic, serializable state transition produced by an action.
 *
 * Keeping effects as a discriminated union gives the engine one place to
 * enforce bounds and makes card/module interactions inspectable in the event
 * history. New mechanics should add a new effect variant instead of mutating
 * GameState directly from a component.
 */
export type GameEffect =
  | { type: 'adjust_public_approval'; delta: number }
  | { type: 'adjust_member_approval'; delta: number }
  | { type: 'adjust_faction_approval'; faction: SPDFaction; delta: number }
  | { type: 'adjust_party_relationship'; party: Party; delta: number }
  | { type: 'adjust_coalition_stability'; delta: number }
  | { type: 'adjust_poll'; party: Party; delta: number };

export interface ActionEventTemplate {
  title: string;
  description: string;
  type: GameEvent['type'];
  policyField?: PolicyField;
}

export interface ActionOutcome {
  effects: GameEffect[];
  event: ActionEventTemplate;
  mediaNarrative?: Omit<MediaNarrative, 'id' | 'round'>;
}

export type ActionModuleId = 'press_release';

export type ActionExecution =
  | { kind: 'immediate'; outcome: ActionOutcome }
  | { kind: 'module'; moduleId: ActionModuleId };

export interface ActionCard {
  id: string;
  name: string;
  category: 'legislative' | 'media' | 'coalition' | 'economic';
  description: string;
  policyField?: PolicyField;
  /** Short player-facing summaries; the engine never interprets these. */
  preview: string[];
  /** Reforms can be played once; other cards return after four rounds. */
  once?: boolean;
  /** Either a ministry OR a negotiated policy priority can unlock a reform. */
  requirement?: { ministry: Ministry; policyCluster: PolicyCluster };
  /** Machine-readable route from card to an immediate outcome or game module. */
  execution: ActionExecution;
}

export interface GameEvent {
  id: string;
  round: number;
  title: string;
  description: string;
  type: 'crisis' | 'opportunity' | 'neutral' | 'wildcard';
  policyField?: PolicyField;
  sourceActionId?: string;
  effects?: GameEffect[];
}

// Re-export PoliticianProfile for convenience (used in cabinet context)
export type { PoliticianProfile };
