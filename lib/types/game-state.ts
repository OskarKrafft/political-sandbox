/**
 * Dynamic Game State — The Engine State.
 * Single source of truth persisted in Zustand store.
 * See docs/ai_context/data_model.md for full specification.
 */

import type { Party, Ministry, PolicyCluster, PolicyField } from './enums';
import type { ElectionResult, PoliticianProfile } from './static-data';
import type { AgreementAssessment, MemberVote, NegotiationTurn } from './negotiation';
import type { CampaignState } from './campaign';
import type { ActorAct, World } from './world';

// ==========================================
// TOP-LEVEL GAME STATE
// ==========================================

export interface GameState {
  // --- Lifecycle ---
  gameStarted: boolean;
  campaign: CampaignState;
  /** The party the player leads, chosen at the start (Level 5); absent: the SPD (saves from before the choice). */
  party?: Party;
  /** The game's id in the browser's library of saves (October 28); absent in saves from before. */
  gameId?: string;
  /** When the game began, in the player's time (ms; for the library's names, never read by the engine). */
  startedAt?: number;

  // --- The world (Level 1 causal core). Null until a government is formed. ---
  world: World | null;

  // --- Time ---
  round: RoundInfo;

  // --- Player Agency ---
  actionPlayed: boolean;

  // --- Projections of the world, written only by the engine (see GameLoop.syncProjections) ---
  publicApproval: number;
  polls: Record<Party, number>;
  pollHistory: PollSnapshot[];
  mediaNarratives: MediaNarrative[];

  // --- Internal Standing (the player's party: its wings and members) ---
  factionApproval: Record<string, number>;
  memberApproval: number;

  // --- Coalition Standing ---
  partyRelationships: Record<Party, number>;

  // --- Coalition & Government ---
  election: ElectionResult;
  coalition: CoalitionState | null;
  cabinet: CabinetAssignment[];
  agreement: CoalitionAgreement | null;

  // --- Budget (placeholder for Budget Module) ---
  budget: BudgetState;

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
  number: number;  // round 0 is January 2025; the first term ends with the election in round 50 (March 2029)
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
    /** How the Game Master read the message; the engine computes the consequences. */
    interpretation?: { issue: string; stance: number; frame: string };
  };
}

export interface MediaReaction {
  sentiment: 'positive' | 'negative' | 'neutral';
  headline: string;
  summary: string;
}

export interface CoalitionState {
  isActive: boolean;
  partners: Party[];
  leadingParty: Party;
  playerRole: 'chancellor' | 'vice-chancellor' | 'opposition';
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
  /** Derived from the partner's and the members' judgement of the deal (see `assessment`). */
  stabilityAtSigning: number;
  /** How the deal starts the government; absent in saves from before the negotiation model. */
  assessment?: AgreementAssessment;
  memberVote?: MemberVote;
  protocol?: NegotiationTurn[];
}

export interface CabinetAssignment {
  ministry: Ministry;
  politicianId: string;
  party: Party;
  /** Saves from before people entered the world: the cabinet's former chemistry preview (without effect). */
  chemistry?: number;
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

export interface ActionEventTemplate {
  title: string;
  description: string;
  type: GameEvent['type'];
  policyField?: PolicyField;
}

/**
 * What a card does when played: acts of the player's party (facts such as
 * parameter changes, messages, interactions). Consequences are computed by
 * the world's mechanics; a card never carries metric deltas.
 */
export interface ActionOutcome {
  acts: ActorAct[];
  event: ActionEventTemplate;
  mediaNarrative?: Omit<MediaNarrative, 'id' | 'round'>;
}

export type ActionModuleId = 'press_release';

export type ActionExecution =
  | { kind: 'immediate'; outcome: Omit<ActionOutcome, 'mediaNarrative'> }
  | { kind: 'module'; moduleId: ActionModuleId };

export interface ActionCard {
  id: string;
  name: string;
  category: 'legislative' | 'media' | 'coalition' | 'economic';
  description: string;
  policyField?: PolicyField;
  /** Player-facing summary of what the card does (facts, not effects); the engine never interprets these. */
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
  /** What happened, as recorded by the world engine (parameter changes, messages, interactions). */
  facts?: string[];
}

// Re-export PoliticianProfile for convenience (used in cabinet context)
export type { PoliticianProfile };
