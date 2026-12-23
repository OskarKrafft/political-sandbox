/**
 * Procedures and proposals (data model, Sections 2.4 and 3).
 *
 * A proposal is how a change enters the world: it names the structural
 * changes it would make and moves through the procedure that the changed
 * institutions require. At every stage actors decide by their own motives
 * and the procedure's rule; the proposal is enacted only if it survives
 * every stage. Nothing here decides an outcome by fiat.
 */

import type { ActorId } from './core';
import type { WorldChange } from './institutions';
import type { RedLineJudgement } from './game-master';
import type { Amendment, Dissent, Talk, Voice } from './people';
import type { PartyLine } from './acts';

export type StageKind = 'coalition' | 'cabinet' | 'bundestag' | 'bundesrat' | 'party_conference' | 'court'
  /** The other EU member states (intergovernmental conference, ratification). */
  | 'member_states'
  /** A body the world grew (an `assembly` actor, named by the stage), e.g. a citizens' council (M4, owner October 26). */
  | 'body'
  /** The European Commission takes up an initiative and proposes it, or not (ordinary legislative procedure, Art. 294 AEUV). */
  | 'commission'
  /** The European Parliament, by its political groups. */
  | 'european_parliament'
  /** The Council of the EU: the 27 governments, Germany's decided by its coalition. */
  | 'council';

export type DecisionRule =
  /** Every governing party consents (coalition committee). */
  | 'unanimity'
  /** Passes once the stage before it passed (cabinet decision on an agreed draft). */
  | 'formal'
  /** More yes than no votes. */
  | 'majority_cast'
  /** More than half of all members. */
  | 'absolute_majority'
  /** Two thirds of all members. */
  | 'two_thirds_members'
  /** The Bundesrat may object with an absolute majority; the Bundestag overrides with an absolute majority of its members. */
  | 'objection'
  /** An absolute majority of all votes in favour. */
  | 'consent'
  /** Two thirds of all votes in favour. */
  | 'two_thirds_votes'
  /** A court applies the constitution's review rules (data model 2.4: judicial review). */
  | 'judicial_review'
  /** Every member state ratifies in its own procedure (parliament, in some a referendum). */
  | 'ratification'
  /**
   * The body may object with a majority of the votes cast; an objection delays
   * the next stage by the months its rule sets and never stops the bill (a
   * suspensive veto, like the House of Lords' since 1949).
   */
  | 'suspensive'
  /** The Commission proposes if the initiative brings it closer to its goals. */
  | 'initiative'
  /** The Council's qualified majority: 55 % of the member states with 65 % of the population; a blocking minority needs four states (Art. 16 Abs. 4 EUV). */
  | 'qualified_majority';

export interface ProcedureStage {
  kind: StageKind;
  label: string;
  rule: DecisionRule;
  /**
   * Typical duration in months. A stage of 0 months is decided in the same
   * month as the stage before it (an expedited procedure).
   */
  months: number;
  /** A `body` stage: the assembly that decides it. */
  body?: ActorId;
  /** A suspensive veto's delay: the months a rule in force sets (read when the body objects). */
  delay?: { institution: string; parameter: string };
  /** A qualified majority's share of the members or votes, as a rule in force sets it (default two thirds, Art. 79 Abs. 2 GG). */
  share?: number;
}

/**
 * A procedure is an institution too (Level 5, October 27): rules in force
 * shape its stages (`Institution.procedureRules`, `Institution.stage`), and
 * a variant shaped by them is registered under its own id, so that a bill
 * keeps the procedure it began with.
 */
export interface Procedure {
  id: string;
  label: string;
  /** How the procedure is named when it joins another one in a package ("Notlagenbeschluss"); defaults to the label. */
  addendum?: string;
  legalBasis: string;
  stages: ProcedureStage[];
}

export type Vote = 'yes' | 'no' | 'abstain';

export interface ActorVote {
  vote: Vote;
  /** Seats or Bundesrat votes. */
  weight: number;
  /** Why the actor voted this way, in plain language. */
  reason: string;
}

export interface StageRecord {
  stage: number;
  kind: StageKind;
  round: number;
  passed: boolean;
  /** One line on the result. */
  note: string;
  /** Months the next stage waits after a suspensive veto. */
  delay?: number;
  votes?: {
    byActor: Record<ActorId, ActorVote>;
    yes: number;
    no: number;
    abstain: number;
    /** Votes needed under the stage's rule. */
    required: number;
    /** All members or votes of the body. */
    total: number;
  };
  /**
   * What each party that judged the bill weighed, kept where it failed so that
   * a later attempt can be compared (L10, T4). Absent for a stage that passed,
   * a stage that weighs nothing and in games decided before December 24, 2026.
   */
  weighed?: Record<ActorId, Weighed>;
}

/** A party's judgement as a sum: at or above 0 it agrees. */
export interface Weighed {
  margin: number;
  /** What added to it, by kind (`JudgementPart` in `world/legislation.ts`). */
  parts: Record<string, number>;
}

export interface Proposal {
  id: string;
  title: string;
  author: ActorId;
  changes: WorldChange[];
  procedure: string;
  /** Index of the current stage. */
  stage: number;
  stageStartedRound: number;
  status: 'pending' | 'enacted' | 'failed';
  createdRound: number;
  /** The logged act that introduced the proposal. */
  sourceLogId: string;
  /** Governing parties that consented when it was introduced (e.g. the player agreeing to a partner initiative). */
  agreedBy: ActorId[];
  record: StageRecord[];
  /** Campaigns interest groups run for or against it while it is pending. */
  campaigns?: {
    actor: ActorId;
    stance: 'for' | 'against';
    /** What it presses with, fixed at the launch: what later happens to the group does not change it. */
    strength: number;
    round: number;
    /** Mio. € it took from the group's campaign fund, how the group's members scaled it and the share of a full campaign the fund paid for (L10, T1); absent for a group with a fixed weight. */
    cost?: number;
    members?: number;
    funded?: number;
  }[];
  /** Talks the player's people held with its deciders (data model 2.10). */
  talks?: Talk[];
  /** Changes made to it while pending, after a talk. */
  amendments?: Amendment[];
  /** The Game Master's judgements of red lines it crosses (the latest per actor and line counts). */
  judgements?: RedLineJudgement[];
  /** Persons who spoke for or against it in public (G29). */
  voices?: Voice[];
  /** Members of parliament who break ranks at its next Bundestag vote (G29). */
  dissent?: Dissent[];
  /** The line a party's leadership set on the bill (M3, third slice): it decides that party's vote where the party decides. */
  lines?: Partial<Record<ActorId, PartyLine>>;
  /** The mediation committee (Art. 77 Abs. 2 GG) proposed this compromise after the Bundesrat refused its consent: the share of the original changes it keeps (and whose price it paid). Once mediated, a bill that fails again fails for good. */
  mediated?: { round: number; scale: number; price?: ActorId };
  /** The price a party named with its no in the Bundesrat (December 14, 2026): the rules it wants in return; the mediation committee tries a package with them first. */
  prices?: Partial<Record<ActorId, WorldChange[]>>;
  /** The player's idea in their own words, when the bill came from the Game Master. */
  intent?: { id: string; text: string };
  /** What the party conference decided on a wing's motion about this bill (December 2026); 'adopted' binds the leadership: no amendment that softens it. */
  conference?: { wing: ActorId; round: number; outcome: 'adopted' | 'amended' | 'rejected' | 'referred' };
  /**
   * What the bill gives its author in the rules of competition (seats, the
   * court; decision units at the polls of the month it was introduced): a
   * norm-breaking record voters remember (L7, October 26). Absent for bills
   * that do not touch those rules.
   */
  powerGain?: number;
  /**
   * The promises the law broke when it was enacted (October 27): each party's
   * red line it crossed where the party authored it or voted for it. Stamped
   * once; empty when it broke none.
   */
  brokenPromises?: { party: string; label: string }[];
}
