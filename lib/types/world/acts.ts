/**
 * Actor acts — what an actor does in a round (data model, Section 4, source 1).
 * Acts are facts. Their consequences are computed by the mechanics.
 */

import type { ActorId, IssueId, MediaChannel, NarrativeFrame } from './core';
import type { InteractionKind } from './actors';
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
  | { kind: 'mobilise'; intensity: Intensity };

/** Situation choices and cards resolve into acts plus player-facing facts. */
export interface ActDefinition {
  title: string;
  description: string;
  acts: ActorAct[];
}
