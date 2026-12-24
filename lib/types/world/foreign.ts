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

/** A scenario's foreign relations at the start. */
export interface GeoSetup {
  /** Starting values of the `geo.*` state (Ukraine's position, Russia's pressure, …). */
  start: Record<VariableId, number>;
  /** A conflict line the scenario opens after its calibration (voters weigh it as it reaches the agenda). */
  issue?: GrownIssue;
  crises: CrisisTemplate[];
  /** Industry by branch (T5.2). */
  industry?: IndustrySector[];
}
