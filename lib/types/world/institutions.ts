/**
 * Institutions — rules politics can change (data model, Section 2.3) — and
 * the structural world changes that alter them (Section 3).
 */

import type { DecisionRule } from './procedures';
import type { AssumptionId, InstitutionId, IssueId } from './core';
import type { EmissionsEffect } from './emissions';
import type { HousingDelivery, HousingTransfer } from './housing';
import type { ParticipationRight } from './participation';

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
  /** Budget line the spending falls on (`world.fiscal.lines`); 'other' if absent. */
  line?: string;
  /** The parameter is a share of GDP in percent: one unit costs bnPerUnit × 1 % of nominal GDP. */
  perGdpPercent?: boolean;
  /** Households who receive the spending as income (a distribution channel); absent for public goods. */
  channel?: string;
}

/**
 * A multiplicative factor on a declared effect from another parameter of the
 * same rule: factor = max(0, 1 + perUnit × (value − reference)). Lets a tax's
 * yield depend on its design (exemptions, reliefs) without new code.
 */
export interface EffectFactor {
  parameter: string;
  perUnit: number;
}

/**
 * Declarative mechanic: annual tax revenue in € bn per unit of the parameter,
 * by the level of government that receives it (Art. 106 GG). An optional
 * assumption scales the yield where research disagrees (avoidance, evasion).
 */
export interface RevenueEffect {
  /** Partner entry in an offsetting public revenue transfer. */
  transfer?: boolean;
  parameter: string;
  bnPerUnit: number;
  level: 'federal' | 'laender';
  assumption?: AssumptionId;
  factors?: EffectFactor[];
  /** Households who bear the tax (a distribution channel). */
  channel?: string;
  /** Revenue that is no higher tax, from enforcing existing law or from selling property (parties do not count it as a tax increase). */
  enforcement?: boolean;
}

/**
 * Declarative mechanic: what a rule without budget effects does to household
 * incomes (a minimum wage, rent regulation), in € per year per average
 * household per unit, through a distribution channel.
 */
export interface IncidenceEffect {
  parameter: string;
  channel: string;
  eurPerUnit: number;
  assumption?: AssumptionId;
}

export interface ReviewCondition {
  parameter: string;
  op: '>' | '>=' | '<' | '<=';
  value: number;
}

/**
 * Constitutional review (data model 2.4): when the enacted parameters meet
 * all conditions, the rule violates the constitution as the court reads it.
 * The court voids the listed parameters (they return to their value before
 * the law). Doctrine is data with its legal basis and precedent, not code.
 */
export interface ReviewRule {
  id: string;
  when: ReviewCondition[];
  /** An exception the court recognises. */
  unless?: 'recent_crisis';
  /**
   * A reading of the constitution that is contested (Level 5, October 27):
   * the rule applies only while the named assumption is set to one of these
   * options (e.g. whether the eternity clause also protects the rule for
   * amending the constitution). A player setting, not an engine constant.
   */
  assumption?: { id: string; options: string[] };
  basis: string;
  precedent: string;
  voids: string[];
  /** Individuals are affected, so any court can refer the law (Art. 100 GG) even without an applicant. */
  concrete?: boolean;
  /**
   * Who can bring the case beyond the parties (Level 5): 'laender' — the
   * rule protects the Länder's rights, so a Land government applies whatever
   * its parties think (Bund-Länder-Streit, Art. 93 Abs. 1 Nr. 3 GG; abstract
   * review, Nr. 2).
   */
  standing?: 'laender';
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
  /** Effects on household incomes beyond the budget. */
  incidence?: IncidenceEffect[];
  /** How far the rule moves the emissions of sectors (October 28); absent in older saves. */
  emissions?: EmissionsEffect[];
  /** The rule's money builds homes (L10, T2); absent: its effect phases in over the implementation lag, as in older saves. */
  delivery?: HousingDelivery;
  /** Homes change owner by this rule (L10, T2). */
  transfer?: HousingTransfer;
  /** The rule gives people a say where they live or work (L10, T2 and T5). */
  participation?: ParticipationRight;
  /** Constitutional limits the court enforces. */
  review?: ReviewRule[];
  history: InstitutionChange[];
  provenance: 'scenario' | 'generated';
  /** Procedure needed to change this institution (data model 2.3, `amendment`); absent in old saves. */
  amendment?: string;
  /** Why this procedure applies (legal basis), shown to the player. */
  amendmentBasis?: string;
  /**
   * A party statute belongs to its party: only that party's conference can
   * change it (the statutes on office and mandate, owner, October 15).
   */
  party?: string;
  /**
   * A stage this rule adds to procedures while it is in force (M4, owner
   * October 26): the body that decides it, which procedures it joins (after
   * the Bundestag), its rule, its months, and the parameters that put it in
   * force and set a suspensive veto's delay.
   */
  stage?: InstitutionStage;
  /**
   * How this rule shapes the stages of procedures while it is in force
   * (Level 5, owner October 27: procedures are institutions too). Applied in
   * order when a bill is introduced; a bill keeps the procedure it began with.
   */
  procedureRules?: ProcedureRule[];
  /**
   * A rule that governs a media outlet (L7, October 26): the parameter for the
   * share of state and party members in its supervisory boards, and the one
   * that funds it. The outlet's independence and reach follow from them.
   */
  media?: InstitutionMedia;
}

export interface InstitutionMedia {
  outlet: string;
  stateShare?: string;
  funding?: string;
}

export interface InstitutionStage {
  body: string;
  label: string;
  procedures: string[];
  rule: 'suspensive' | 'majority_cast';
  months: number;
  /** In force while this parameter stands away from its reference value (today's state when the rule was grown). */
  activeParameter: string;
  /** A suspensive veto's delay in months. */
  delayParameter?: string;
}

/**
 * A rule's hold on the stages of procedures (Level 5): which stages it
 * governs (by their decision rule, e.g. the Bundesrat's objection, two
 * thirds of the members) and how its parameter shapes them — a gate that
 * keeps the stage while the parameter is at least 0.5 and otherwise drops it
 * or turns it into the `fallback` rule, or the share of members or votes a
 * qualified majority requires.
 */
export interface ProcedureRule {
  parameter: string;
  stages: DecisionRule[];
  effect: 'gate' | 'share';
  /** A gated stage's rule when the gate is closed; absent: the stage falls away. */
  fallback?: DecisionRule;
}

/** Structural change to the world. Never a metric delta. */
export type WorldChange =
  | { kind: 'set_parameter'; institution: InstitutionId; parameter: string; value: number }
  | { kind: 'adjust_parameter'; institution: InstitutionId; parameter: string; by: number };
