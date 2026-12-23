/**
 * Parties as actors (M3, third slice; vision pillar 6 and Section 5: "AI-
 * controlled actors choose among their legal actions"; G15, G17).
 *
 * Every party other than the player's has an action space the engine
 * derives from the world — no authored agenda: bills towards its own ideal
 * from the whole rule vocabulary (the partner's go to the coalition
 * committee, the opposition's straight to the Bundestag) and public
 * campaigns against the government's course. A model chooses among them
 * (logged with the persons' choices) or, without one, the rules; the
 * procedures decide what becomes of a bill.
 */

import type { AllianceDemand } from './alliances';
import type { ActorId, IssueId } from './core';

export type PartyAction =
  /** Tables a bill: one rule's parameter set to a value. */
  | { kind: 'bill'; institution: string; parameter: string; value: number }
  /** Attacks the government's course on an issue in public. */
  | { kind: 'campaign'; issue: IssueId }
  /** Signs an alliance with an interest group after a defeat: the group organises, the party brings the law again (L10, T3). */
  | { kind: 'alliance'; group: ActorId; demand: AllianceDemand }
  /**
   * Answers the player's move of last month (opposition, December 7): the junior partner answers an offer
   * or a motion of the player's (`open`: leaves the door open or shows sympathy, which its senior partner holds
   * against it; `rebuff`: closes ranks), the
   * chancellor's party answers a public attack (`counter`).
   */
  | { kind: 'respond'; to: ActorId; move: 'offer' | 'attack' | 'motion'; answer: 'open' | 'rebuff' | 'counter'; issue?: IssueId; motion?: string };

export interface PartyChoice {
  party: ActorId;
  /** Null: the party does nothing of its own this month. */
  action: PartyAction | null;
  /** Why, in the party's voice (German); shown to the player. */
  reason: string;
}
