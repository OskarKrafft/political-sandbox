/**
 * The world outside (data model, Section 2.12; December 14, 2026): foreign
 * crises the `geopolitics` mechanic can draw, and how a scenario sets up its
 * foreign relations. A crisis is the act of a foreign power; its chance each
 * month follows the state of the world, and its consequences flow through the
 * world's variables (vision 11.2, shortcut 3: no fixed effects at fixed dates).
 */

import type { ActorId, IssueId, VariableId } from './core';
import type { GrownIssue } from './game-master';

/** What raises a crisis's chance: a state of the world beyond a threshold. */
export interface CrisisDriver {
  variable: VariableId;
  /** The chance rises with the value above this … */
  above?: number;
  /** … or below this. */
  below?: number;
  /** Added chance per month per unit beyond the threshold. */
  slope: number;
}

export interface CrisisTemplate {
  id: string;
  /** The foreign power whose act the crisis is. */
  power: ActorId;
  /** The problem it hits at once (as an exogenous shock does). */
  issue: IssueId;
  title: string;
  description: string;
  /** Chance per month: a base and what the world adds to it. */
  hazard: { base: number; drivers: CrisisDriver[] };
  /** How it changes state variables at its strongest (a weaker one changes them less); their mechanics take it from there. */
  effects: { variable: VariableId; by: number }[];
  /** Months before the same crisis can come again. */
  cooldown: number;
}

/** A branch of industry and how it depends on trade with China and the world (December 24, 2026; T5.2). */
export interface IndustrySector {
  id: string;
  label: string;
  /** Jobs at the start, thousands. */
  jobs: number;
  /** How strongly it competes with goods from China, relative to the other branches. */
  imports: number;
  /** % of its jobs per % of exports. */
  exports: number;
  /** How hard a stop of critical raw materials hits it, relative to industry's average. */
  materials: number;
}

/** Other suppliers of critical raw materials being built up. */
export interface SupplierProject {
  /** The share of the demand they will deliver, 0–1. */
  capacity: number;
  /** The month they begin to deliver. */
  due: number;
}

/** What a truce between Russia and Ukraine rests on (December 24, 2026; T5.3). */
export interface PeaceTerms {
  /** Where the line runs: at today's front, or Russian troops leave what they took since 2022. */
  line: 'front' | 'withdrawal';
  /** Europe guarantees Ukraine's security with its own troops and weapons. */
  guarantee: boolean;
  /** Sanctions on Russia are lifted. */
  relief: boolean;
}

/** How one side answers terms: its own weighing, positive to accept, and what decided it. */
export interface TalksAnswer { power: 'ukraine' | 'russia'; accepts: boolean; margin: number; reasons: string[] }

/** The war as a course of events: fighting or a truce, terms on the table, and how the last talks ended. */
export interface WarState {
  phase: 'war' | 'ceasefire';
  /** The month the phase began. */
  since: number;
  /** The terms of the truce in force. */
  terms?: PeaceTerms;
  /** Talks under way: since when, whose terms lie on the table. */
  table?: { round: number; by: ActorId; terms: PeaceTerms };
  last?: { round: number; terms: PeaceTerms; answers: TalksAnswer[]; agreed: boolean };
}

/** Starting values for the separate accounts of Ukraine, Russia and China. */
export interface AbroadSetup {
  /** Civilians killed or injured per month in Ukraine. */
  harm: number;
  /** People from Ukraine who had to leave home, millions (inside the country and abroad). */
  displaced: number;
  /** Share of Ukraine under Russian occupation, %, today and before February 2022. */
  occupied: number;
  occupiedBefore: number;
}

/** What Berlin backs when Russia attacks in Europe (December 24, 2026; T5.3): fight back, take people out first, or negotiate. */
export type AttackCourse = 'defend' | 'evacuate' | 'negotiate';
export interface AttackState {
  since: number;
  course: AttackCourse;
  /** How the fighting ended, if it has: the troops driven out, or an agreement at the line. */
  ended?: { round: number; how: 'repelled' | 'agreed' };
}
/** How the attacked government or Moscow answers an end at today's line. */
export interface AttackAnswer { power: 'attacked' | 'russia'; accepts: boolean; margin: number; reasons: string[] }
export interface AttackSetup { crisis: CrisisTemplate }

/** A scenario's foreign relations at the start. */
export interface GeoSetup {
  /** Starting values of the `geo.*` state (Ukraine's position, Russia's pressure, …). */
  start: Record<VariableId, number>;
  /** A conflict line the scenario opens after its calibration (voters weigh it as it reaches the agenda). */
  issue?: GrownIssue;
  crises: CrisisTemplate[];
  /** Industry by branch (T5.2). */
  industry?: IndustrySector[];
  /** Ukraine, Russia and China with separate accounts (T5.3). */
  abroad?: AbroadSetup;
  /** A possible Russian attack in Europe (T5.3). */
  attack?: AttackSetup;
}

/** One UN text in the simulation. The roster is held at the scenario year. */
export interface CouncilBallot {
  name: string;
  permanent: boolean;
  vote: 'yes' | 'no' | 'abstain';
}
export interface GazaState {
  next: number;
  truce: boolean;
  /** Fractions of the model's needs, full access and hostages still held at the start. */
  supply: number;
  access: number;
  held: number;
  last?: {
    round: number;
    votes: CouncilBallot[];
    linked: number;
    israel: boolean;
    hamas: boolean;
  };
}

export interface Lab {
  name: string;
  country: string;
  /** Research index, own funding in billion €, monthly research spending, share of private adoption. */
  capability: number;
  cash: number;
  investment: number;
  share: number;
  /** Exposure to credit costs, different for each firm. */
  exposure: number;
}

export interface InternationalState {
  gaza: GazaState;
  labs: Lab[];
  /** Installed public compute in €bn at construction cost, and share of uses on the open network. */
  stock: number;
  independent: number;
}
