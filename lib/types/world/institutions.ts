/**
 * Institutions — rules politics can change (data model, Section 2.3) — and
 * the structural world changes that alter them (Section 3).
 */

import type { AssumptionId, InstitutionId, IssueId } from './core';

export type LegalLevel =
  | 'party_statute'
  | 'agreement'
  | 'regulation'
  | 'statute'
  | 'constitution'
  | 'eu_secondary_law'
  | 'eu_treaty'
  | 'convention';

export interface ParameterDefinition {
  label: string;
  unit: string;
  min: number;
  max: number;
  /** Value at the scenario's start; effects are measured from here. */
  reference: number;
}

/** Declarative mechanic: how far the enacted rule moves government policy. */
export interface PositionEffect {
  issue: IssueId;
  parameter: string;
  perUnit: number;
}

/**
 * Declarative mechanic: monthly change of a problem at full implementation,
 * per unit of the parameter (negative = relief). An optional assumption
 * scales the effect where research disagrees.
 */
export interface ProblemEffect {
  issue: IssueId;
  parameter: string;
  perUnit: number;
  assumption?: AssumptionId;
}

/**
 * Declarative mechanic: annual federal spending in € bn per unit of the
 * parameter, on a line of the federal budget (data model 2.6 and 7).
 */
export interface CostEffect {
  parameter: string;
  bnPerUnit: number;
  /** Budget line the spending falls on (`world.budgetLines`); 'other' if absent. */
  line?: string;
  /** The parameter is a share of GDP in percent: one unit costs bnPerUnit × 1 % of nominal GDP. */
  perGdpPercent?: boolean;
}

/**
 * Declarative mechanic: annual tax revenue in € bn per unit of the parameter,
 * by the level of government that receives it (Art. 106 GG). An optional
 * assumption scales the yield where research disagrees (avoidance, evasion).
 */
export interface RevenueEffect {
  parameter: string;
  bnPerUnit: number;
  level: 'federal' | 'laender';
  assumption?: AssumptionId;
}

export interface ParameterRamp {
  from: number;
  to: number;
  startRound: number;
}

export interface InstitutionChange {
  round: number;
  parameter: string;
  from: number;
  to: number;
  sourceLogId: string;
}

export interface Institution {
  id: InstitutionId;
  label: string;
  description: string;
  legalLevel: LegalLevel;
  issue: IssueId;
  /** Enacted values. */
  parameters: Record<string, number>;
  /** Implemented values; approach the enacted ones over the implementation lag. */
  effective: Record<string, number>;
  ramps: Record<string, ParameterRamp>;
  parameterDefinitions: Record<string, ParameterDefinition>;
  implementationLag: number;
  positionEffects: PositionEffect[];
  problemEffects: ProblemEffect[];
  costs: CostEffect[];
  /** Tax revenue the rule raises or forgoes; absent in saves from before the fiscal core. */
  revenues?: RevenueEffect[];
  history: InstitutionChange[];
  provenance: 'scenario' | 'generated';
  /** Procedure needed to change this institution (data model 2.3, `amendment`); absent in old saves. */
  amendment?: string;
  /** Why this procedure applies (legal basis), shown to the player. */
  amendmentBasis?: string;
}

/** Structural change to the world. Never a metric delta. */
export type WorldChange =
  | { kind: 'set_parameter'; institution: InstitutionId; parameter: string; value: number }
  | { kind: 'adjust_parameter'; institution: InstitutionId; parameter: string; by: number };
