/**
 * AI Data Contracts — Input/Output schemas for AI calls.
 * See docs/ai_context/data_model.md Section 5.
 */

import type { Party, PolicyCluster, Ministry } from './enums';
import type { PartyIdentity, ElectionResult, ElectionManifesto } from './static-data';
import type { MediaNarrative, PartyDynamicState } from './game-state';
import type { NegotiationPrepData, NegotiationOffer } from './negotiation';

// ==========================================
// MEDIA SIMULATION
// ==========================================

export interface MediaSimulationInput {
  pressRelease: string;
  locale: 'de' | 'en';
  model: string;
  previousNarratives: MediaNarrative[];
}

export interface MediaSimulationOutput {
  bild: MediaPersonaOutput;
  taz: MediaPersonaOutput;
  faz: MediaPersonaOutput;
  analyst: {
    summary: string;
    strengths: string;
    weaknesses: string;
    recommendation: string;
  };
  /**
   * The Game Master's reading of the message: which issue, which position on
   * that issue's scale and which framing. This is an interpretation of the
   * player's own act, never a metric delta; the world computes the effects.
   */
  interpretation: PressInterpretation;
}

export type PressFrame = 'profile' | 'promise' | 'achievement' | 'conflict' | 'unity' | 'accountability' | 'listening';

export interface PressInterpretation {
  issue: string;
  /** Position on the issue's scale, 0 (low pole) to 1 (high pole). */
  stance: number;
  frame: PressFrame;
}

export interface MediaPersonaOutput {
  headline: string;
  text: string;
  sentiment: 'positive' | 'negative' | 'neutral';
}

// ==========================================
// COALITION NEGOTIATION AI
// ==========================================

export interface NegotiationAIInput {
  partnerPersona: PartyIdentity;
  partnerState: PartyDynamicState;
  playerPrep: NegotiationPrepData;
  currentOffer: NegotiationOffer;
  electionResult: ElectionResult;
  partnerManifesto: ElectionManifesto;
}

export interface NegotiationAIOutput {
  narrativeText: string;
  decision: 'accept' | 'counter' | 'walk_away';
  counterOffer?: {
    ministryAllocation: Partial<Record<Ministry, Party>>;
    policyPriorities: Record<PolicyCluster, {
      level: 'high' | 'medium' | 'low';
      owningParty: Party;
    }>;
  };
}
