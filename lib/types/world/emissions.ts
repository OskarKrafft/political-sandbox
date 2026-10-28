/**
 * Greenhouse gas emissions (owner, October 27: world depth for goals): the
 * sectors of the national inventory as state, each on its own trend, moved by
 * the economy and by the rules in force. A rule declares how far it moves a
 * sector's emissions, as it declares its costs; the mechanic computes the rest.
 */

import type { AssumptionId } from './core';

/** A sector of the inventory at the start (Mt CO₂-equivalents a year). */
export interface EmissionsSector {
  id: string;
  label: string;
  /** The sector's emissions at the start (the annual rate in its first month). */
  startMt: number;
  /** Trend with the measures in force at the start (percent a year; negative = falling). */
  trendPctPerYear: number;
  /** Change of the sector's emissions per point of the output gap, as a share (industry about 1: it emits as it produces). */
  activity?: number;
}

export interface EmissionsSetup {
  /** Emissions in 1990, the base year of the targets (Mt). */
  baseYearMt: number;
  sectors: EmissionsSector[];
  /** The totals of the two years before the start, older first: the first releases report them (Mt). */
  before: [number, number];
}

/**
 * Declarative mechanic: how far a rule moves a sector's emissions at full
 * effect, as a share of the sector per unit of the parameter above its
 * reference (negative = fewer). Behaviour and capital stocks follow over
 * months (`emissions.adjustMonths`); an optional assumption scales it.
 */
export interface EmissionsEffect {
  sector: string;
  parameter: string;
  perUnit: number;
  assumption?: AssumptionId;
}
