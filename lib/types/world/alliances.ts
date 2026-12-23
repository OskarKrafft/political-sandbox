/**
 * Alliances between a party and an interest group (vision 7.1; L10, T3).
 *
 * Both sides give what is theirs to give: the party its word to bring a law
 * by a deadline, the group part of its campaign fund for organising. Nobody
 * promises members, votes or a majority. An alliance ends by itself.
 */

import type { ActorId } from './core';

/** A rule at the value the group wants, or beyond it. */
export interface AllianceDemand { institution: string; parameter: string; value: number }

export interface Alliance {
  id: string;
  party: ActorId;
  group: ActorId;
  /** What the party promised to bring in; `from` is the rule's value when they signed, which tells the direction. */
  demand: AllianceDemand & { from: number };
  round: number;
  /** The last month of the organising effort, and the party's deadline. */
  until: number;
  /** Mio. € a month the group takes from its fund for outreach beyond its usual. */
  effort: number;
  /**
   * `running`: the party has not brought the law yet. `kept`: it has; the
   * effort runs on to `until`. `broken`: the deadline passed without it.
   * `left`: the group ended it after a law of this party's against its interest.
   */
  status: 'running' | 'kept' | 'broken' | 'left';
}
