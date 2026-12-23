/** What a party's own voters care about and want on an issue (L10, T4; `world/voters.ts`). */

import type { ActorId } from './core';

export interface VoterView {
  /** The share of their attention the issue gets. */
  attention: number;
  /** Their wish on the issue's 0–1 scale, weighted with that attention. */
  wish: number;
}

export interface VotersState {
  /** How far parties follow their voters (the assumption `voter_responsiveness`, as of the last month). */
  follow: number;
  /** By issue and party: in the first month of the game, and what the party has heard by now. */
  start: Record<string, Record<ActorId, VoterView>>;
  now: Record<string, Record<ActorId, VoterView>>;
  /** How far parties get used to a course they did not want (the assumption `reform_habituation`, as of the last month). */
  habituation: number;
  /** By issue: the course at the start of the game, and the one people have lived with, which follows the course in force over years. */
  courses: Record<string, { start: number; lived: number }>;
}
