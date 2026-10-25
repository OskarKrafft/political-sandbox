/**
 * Coalition negotiation: public entry points.
 *
 * Contexts are pure functions of the scenario and the mandate; the one without
 * a mandate (public preferences only) is cached because the store needs it to
 * settle every agreement.
 */

import type { CoalitionAgreement } from '@/lib/types/game-state';
import { PARTY_COLORS } from '@/lib/types/enums';
import type { CoalitionPackage, NegotiationPrepData } from '@/lib/types/negotiation';
import { NEGOTIATION_SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { createContext, type NegotiationContext, type NegotiationScenario } from './model';
import { assessAgreement, type StartingMoods } from './session';

export * from './model';
export * from './session';
export * from './describe';

let publicContext: NegotiationContext | null = null;

/**
 * Context of the talks for a mandate (or the parties' public preferences
 * only): the 2025 talks, or a later term's (`negotiationScenarioFor` in
 * `lib/game-engine/formation.ts`, several terms).
 */
export function negotiationContext(mandate: NegotiationPrepData | null, scenario: NegotiationScenario = NEGOTIATION_SCENARIO_2025): NegotiationContext {
  if (scenario !== NEGOTIATION_SCENARIO_2025) return createContext({ scenario, mandate });
  if (!mandate) {
    publicContext ??= createContext({ scenario: NEGOTIATION_SCENARIO_2025, mandate: null });
    return publicContext;
  }
  return createContext({ scenario: NEGOTIATION_SCENARIO_2025, mandate });
}

/** The colour of a party in the talks (its token, or muted for a party without one). */
export const partyColour = (party: string): string => (PARTY_COLORS as Record<string, string>)[party] ?? 'var(--color-muted-foreground)';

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
