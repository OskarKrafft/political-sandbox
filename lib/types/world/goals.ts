/**
 * Goals (meta-model kind 2.8): the player's own aims as checkable conditions.
 *
 * The player writes a goal in their own words; a model translates it into
 * conditions over the world's variables and institutions; the engine validates
 * the translation against the world and stores it together with the model's
 * raw output, so a replay never calls the model again.
 */

import type { VariableId } from './core';

/** What a condition measures. */
export type GoalMeasure =
  /** Any world variable at the deadline: polls, approval, members, stability, problems, policy course. */
  | { kind: 'variable'; variable: VariableId }
  /** An enacted parameter of an institution (the law as passed, not its implementation ramp). */
  | { kind: 'parameter'; institution: string; parameter: string }
  /** The government is still in office at the deadline (1) or not (0). */
  | { kind: 'term_completed' };

export interface GoalCondition {
  measure: GoalMeasure;
  op: '>=' | '<=';
  target: number;
}

export interface Goal {
  id: string;
  /** The player's own words, kept verbatim. */
  text: string;
  /** How the goal is measured, in plain language (German). */
  summary: string;
  /** All must hold at the deadline. */
  conditions: GoalCondition[];
  /** Goals run to the end of the legislative period for now; later: dates and open-ended goals. */
  deadline: 'term_end';
  source: 'model' | 'suggestion' | 'legacy';
  createdRound: number;
  /** The model's raw answer and model id, stored for replay and audit. */
  interpretation?: { model: string; raw: string };
}

/** How a goal stands: at the end of the term, the balance; before, the current state. */
export interface GoalEvaluation {
  goalId: string;
  met: boolean;
  conditions: { value: number; met: boolean }[];
}
