/**
 * The Game Master's records in the world (vision Section 5; data model 3 and 5).
 *
 * The GM never writes state. What it produces becomes part of the world only
 * as a logged input, so that a replay reuses it instead of asking a model again
 * (pillar 9):
 * - a reading of the player's intent ("Ich möchte …"): the moves it proposes,
 *   each one an ordinary move of the game (a bill, a card, an assignment, an
 *   appointment) that the engine validates and previews; the gaps the world
 *   could not represent faithfully;
 * - a judgement of how firm a red line is for one actor and one bill, within
 *   bounds around the rule-based value (owner, October 2026).
 */

import type { ActorId, AssumptionOption, IssueId } from './core';
import type { CostEffect, IncidenceEffect, LegalLevel, ParameterDefinition, PositionEffect, ProblemEffect, RevenueEffect } from './institutions';
import type { EmissionsEffect } from './emissions';
import type { ParticipationRight } from './participation';
import type { PolicyCluster } from '../enums';
import type { AssignmentTask, PersonId } from './people';

/** One rule change of a bill the GM drafts: a parameter of an institution in force, set to a value. */
export interface GmBillChange {
  institution: string;
  parameter: string;
  value: number;
}

/**
 * A move the GM proposes. Every kind is a move the player could make by hand;
 * the GM only fills in what the player meant.
 */
export type GmMove =
  /** A bill (one of up to three routes): the same draft the workshop produces. */
  | { kind: 'bill'; label: string; rationale: string; title?: string; changes: GmBillChange[]; approximate?: boolean }
  /** A card from the action menu (the month's main action); a press release carries the GM's draft text. */
  | { kind: 'card'; card: string; rationale: string; text?: string }
  /** An assignment for a person in office. */
  | { kind: 'assignment'; person: PersonId; task: AssignmentTask; rationale: string }
  /** A reshuffle: a person into an office. */
  | { kind: 'appointment'; office: string; person: PersonId; rationale: string };

/** The GM's reading of an intent, validated against the world's vocabulary. */
export interface GmReading {
  /** "So verstehe ich Sie": one or two sentences. */
  summary: string;
  /** Legal level as the GM reads it (e.g. "Bundesgesetz", "Grundgesetz", "EU-Verträge", "Parteiarbeit"). */
  level: string;
  /** Legal anchors the GM names (voice, not computation: the procedure comes from the world). */
  anchors: string[];
  /** A clarifying question with answers to choose from, when the intent is ambiguous. */
  question?: { text: string; options: string[] };
  moves: GmMove[];
  /** What the world cannot (yet) represent of the idea: the work list for the rule smith (M4). */
  gaps: string[];
  /** Anything the player should know (approximations, dropped proposals). */
  note: string;
}

/** Where a reading came from: a model (with its raw answer and the request's hash) or the local search without a model. */
export interface GmProvenance {
  model: string;
  /** The reasoning effort the model answered with (`GM_REASONING`); absent for models without reasoning, the local search and older saves. */
  effort?: string;
  /** Hash of the request (prompt and vocabulary), as the data model requires for every model call. */
  hash: string;
  /** The model's answer as received (truncated for very long answers); absent for the local search. */
  raw?: string;
}

/** The GM's judgement of one red line for one actor on one bill. */
export interface RedLineJudgement {
  actor: ActorId;
  /** The red line's label (`RedLine.label`, or the tax limit's label). */
  line: string;
  /** Factor on the rule-based firmness, within the model's bounds (`gm.minFactor`–`gm.maxFactor`). */
  factor: number;
  /** Why, in German, shown to the player. */
  reason: string;
  round: number;
  /** The rule-based firmness when the GM judged (a later shift of the situation can call for a new judgement). */
  ruleFirmness: number;
  /** Model that judged. */
  model: string;
}

/**
 * A rule the world did not know, drafted by the Game Master's rule smith
 * (vision Section 5, job 3; M4, first slice, data level). It is written in the
 * world's own grammar — parameters and declarative effects on policy
 * positions, problems, the federal budget and household incomes — so that the
 * engine treats it like any rule of the scenario once it is added. The draft
 * is validated against the world and held to the scale of the scenario's own
 * rules; what the validation changed is in `notes`.
 */
/**
 * A policy dimension the world did not have, opened with a rule whose
 * conflict no issue of the world captures (M4, third slice): a citizens'
 * chamber chosen by lot is not more or less "democracy and cohesion" on the
 * scenario's axis. The parties' positions are the Game Master's estimates,
 * each with its reason; every other actor's position follows from how the new
 * conflict lines up with the world's (`related`).
 */
export interface GrownIssue {
  id: IssueId;
  label: string;
  lowPole: string;
  highPole: string;
  problemLabel: string;
  cluster: PolicyCluster;
  /** The ministry responsible (as in `WorldMeta.ministries`): who answers for the course. */
  ministry: string;
  /** Today's course on the new dimension (0 = first pole, 1 = second), the problem behind it and its monthly trend. */
  course: number;
  problem: number;
  trend: number;
  /** How the new conflict lines up with issues of the world: weights from −1 to 1, together at most 1 in absolute value. */
  related: { issue: IssueId; weight: number }[];
  /** The parties' positions (0–1) and how much the dimension matters to them, as the Game Master estimates them. */
  parties: Record<string, { ideal: number; salience?: number; reason: string }>;
}

/**
 * A body the rule creates, with a say in the procedures it names while the
 * rule is in force (M4, owner October 26): a citizens' council drawn by lot
 * with a suspensive veto, a council the parties appoint with a full one.
 */
export interface GrownBody {
  /** The assembly's actor id. */
  id: ActorId;
  label: string;
  description: string;
  members: 'lot' | 'parties';
  size: number;
  /** The procedures it joins (after the Bundestag): federal laws, consent laws, constitutional amendments. */
  procedures: string[];
  rule: 'suspensive' | 'majority_cast';
  months: number;
  /** The rule's parameter that puts the body in force, and the one that sets a suspensive veto's delay in months. */
  activeParameter: string;
  delayParameter?: string;
}

/** A port of the core mechanics a generated mechanic may feed: a problem's monthly change, or a shift of the government course. */
export type MechanicPort = 'problem' | 'course';

/**
 * A mechanic the Game Master wrote (vision 6.3; architecture B.7, decided
 * October 26: formulas the engine interprets). It belongs to a rule and
 * models what linear effects cannot: a stock that builds up, adoption that
 * spreads, a threshold. Its state is its own variables (`gen.<rule>.<name>`);
 * it reaches the world only through the core mechanics' ports, bounded and
 * traced. Before it is attached the engine runs it for ten years and checks
 * the directions the Game Master expects.
 */
export interface GeneratedMechanic {
  rule: string;
  label: string;
  description: string;
  variables: { name: string; label: string; unit: string; min: number; max: number; start: number }[];
  /**
   * Each month, in order: a variable's new value. Names in formulas:
   * `self.<variable>`, `p.<parameter>` and `ref.<parameter>` (the rule's value
   * in force and its value before), `policy.<issue>`, `problem.<issue>`,
   * `macro.growth|inflation|unemployment|outputGap`, `a.<assumption>`.
   */
  updates: { variable: string; formula: string }[];
  /** What it feeds each month into a port: a problem's change per month, or a shift of the course (a level, not a change). */
  outputs: { port: MechanicPort; issue: string; formula: string }[];
  /** Directions expected when the rule moves from today's value to its first route, checked over ten years before attachment. */
  checks: { port: MechanicPort; issue: string; direction: 'up' | 'down' }[];
  sources: string[];
}

export interface RuleDraft {
  /** The institution's id in the world (`gen_…`). */
  id: string;
  label: string;
  description: string;
  legalLevel: LegalLevel;
  /** The procedure that changes the rule (`federal_law`, `consent_law`, …) and its legal basis. */
  procedure: string;
  basis: string;
  /** The policy field the rule belongs to. */
  issue: IssueId;
  /** Months until a change takes full effect. */
  lag: number;
  parameters: Record<string, ParameterDefinition>;
  positions: PositionEffect[];
  problems: ProblemEffect[];
  costs: CostEffect[];
  revenues: RevenueEffect[];
  incidence: IncidenceEffect[];
  /** How far the rule moves the emissions of sectors (October 28); absent in drafts from before. */
  emissions?: EmissionsEffect[];
  /** A say the rule gives people where they work, live or learn (L10, T5): what organising then costs a group there. */
  participation?: ParticipationRight;
  /** What the idea means in this rule: one to three settings (the first as the idea was meant). */
  routes: { label: string; values: Record<string, number> }[];
  /** What is uncertain about the effects and what they rest on. */
  uncertainty: string;
  /**
   * The contested relationship the rule's uncertain effects rest on, when no
   * assumption of the world fits (vision 5, job 3: every extension states its
   * assumptions). It enters the world with the rule, under the rule's id; its
   * options are factors on the effects that name it, and the player chooses
   * among them like among the scenario's assumptions (pillar 4, L8).
   */
  assumption?: { id: string; question: string; options: AssumptionOption[]; defaultOption: string };
  /** A policy dimension the rule opens because no issue of the world captures its conflict; `issue` and effects may name it. */
  newIssue?: GrownIssue;
  /** A body the rule creates, deciding at its own stage of the procedures it names while the rule is in force. */
  newBody?: GrownBody;
  /** A mechanic the rule brings, as formulas (architecture B.7). */
  mechanic?: GeneratedMechanic;
  /** Where the draft simplifies (a national law for an EU regulation …), shown to the player. */
  approximation?: string;
  sources: string[];
  /** What the validation changed (bounds, dropped references). */
  notes: string[];
}
