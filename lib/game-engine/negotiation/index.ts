/**
 * Coalition negotiation: public entry points.
 *
 * Contexts are pure functions of the scenario and the mandate; the one without
 * a mandate (public preferences only) is cached because the store needs it to
 * settle every agreement.
 */

import type { CoalitionAgreement } from '@/lib/types/game-state';
import type { CoalitionPackage, NegotiationPrepData } from '@/lib/types/negotiation';
import { NEGOTIATION_SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { createContext, type NegotiationContext } from './model';
import { assessAgreement, type StartingMoods } from './session';

export * from './model';
export * from './session';
export * from './describe';

let publicContext: NegotiationContext | null = null;

/** Context of the 2025 talks for a mandate (or the parties' public preferences only). */
export function negotiationContext(mandate: NegotiationPrepData | null): NegotiationContext {
  if (!mandate) {
    publicContext ??= createContext({ scenario: NEGOTIATION_SCENARIO_2025, mandate: null });
    return publicContext;
  }
  return createContext({ scenario: NEGOTIATION_SCENARIO_2025, mandate });
}

export function agreementPackage(agreement: Pick<CoalitionAgreement, 'ministryAllocation' | 'policyPriorities'>): CoalitionPackage {
  return { ministryAllocation: { ...agreement.ministryAllocation }, policyPriorities: { ...agreement.policyPriorities } };
}

/**
 * Recomputes how a negotiated agreement starts the government from the moods
 * in the game state. The store calls this so that the UI cannot pass in its
 * own numbers. Agreements without a protocol (old saves, tests) are returned
 * unchanged.
 */
export function settleAgreement(agreement: CoalitionAgreement, moods: StartingMoods): CoalitionAgreement {
  if (!agreement.protocol) return agreement;
  const assessment = assessAgreement(negotiationContext(null), agreementPackage(agreement), moods);
  return { ...agreement, assessment, stabilityAtSigning: Math.round(assessment.stability) };
}
