/**
 * The ECB and the euro area (vision Section 7: "the ECB as an actor whose
 * mandate and reaction function are defined by the institutions currently in
 * force"; litmus scenario L1).
 *
 * Pure formulas for the `monetary_policy` mechanic and for previews. The rest
 * of the euro area is a second small economy next to Germany; the ECB sets one
 * rate for both by a Taylor rule whose weights come from the `ecb_mandate`
 * institution. Credibility and long-term inflation expectations follow
 * Barro–Gordon: a bank that takes instructions is expected to tolerate
 * inflation, and an attack on its independence leaves doubts in the markets'
 * memory even when it fails. How much credibility rests on independence is a
 * contested assumption (`central_bank_credibility`).
 */

import type { Proposal, World } from '@/lib/types/world';
import { MODEL } from './constants';
import type { ModelConstants } from './settings';

export const ECB_MANDATE = 'ecb_mandate';

export interface Mandate {
  /** 1 = bound by no instructions (Art. 130 TFEU), 0 = governments decide. */
  independence: number;
  /** Weight of growth and employment next to price stability (0.5 = today's hierarchy, 1 = a dual mandate). */
  outputWeight: number;
}

/** The mandate in force (effective values), or today's treaty if the world has none. */
export function mandateInForce(world: World): Mandate {
  const institution = world.institutions[ECB_MANDATE];
  return { independence: institution?.effective.independence ?? 1, outputWeight: institution?.effective.outputWeight ?? 0.5 };
}

export interface RateDecision {
  /** Where the rule would put the rate. */
  target: number;
  /** The rate after this month's decision (moves in steps of 25 basis points). */
  rate: number;
}

/**
 * The ECB's reaction function: neutral real rate plus expected inflation,
 * plus responses to euro-area inflation and the output gap. A bank steered by
 * governments responds less to inflation and keeps rates lower.
 */
export function policyRateDecision(rate: number, mandate: Mandate, input: { neutral: number; expectations: number; euroInflation: number; euroGap: number }, coefficients: ModelConstants = MODEL): RateDecision {
  const m = coefficients.monetary;
  const dependence = 1 - mandate.independence;
  const inflationResponse = mandate.independence * m.inflationResponse + dependence * m.dependentInflationResponse;
  const rule = input.neutral + input.expectations + inflationResponse * (input.euroInflation - m.inflationTarget)
    + m.outputResponse * mandate.outputWeight * input.euroGap - dependence * m.politicalDiscount;
  const target = Math.max(m.lowerBound, rule);
  const distance = target - rate;
  if (Math.abs(distance) < m.deadband) return { target, rate };
  const steps = Math.min(Math.max(1, Math.round(Math.abs(distance) / m.step)), Math.abs(distance) >= m.largeStepGap ? m.largeSteps : 1);
  return { target, rate: Math.max(m.lowerBound, rate + Math.sign(distance) * steps * m.step) };
}

/** A bill markets hear about this month: pending, or introduced and stopped within the month. */
export const announced = (world: World, proposal: Proposal): boolean =>
  proposal.status === 'pending' || (proposal.status === 'failed' && (proposal.record.at(-1)?.round ?? proposal.createdRound) === world.meta.round);

/**
 * How strongly announced bills threaten the bank's independence or mandate:
 * the loss of independence they would enact plus half the shift of its
 * mandate towards growth (0–1). Markets react on announcement, not only on
 * enactment.
 */
export function independenceThreat(world: World, proposals: Proposal[] = world.proposals ?? []): number {
  const institution = world.institutions[ECB_MANDATE];
  if (!institution) return 0;
  let threat = 0;
  for (const proposal of proposals) {
    if (!announced(world, proposal)) continue;
    for (const change of proposal.changes) {
      if (change.institution !== ECB_MANDATE) continue;
      const from = institution.parameters[change.parameter];
      const to = change.kind === 'set_parameter' ? change.value : from + change.by;
      if (change.parameter === 'independence') threat += Math.max(0, from - to);
      if (change.parameter === 'outputWeight') threat += 0.5 * Math.max(0, to - from);
    }
  }
  return Math.min(1, threat);
}

/**
 * The level credibility moves towards: what the start allows, reduced by lost
 * independence and doubts about it (scaled by the assumption) and by a track
 * record of missing the target.
 */
export function credibilityLevel(start: number, mandate: Mandate, doubt: number, euroInflation: number, strength: number, coefficients: ModelConstants = MODEL): number {
  const m = coefficients.monetary;
  const institutional = start * (1 - strength * Math.min(1, (1 - mandate.independence) + m.doubtWeight * doubt));
  const miss = Math.max(0, Math.abs(euroInflation - m.inflationTarget) - m.trackRecordTolerance);
  return Math.min(1, Math.max(0, institutional - m.trackRecordPenalty * miss));
}

/** Credibility is gained slowly and lost quickly. */
export function nextCredibility(current: number, level: number, coefficients: ModelConstants = MODEL): number {
  const m = coefficients.monetary;
  return current + (level < current ? m.credibilityLoss : m.credibilityGain) * (level - current);
}

/**
 * Long-term inflation expectations move towards an anchor: the target to the
 * extent the bank is credible, otherwise current inflation plus the bias of a
 * bank that takes instructions.
 */
export function nextExpectations(current: number, credibility: number, euroInflation: number, mandate: Mandate, coefficients: ModelConstants = MODEL): number {
  const m = coefficients.monetary;
  const anchor = credibility * m.inflationTarget + (1 - credibility) * (euroInflation + m.inflationBias * (1 - mandate.independence));
  return current + m.expectationsAdjustment * (anchor - current);
}

/** "2,25 %" */
export const formatRate = (value: number): string => `${value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
