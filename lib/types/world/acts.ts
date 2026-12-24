/**
 * Actor acts — what an actor does in a round (data model, Section 4, source 1).
 * Acts are facts. Their consequences are computed by the mechanics.
 */

import type { ActorId, IssueId, MediaChannel, NarrativeFrame } from './core';
import type { InteractionKind } from './actors';
import type { AttackCourse, PeaceTerms } from './foreign';
import type { WorldChange } from './institutions';

export type Intensity = 'low' | 'medium' | 'high';

/** 'platform' = the actor's own programme, 'policy' = current government policy. */
export type StanceSpec = number | 'platform' | 'policy';

export type ActorAct =
  /**
   * Introduces a proposal; it is enacted only if it survives its procedure.
   * `author` names another actor whose initiative the acting actor backs
   * (both count as having agreed in the coalition).
   */
  | {
    kind: 'propose'; changes: WorldChange[]; author?: ActorId; title?: string;
    /** The player's idea in their own words, when the Game Master drafted the bill (data model 3: `rawIntent`). */
    intent?: { id: string; text: string };
  }
  | {
    kind: 'communicate';
    /** Issues the message is about; 'best_record' picks the issue where the government moved most towards the actor. */
    issues: IssueId[] | 'best_record';
    stance?: StanceSpec;
    /**
     * For a message about a change on one issue (a bill's announcement,
     * standing by the bill): the course it starts from, while `stance` is
     * where the change would end. The press reads its direction as well as
     * its end point (`Narrative.from`).
     */
    from?: number;
    /**
     * Where the message moves the acting party's own profile on its issue,
     * when that differs from the story's stance. An opposition motion's story
     * is the change it asks for (`stance`, `from`), while the party's image
     * stays its programme (`'platform'`): voters know parties by their
     * programmes, not by the figures of their motions (G55, December 23,
     * 2026). Absent: the story's stance, as before.
     */
    profileStance?: StanceSpec;
    frame: NarrativeFrame;
    intensity: Intensity;
    channel: MediaChannel;
    subject?: 'self' | 'government';
  }
  | {
    kind: 'interact';
    /** An actor id, or 'wings' for every wing of the acting party. */
    target: ActorId | 'wings';
    interaction: InteractionKind;
    size: 1 | 2 | 3;
    issue?: IssueId;
  }
  | { kind: 'mobilise'; intensity: Intensity }
  /**
   * Sets the acting party's line on a pending bill where it decides next
   * (M3, third slice; owner: the player decides how the SPD votes): in the
   * coalition committee yes or no (with `scale` below 1 it agrees to a
   * softened version: the bill's changes are scaled towards the status quo),
   * in the Bundestag yes, no or a free vote. In opposition, a no in the
   * Bundesrat can name a price (December 14, 2026): the rules the party wants
   * in return, which the mediation committee tries first (Art. 77 Abs. 2 GG).
   */
  | { kind: 'line'; proposal: string; vote: PartyLine; scale?: number; price?: WorldChange[] }
  /**
   * Backs terms in the talks between Kyiv and Moscow (T5.3). Germany can change what lies on the table; whether they sign, the
   * two governments decide. Without talks under way it changes nothing.
   */
  | { kind: 'terms'; terms: PeaceTerms }
  /** Backs a course against a Russian attack in Europe (T5.3); without one it changes nothing. */
  | { kind: 'response'; course: AttackCourse };

/** A party's line on a bill: for, against, or a free vote of its members. */
export type PartyLine = 'yes' | 'no' | 'free';

/** Situation choices and cards resolve into acts plus player-facing facts. */
export interface ActDefinition {
  title: string;
  description: string;
  acts: ActorAct[];
}
