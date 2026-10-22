/**
 * AI Data Contracts — Input/Output schemas for AI calls.
 * See docs/ai_context/data_model.md Section 5.
 */

import type { PartyIdentity } from './static-data';
import type { MediaNarrative } from './game-state';
import type { NegotiationTurn } from './negotiation';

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
// COALITION NEGOTIATION VOICE (not wired yet)
// ==========================================

/**
 * A model may voice the partner's move in the talks. The engine has already
 * decided the move, the package and the reasons; the model only writes the
 * partner's words. It returns no decision, no package and no numbers.
 */
export interface NegotiationVoiceInput {
  partnerPersona: PartyIdentity;
  turn: NegotiationTurn;
  locale: 'de' | 'en';
}

export interface NegotiationVoiceOutput {
  text: string;
}
