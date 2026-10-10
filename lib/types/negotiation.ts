/**
 * Coalition negotiation contracts.
 * See docs/ai_context/data_model.md, Section 5 (coalition negotiation).
 *
 * The negotiation runs before the world exists, but on the same actors: the
 * partner and the player's wings judge a package by the preferences, red lines
 * and office interests they later govern with. Nothing here carries a mood or
 * aggression number; every judgement is computed from a package.
 */

import type { Ministry, Party, PolicyCluster } from './enums';

export type PriorityLevel = 'high' | 'medium' | 'low';

/** Who leads a policy cluster in the coalition agreement, and how strongly. */
export interface ClusterPriority {
  level: PriorityLevel;
  owningParty: Party;
}

/** What the parties bargain over: portfolios and the course per policy cluster. */
export interface CoalitionPackage {
  ministryAllocation: Partial<Record<Ministry, Party>>;
  policyPriorities: Record<PolicyCluster, ClusterPriority>;
}

/** The player's mandate for the delegation (set in the preparation screen). */
export interface NegotiationPrepData {
  /** Ministries the delegation fights for, most important first. The first one is declared non-negotiable. */
  ministryPriority: Ministry[];
  /** Ambition per cluster (0–100, budget 350). Scales how much the delegation cares about the cluster. */
  clusterPositions: Record<PolicyCluster, {
    ambition: number;
    /** Free-text guideline. Not interpreted yet (needs the Game Master, Milestone 3). */
    guideline: string;
  }>;
  leadNegotiators: Record<PolicyCluster, string>;
  generalStrategy: string;
  /**
   * Negotiating line, 0–100: how the delegation weighs the mandate against the
   * members' judgement of the deal (0 = push the mandate, 50 = balanced,
   * 100 = bring the members along; the preparation screen offers these three).
   */
  stance: number;
}

/** One computed reason behind a judgement, with its weight in utility points. */
export interface NegotiationReason {
  kind: 'ministry' | 'cluster' | 'red_line' | 'member_vote' | 'declared_line';
  label: string;
  /** Change in the judging party's utility (0–1 scale) against the fair package. */
  value: number;
}

export interface MemberVote {
  /** Share of yes votes, 0–1. */
  yes: number;
  /** Yes share per wing. */
  byWing: Record<string, number>;
  threshold: number;
  passed: boolean;
}

export type NegotiationMove = 'offer' | 'counter' | 'final' | 'accept' | 'renegotiate';

export interface NegotiationTurn {
  round: number;
  by: Party;
  move: NegotiationMove;
  package: CoalitionPackage;
  /** Computed reasons of the party making the move (why it asks for this). */
  reasons: NegotiationReason[];
  /** Forecast or result of the member vote for this package. */
  vote: MemberVote;
}

/** Live state of a negotiation. Pure data; the engine computes every transition. */
export interface NegotiationSession {
  round: number;
  maxRounds: number;
  turns: NegotiationTurn[];
  /** The package currently on the table and who tabled it. */
  onTable: CoalitionPackage;
  tabledBy: Party;
  status: 'open' | 'final_offer' | 'agreed' | 'vote_failed';
  /** Result of the member vote once the parties have agreed. */
  vote: MemberVote | null;
}

/** How the signed agreement starts the government (inputs to the world's calibration). */
export interface AgreementAssessment {
  /** Utilities on a 0–1 scale; `fair` values belong to the reference (Nash) package. */
  partnerUtility: number;
  partnerFairUtility: number;
  playerUtility: number;
  playerFairUtility: number;
  partnerSatisfaction: number;
  wingApproval: Record<string, number>;
  memberApproval: number;
  stability: number;
}
