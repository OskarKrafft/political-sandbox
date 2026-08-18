/**
 * Coalition Negotiation Module Types.
 * See docs/ai_context/data_model.md Section 4.
 */

import type { Party, Ministry, PolicyCluster } from './enums';

// ==========================================
// NEGOTIATION STATE (active during negotiation)
// ==========================================

export interface NegotiationState {
  round: number;
  maxRounds: number;
  isActive: boolean;
  partnerId: Party;

  currentOffer: NegotiationOffer;

  trust: number;
  partnerMood: {
    satisfaction: number;
    aggression: number;
  };

  history: NegotiationRoundResult[];
}

export interface NegotiationOffer {
  ministryAllocation: Partial<Record<Ministry, Party>>;
  policyPriorities: Record<PolicyCluster, {
    level: 'high' | 'medium' | 'low';
    owningParty: Party;
  }>;
}

export interface NegotiationRoundResult {
  round: number;
  text: string;
  decision: 'accept' | 'counter' | 'walk_away';
  trustChange: number;
}

// ==========================================
// NEGOTIATION PREP DATA (player's setup)
// ==========================================

export interface NegotiationPrepData {
  ministryPriority: Ministry[];
  clusterPositions: Record<PolicyCluster, {
    ambition: number;
    guideline: string;
  }>;
  leadNegotiators: Record<PolicyCluster, string>;
  generalStrategy: string;
}
