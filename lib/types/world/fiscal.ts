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
  /** The euro area and its central bank at the start (optional: worlds without it keep a fixed inflation anchor). */
  monetary?: MonetarySetup;
  /** Trade and the exchange rate at the start (L6; October 26). */
  trade?: { usTariffPct: number; eurUsd: number };
  /** The Länder and the municipalities at the start, all together (€ bn a year; G8, October 26). */
  subnational?: { laender: { revenueBn: number; spendingBn: number }; kommunen: { revenueBn: number; spendingBn: number; socialBn: number } };
  /** The general pension insurance at the start (€ bn a year; the reserve in € bn; the rate in percent; October 26). */
  pensions?: { contributionsBn: number; federalGrantsBn: number; spendingBn: number; reserveBn: number; ratePct: number };
  /**
   * The general government as the EU counts it (L3, October 28): its Maastricht debt at the start, € bn (the Länder and
   * municipalities hold what the Bund does not), and its deficit in the national accounts in the start year, percent of GDP
   * (the start calibrates the difference to the budgets: outflows behind authorisations and financial transactions).
   */
  eu?: { generalDebtBn: number; startDeficitPct: number };
  /**
   * Statutory health and long-term care insurance as funds (October 28): the health insurance's spending and federal grant
   * with the general rate and the average additional contribution of the start year (contributions cover the rest); the care
   * insurance's spending, contributions, rate and reserve; the unemployment insurance's rate for the total of contributions.
   */
  health?: {
    health: { spendingBn: number; federalGrantBn: number; generalRatePct: number; addOnPct: number };
    care: { spendingBn: number; contributionsBn: number; ratePct: number; reserveBn: number };
    unemploymentRatePct: number;
  };
}

export interface MonetarySetup {
  /** ECB deposit facility rate, percent. */
  policyRatePct: number;
  /** Euro-area inflation (HICP), percent. */
  euroInflationPct: number;
  /** Euro-area output gap, percent of potential. */
  euroOutputGapPct: number;
  /** Long-term inflation expectations in the euro area, percent. */
  expectationsPct: number;
  /** Germany's share of euro-area GDP: the weight of the German economy in the ECB's aggregates. */
  germanyShare: number;
  /** How far people trust the central bank to deliver its target (0–1). */
  credibility: number;
  /** Real policy rate that neither stimulates nor restrains demand, percent (an estimate, r*). */
  neutralRealRatePct: number;
}
