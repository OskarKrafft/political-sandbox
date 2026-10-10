/**
 * Public finances (data model 2.6 and 7): the federal budget as a table of
 * lines that a declarative mechanic evaluates every month. Budget lines are
 * scenario data, not engine code; what a rule costs or raises is declared by
 * the institution (`costs`, `revenues`).
 */

export interface BudgetLineDefinition {
  id: string;
  label: string;
  kind: 'spending' | 'revenue';
  /** Annual amount at the start of the world, € bn. */
  start: number;
  /** Nominal growth per year in percent, or 'gdp' to move with nominal GDP. */
  growth: number | 'gdp';
  /**
   * How the debt brake treats the line. 'special_fund': credit-financed
   * outside the core budget by its own constitutional authorisation
   * (Art. 143h GG); the debt brake institution decides what is exempt.
   */
  debtBrake?: 'counted' | 'special_fund';
  /** Spending a provisional budget (Art. 111 GG) may not raise. */
  discretionary?: boolean;
  /** The line is computed by the mechanic (interest), not from a baseline. */
  computed?: boolean;
}

export interface FiscalSetup {
  /** Calendar year of round 0 (round r falls in year calendarYear + ⌊r/12⌋, month r mod 12 + 1). */
  calendarYear: number;
  /** Nominal GDP at the start, € bn per year. */
  gdpBn: number;
  potentialGrowthPct: number;
  /** Real growth at the start, percent per year. */
  growthPct: number;
  outputGapPct: number;
  inflationPct: number;
  unemploymentPct: number;
  /** Yield on ten-year federal bonds, percent. */
  bondYieldPct: number;
  /** Federal debt including special funds, € bn. */
  debtBn: number;
  /** Federal interest payments at the start, € bn per year (calibrates the effective rate). */
  interestBn: number;
  /** Private households, millions (to turn € bn into € per household). */
  householdsMillion: number;
  lines: BudgetLineDefinition[];
}
