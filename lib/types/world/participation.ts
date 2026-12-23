/**
 * Rights to take part (L10, T2 and T5; data model 2.9j): a council where
 * people live, work or learn changes what organising costs a group there. It
 * makes nobody a member.
 */

import type { ActorId, AssumptionId } from './core';
import type { HomeOwner } from './housing';

export interface ParticipationRight {
  /** The parameter with how far the right goes: none at its minimum, in full at its maximum. What it was at the start (`reference`) is already in the group's members. */
  parameter: string;
  /** Where it applies: the homes of these owners, a stock that moves … */
  owners?: HomeOwner[];
  /** … or this many of those the group can organise (thousands). */
  people?: number;
  /** The group that can organise them. */
  group: ActorId;
  /** Groups that lose ground by it. For homes this is `Actor.interests.tenant_control`, which ownership moves as well. */
  against?: ActorId[];
  /** What a right does for the group is contested: the factor on its effect. Absent: `tenant_say`. */
  assumption?: AssumptionId;
  /** What the right creates, in the plural („Betriebsräte“). Absent: „Mieterräte“. */
  body?: string;
  /** Where the group then recruits („in Betrieben mit Betriebsrat“). */
  place?: string;
}
