/**
 * Macroeconomy and public finances (vision Section 7; data model 2.6).
 *
 * Pure formulas shared by the `economy` and `public_finances` mechanics, by
 * the legislative process (what a bill costs, whom it burdens) and by the
 * budget projection the finance ministry drafts from. The federal budget is a
 * table of lines (scenario data); what a rule costs or raises is declared by
 * its institution; the debt brake is an institution whose parameters decide
 * what borrowing is allowed. Nothing here sets an opinion or a poll.
 */

import type { BudgetLineDefinition, EffectFactor, Institution, RevenueEffect, World } from '@/lib/types/world';
import { MODEL } from './constants';
import type { Getter } from './model';
import { model, type ModelConstants } from './settings';

export type AssumptionReader = (id: string) => number;

/** The current option's value of an assumption, outside a mechanic (previews, projections). */
export function assumptionValue(world: World, id: string): number {
  const assumption = world.assumptions[id];
  if (!assumption) return 1;
  const option = assumption.options.find(candidate => candidate.id === assumption.current)
    ?? assumption.options.find(candidate => candidate.id === assumption.defaultOption);
  return option?.value ?? 1;
}

export const worldAssumptions = (world: World): AssumptionReader => id => assumptionValue(world, id);

/** Reads straight from the world (outside mechanics, where reads are not declared). */
export const directGetter = (world: World): Getter => id => {
  const value = world.variables[id];
  if (value === undefined) throw new Error(`unknown variable ${id}`);
  return value;
};

/** Calendar year of a round: round 0 is January of the scenario's first year. */
export function calendarYear(world: World, round = world.meta.round): number {
  return (world.fiscal?.calendarYear ?? 2025) + Math.floor(round / 12);
}

export const calendarMonth = (round: number): number => round % 12 + 1;

export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
/** "Dezember 2025" for a round of this world. */
export const monthLabel = (world: World, round: number): string => `${MONTHS[calendarMonth(round) - 1]} ${calendarYear(world, round)}`;

/** Lines the scenario's rules refer to by meaning. */
export const DEFENCE_LINE = 'defence';
export const INVESTMENT_LINE = 'investment';
export const INTEREST_LINE = 'interest';
export const TAX_LINE = 'taxes';
export const FALLBACK_LINE = 'other';

export interface ProgrammeBudget {
  /** Line → € bn per year that the rules add, measured from the start. */
  spending: Record<string, number>;
  /** Pure transfer to other public budgets. Exclude it from household demand. */
  transfer?: number;
  /** € bn per year of federal tax revenue the rules add. */
  federalRevenue: number;
  /** € bn per year of Länder and municipal tax revenue the rules add. */
  laenderRevenue: number;
}

/** What the rules (at the given values) add to spending and revenue, measured from the start. */
export function programmeBudget(world: World, values: (institution: Institution) => Record<string, number>, gdp: number, assumption: AssumptionReader): ProgrammeBudget {
  const lines = new Set(world.fiscal?.lines.map(line => line.id) ?? []);
  const spending: Record<string, number> = {};
  let transfer = 0;
  let federalRevenue = 0;
  let laenderRevenue = 0;
  for (const institution of Object.values(world.institutions)) {
    const current = values(institution);
    for (const cost of institution.costs) {
      const units = current[cost.parameter] - institution.parameterDefinitions[cost.parameter].reference;
      if (Math.abs(units) < 1e-12) continue;
      const amount = cost.perGdpPercent ? units * gdp / 100 * cost.bnPerUnit : units * cost.bnPerUnit;
      const line = cost.line && lines.has(cost.line) ? cost.line : FALLBACK_LINE;
      spending[line] = (spending[line] ?? 0) + amount;
    }
    for (const revenue of institution.revenues ?? []) {
      const amount = revenueAmount(institution, revenue, current, assumption);
      if (amount === 0) continue;
      if (revenue.level === 'laender' && revenue.transfer) transfer += amount;
      if (revenue.level === 'federal') federalRevenue += amount; else laenderRevenue += amount;
    }
  }
  return { spending, federalRevenue, laenderRevenue, ...(transfer ? { transfer } : {}) };
}

/** A design factor of an effect: 1 at the start, moving linearly with another parameter (never negative). */
export function effectFactor(institution: Institution, factors: EffectFactor[] | undefined, current: Record<string, number>): number {
  let factor = 1;
  for (const entry of factors ?? []) {
    const definition = institution.parameterDefinitions[entry.parameter];
    if (!definition) continue;
    factor *= Math.max(0, 1 + entry.perUnit * (current[entry.parameter] - definition.reference));
  }
  return factor;
}

/**
 * Revenue a tax raises at the given values, measured from the start: the
 * yield at the current design minus the yield at the starting design.
 */
export function revenueAmount(institution: Institution, revenue: RevenueEffect, current: Record<string, number>, assumption: AssumptionReader): number {
  const reference = institution.parameterDefinitions[revenue.parameter].reference;
  const scale = revenue.bnPerUnit * (revenue.assumption ? assumption(revenue.assumption) : 1);
  const starting = Object.fromEntries(Object.entries(institution.parameterDefinitions).map(([key, definition]) => [key, definition.reference]));
  const now = current[revenue.parameter] * effectFactor(institution, revenue.factors, current);
  const then = reference * effectFactor(institution, revenue.factors, starting);
  const amount = scale * (now - then);
  return Math.abs(amount) < 1e-12 ? 0 : amount;
}

/** Net demand impulse before the multiplier, excluding transfers to other public budgets. */
export const programmeDeficit = (programmes: ProgrammeBudget): number =>
  Object.values(programmes.spending).reduce((sum, value) => sum + value, 0) - programmes.federalRevenue - (programmes.transfer ?? 0);

/** A line's baseline at a round: the start value grown at its rate, or moved with nominal GDP. */
export function lineBaseline(world: World, get: Getter, line: BudgetLineDefinition, round: number, gdp: number): number {
  if (line.growth === 'gdp') return line.start * gdp / get('reference.macro.gdp');
  return line.start * Math.pow(1 + line.growth / 100, (round - world.meta.startRound) / 12);
}

export interface DebtBrakeAllowance {
  inForce: boolean;
  /** Structural borrowing the rule permits (share of GDP). */
  structural: number;
  /** Cyclical component: more room in a downturn, less in a boom. */
  cyclical: number;
  /** Defence spending above the threshold (Art. 109 Abs. 3 Satz 5 GG since March 2025). */
  defence: number;
  /** Special funds with their own constitutional authorisation (Art. 143h GG). */
  specialFund: number;
  /** An investment rule, if one has been enacted. */
  investment: number;
  /** Emergency credit the Bundestag has authorised for this year (Art. 115 Abs. 2 Satz 6 GG). */
  emergency: number;
  /** Financial transactions and other items, calibrated so that the 2025 budget complies. */
  other: number;
  total: number;
}

/** Reads no institution but `debt_brake` and `emergency_borrowing` (fiscalImpact's shadow worlds rely on it). */
export function debtBrakeAllowance(world: World, get: Getter, lines: Record<string, number>, gdp: number, outputGap: number, year: number): DebtBrakeAllowance {
  const rule = world.institutions.debt_brake?.effective;
  const definitions = world.fiscal?.lines ?? [];
  const specialFund = definitions.filter(line => line.debtBrake === 'special_fund').reduce((sum, line) => sum + (lines[line.id] ?? 0), 0);
  const emergencyRule = world.institutions.emergency_borrowing?.effective;
  const emergency = emergencyRule && emergencyRule.validForYear === year ? emergencyRule.amountBn : 0;
  if (!rule || rule.inForce < 0.5) {
    return { inForce: false, structural: 0, cyclical: 0, defence: 0, specialFund, investment: 0, emergency, other: 0, total: 0 };
  }
  const structural = rule.structuralLimitPct / 100 * gdp;
  const cyclical = -model(world).fiscal.cyclicalSemiElasticity * outputGap / 100 * gdp;
  const defence = Math.max(0, (lines[DEFENCE_LINE] ?? 0) - rule.defenceThresholdPct / 100 * gdp);
  const investment = rule.investmentShare * Math.max(0, lines[INVESTMENT_LINE] ?? 0);
  const other = get('calibration.debtBrakeOther');
  return {
    inForce: true, structural, cyclical, defence, specialFund, investment, emergency, other,
    total: structural + cyclical + defence + specialFund + investment + emergency + other,
  };
}

export interface BudgetFigures {
  year: number;
  /** € bn per year for every line, spending and revenue. */
  lines: Record<string, number>;
  spending: number;
  revenue: number;
  /** Revenue minus spending (negative = deficit). */
  balance: number;
  /** New federal borrowing, core budget and special funds. */
  borrowing: number;
  allowance: DebtBrakeAllowance;
  /** Borrowing beyond what the debt brake allows (0 if it complies or the rule is not in force). */
  gap: number;
  /** Room left under the debt brake (negative = gap). */
  room: number;
  laenderRevenue: number;
  /** Net deficit the rules add, for the fiscal impulse. */
  discretionary: number;
}

export interface BudgetInput {
  round: number;
  gdp: number;
  outputGap: number;
  debt: number;
  /** Average interest rate on federal debt, percent. */
  effectiveRate: number;
  programmes: ProgrammeBudget;
}

/** The federal budget for one month (annual rates) from the economy, the debt and the rules. */
export function evaluateBudget(world: World, get: Getter, input: BudgetInput): BudgetFigures {
  const definitions = world.fiscal?.lines ?? [];
  const lines: Record<string, number> = {};
  for (const line of definitions) {
    if (line.computed) continue;
    const base = lineBaseline(world, get, line, input.round, input.gdp);
    const programme = line.kind === 'spending' ? input.programmes.spending[line.id] ?? 0 : line.id === TAX_LINE ? input.programmes.federalRevenue : 0;
    lines[line.id] = base + programme;
  }
  // Spending on lines the scenario does not know falls on the fallback line.
  for (const [line, value] of Object.entries(input.programmes.spending)) {
    if (!(line in lines) && !definitions.some(definition => definition.id === line)) lines[FALLBACK_LINE] = (lines[FALLBACK_LINE] ?? 0) + value;
  }
  if (definitions.some(line => line.id === INTEREST_LINE)) lines[INTEREST_LINE] = input.effectiveRate / 100 * input.debt;
  const spending = definitions.filter(line => line.kind === 'spending').reduce((sum, line) => sum + (lines[line.id] ?? 0), 0);
  const revenue = definitions.filter(line => line.kind === 'revenue').reduce((sum, line) => sum + (lines[line.id] ?? 0), 0);
  const balance = revenue - spending;
  const borrowing = -balance;
  const year = calendarYear(world, input.round);
  const allowance = debtBrakeAllowance(world, get, lines, input.gdp, input.outputGap, year);
  const room = allowance.inForce ? allowance.total - borrowing : 0;
  return {
    year, lines, spending, revenue, balance, borrowing, allowance,
    gap: allowance.inForce ? Math.max(0, -room) : 0, room,
    laenderRevenue: input.programmes.laenderRevenue, discretionary: programmeDeficit(input.programmes),
  };
}

/** The average rate on federal debt moves towards the market yield as debt is refinanced and new debt is issued. */
export function nextEffectiveRate(rate: number, bondYield: number, debt: number, borrowing: number, coefficients: ModelConstants = MODEL): number {
  const rollover = 1 / (12 * coefficients.fiscal.averageMaturityYears);
  const fresh = Math.max(0, borrowing / 12) / Math.max(1, debt);
  return rate + (bondYield - rate) * Math.min(1, rollover + fresh);
}

export interface MacroState {
  /** Nominal potential output, € bn per year. */
  potential: number;
  outputGap: number;
  growth: number;
  inflation: number;
  unemployment: number;
  bondYield: number;
}

/** The euro area's monetary conditions as the German economy faces them (last month's ECB decision). */
export interface MonetaryConditions {
  /** ECB deposit facility rate, percent. */
  policyRate: number;
  /** Long-term inflation expectations, percent: the anchor of price setting. */
  expectations: number;
  /** Credibility of the central bank (0–1). */
  credibility: number;
}

export interface MacroInput {
  /** Change in the rules' net deficit this month, percent of GDP. */
  impulse: number;
  shockEconomy: number;
  shockEnergy: number;
  multiplier: number;
  yieldSensitivity: number;
  debtRatio: number;
  /** Absent in worlds without the ECB: inflation then returns to a fixed target and yields follow inflation. */
  monetary?: MonetaryConditions;
  /** This month's impulses from trade, the exchange rate and energy prices (points of output gap and of inflation; L6). */
  trade?: { output: number; inflation: number };
  /** Points on the yield while an EU excessive deficit procedure runs (L3). */
  edpPremium?: number;
}

/** The monetary conditions in a world that models the ECB, read through a getter. */
export function monetaryConditions(world: World, get: Getter): MonetaryConditions | undefined {
  if (world.variables['ecb.policyRate'] === undefined) return undefined;
  return { policyRate: get('ecb.policyRate'), expectations: get('macro.inflationExpectations'), credibility: get('ecb.credibility') };
}

/**
 * One month of the economy: a demand gap that closes over time and responds
 * to fiscal impulses (the multiplier assumption), the real policy rate and
 * shocks; prices move towards expected inflation (a Phillips curve anchored by
 * expectations); growth, unemployment and bond yields follow.
 */
export function stepMacro(previous: MacroState, input: MacroInput, get: Getter, coefficients: ModelConstants = MODEL): MacroState & { gdp: number } {
  const c = coefficients.fiscal;
  const monetary = input.monetary;
  const potentialGrowth = get('calibration.potentialGrowth');
  // A real rate above neutral holds demand back.
  const realRateGap = monetary ? monetary.policyRate - monetary.expectations - get('calibration.neutralRate') : 0;
  const outputGap = c.gapPersistence * previous.outputGap + input.multiplier * input.impulse
    - c.shockOutput * input.shockEconomy - c.energyShockOutput * input.shockEnergy - coefficients.monetary.rateChannel * realRateGap
    + (input.trade?.output ?? 0);
  const anchor = monetary ? monetary.expectations : c.inflationTarget;
  const inflation = previous.inflation + c.inflationAdjustment * (anchor + c.phillips * outputGap - previous.inflation)
    + c.energyShockInflation * input.shockEnergy + (input.trade?.inflation ?? 0);
  const potential = previous.potential * Math.pow(1 + (potentialGrowth + inflation) / 100, 1 / 12);
  // Annualised real growth this month, smoothed towards a year-on-year rate.
  const instant = potentialGrowth + 12 * (outputGap - previous.outputGap);
  const growth = previous.growth + (instant - previous.growth) / 6;
  const unemploymentTarget = get('calibration.naturalUnemployment') - c.okun * outputGap;
  const unemployment = previous.unemployment + c.unemploymentAdjustment * (unemploymentTarget - previous.unemployment);
  // Ten-year yields: the expected path of the ECB's rate, expected inflation and an inflation risk premium when
  // credibility is lost, plus the risk premium on federal debt (assumption). Without the ECB: actual inflation.
  const bondYield = get('reference.macro.bondYield') + input.yieldSensitivity * (input.debtRatio - get('reference.debt.ratio')) + (input.edpPremium ?? 0) + (monetary
    ? coefficients.monetary.yieldPassThrough * (monetary.policyRate - get('reference.ecb.policyRate'))
      + coefficients.monetary.expectationsYield * (monetary.expectations - get('reference.macro.inflationExpectations'))
      + coefficients.monetary.credibilityPremium * (get('reference.ecb.credibility') - monetary.credibility)
    : c.inflationYieldPassThrough * (inflation - get('reference.macro.inflation')));
  return { potential, outputGap, growth, inflation, unemployment, bondYield, gdp: potential * (1 + outputGap / 100) };
}

export interface BudgetProjection extends BudgetFigures {
  bondYield: number;
  effectiveRate: number;
  debtRatio: number;
  gdp: number;
}

/**
 * The budget as the finance ministry would project it some months ahead:
 * the rules as enacted (fully implemented), the economy returning towards
 * potential, no new decisions and no shocks.
 */
export function projectBudget(world: World, monthsAhead: number, get: Getter = directGetter(world), assumption: AssumptionReader = worldAssumptions(world)): BudgetProjection | null {
  if (!world.fiscal) return null;
  let macro: MacroState = {
    potential: get('macro.potential'), outputGap: get('macro.outputGap'), growth: get('macro.growth'),
    inflation: get('macro.inflation'), unemployment: get('macro.unemployment'), bondYield: get('macro.bondYield'),
  };
  let debt = get('debt.federal');
  let rate = get('debt.effectiveRate');
  let borrowing = get('budget.borrowing');
  let gdp = get('macro.gdp');
  let figures: BudgetFigures | null = null;
  // The ministry assumes today's monetary conditions persist.
  const monetary = monetaryConditions(world, get);
  // From model 15 the ministry holds a current EU procedure constant too.
  const edpPremium = (world.meta.start?.model ?? 1) >= 15 && world.variables['eu.excessiveDeficit'] !== undefined
    ? model(world).euFiscal.edpPremium * get('eu.excessiveDeficit') : 0;
  for (let month = 1; month <= Math.max(1, monthsAhead); month++) {
    const next = stepMacro(macro, {
      impulse: 0, shockEconomy: 0, shockEnergy: 0, multiplier: 0,
      yieldSensitivity: assumption('debt_yield_sensitivity'), debtRatio: debt / gdp * 100, monetary, edpPremium,
    }, get, model(world));
    macro = next;
    gdp = next.gdp;
    rate = nextEffectiveRate(rate, macro.bondYield, debt, borrowing, model(world));
    const base = programmeBudget(world, institution => institution.parameters, gdp, assumption);
    // What the federal budget pays above a cap on the pension rate today (pensions.ts), held for the projection.
    const extra = world.variables['pension.extraSubsidy'] ?? 0;
    const programmes = extra ? { ...base, spending: { ...base.spending, social: (base.spending.social ?? 0) + extra } } : base;
    figures = evaluateBudget(world, get, { round: world.meta.round + month, gdp, outputGap: macro.outputGap, debt, effectiveRate: rate, programmes });
    borrowing = figures.borrowing;
    debt += borrowing / 12;
  }
  return { ...figures!, bondYield: macro.bondYield, effectiveRate: rate, debtRatio: debt / gdp * 100, gdp };
}

export function yieldScenarios(world: World) {
  const assumption = world.assumptions.debt_yield_sensitivity;
  if (!assumption || !world.fiscal) return [];
  const current = worldAssumptions(world);
  return assumption.options.map(option => {
    const forecast = projectBudget(world, 12, directGetter(world), id => id === assumption.id ? option.value : current(id))!;
    return { label: option.label, selected: option.id === assumption.current, sensitivity: option.value,
      yield: forecast.bondYield, rate: forecast.effectiveRate, interest: forecast.lines.interest };
  });
}

export const municipalPart = (world: World, revenue: number) => revenue * model(world).subnational.municipalShare;

/** Months from now to the middle (July) of next calendar year: the year a budget drafted now is for. */
export function monthsToNextBudgetYear(world: World): number {
  return 12 - calendarMonth(world.meta.round) + 7;
}

/**
 * What a set of changes would do to the federal budget once fully in force,
 * € bn per year at today's GDP: how much more borrowing the debt brake would
 * count (after the exemptions the new spending enjoys, such as defence above
 * the threshold or the special fund), how far the rule itself is loosened
 * (an emergency, a reform), and what the Länder gain or lose.
 */
export interface FiscalImpact {
  /** Change in borrowing that counts against the debt brake (positive = needs financing). */
  counted: number;
  /** Change in the allowance through a change of the rules themselves (emergency, reform, abolition). */
  allowance: number;
  /** Change in special-fund spending (exempt by its own authorisation). */
  specialFund: number;
  /** Change in federal tax revenue (part of `counted`, with the opposite sign). */
  federalRevenue: number;
  laenderRevenue: number;
  /** Change in federal borrowing in all (spending minus revenue), including what the debt brake exempts (defence above its threshold, special funds). */
  borrowing: number;
}

/** The value given to abolishing the debt brake when a party weighs it: the current gap plus 5 % of GDP of room (authored). */
const ABOLITION_ROOM_SHARE = 0.05;

export function fiscalImpact(world: World, parameters: { institution: string; parameter: string; from: number; to: number }[], get: Getter = directGetter(world)): FiscalImpact | null {
  if (!world.fiscal) return null;
  const assumption = worldAssumptions(world);
  const gdp = get('macro.gdp');
  const before = (institution: Institution) => institution.parameters;
  const changed: Record<string, Record<string, number>> = {};
  for (const change of parameters) {
    changed[change.institution] = { ...(changed[change.institution] ?? world.institutions[change.institution].parameters), [change.parameter]: change.to };
  }
  const after = (institution: Institution) => changed[institution.id] ?? institution.parameters;
  const a = programmeBudget(world, before, gdp, assumption);
  const b = programmeBudget(world, after, gdp, assumption);
  const definitions = world.fiscal.lines;
  const special = new Set(definitions.filter(line => line.debtBrake === 'special_fund').map(line => line.id));
  const linesBefore = Object.fromEntries(definitions.map(line => [line.id, get(`line.${line.id}`)]));
  const linesAfter = { ...linesBefore };
  for (const line of new Set([...Object.keys(a.spending), ...Object.keys(b.spending)])) {
    linesAfter[line] = (linesAfter[line] ?? 0) + (b.spending[line] ?? 0) - (a.spending[line] ?? 0);
  }
  const spendingChange = Object.keys(linesAfter).reduce((sum, line) => sum + linesAfter[line] - (linesBefore[line] ?? 0), 0);
  const specialFund = [...special].reduce((sum, line) => sum + (linesAfter[line] ?? 0) - (linesBefore[line] ?? 0), 0);
  const borrowing = spendingChange - (b.federalRevenue - a.federalRevenue);
  // An emergency authorised for a coming budget year is judged in that year.
  const year = Math.max(calendarYear(world), changed.emergency_borrowing?.validForYear ?? 0);
  const outputGap = get('macro.outputGap');
  const allowanceUnder = (values: (institution: Institution) => Record<string, number>, lines: Record<string, number>) => {
    // debtBrakeAllowance reads only these two institutions: shadow them, not all of them.
    const institutions = { ...world.institutions };
    for (const id of ['debt_brake', 'emergency_borrowing']) {
      const institution = world.institutions[id];
      if (institution) institutions[id] = { ...institution, effective: values(institution) };
    }
    const shadow = { ...world, institutions };
    const allowance = debtBrakeAllowance(shadow, get, lines, gdp, outputGap, year);
    return allowance.inForce ? allowance.total : Number.POSITIVE_INFINITY;
  };
  const oldRules = allowanceUnder(before, linesBefore);
  const exempt = allowanceUnder(before, linesAfter);
  const newRules = allowanceUnder(after, linesAfter);
  // Without a debt brake before the change, nothing counts against a limit.
  const counted = oldRules === Number.POSITIVE_INFINITY ? 0 : borrowing - (exempt - oldRules);
  const allowance = newRules === exempt ? 0
    : newRules === Number.POSITIVE_INFINITY ? Math.max(0, get('budget.gap')) + ABOLITION_ROOM_SHARE * gdp
    : exempt === Number.POSITIVE_INFINITY ? -(Math.max(0, get('budget.gap')) + ABOLITION_ROOM_SHARE * gdp)
    : newRules - exempt;
  return { counted, allowance, specialFund, federalRevenue: b.federalRevenue - a.federalRevenue, laenderRevenue: b.laenderRevenue - a.laenderRevenue, borrowing };
}

/**
 * What the Länder would have to cut each year under their debt brake if a
 * bill changed their revenue by this much (€ bn a year, the municipalities'
 * share passed on): what it takes beyond today's room. A projection at
 * today's figures, for the preview.
 */
export function laenderCutsFor(world: World, laenderRevenue: number): number {
  const v = world.variables;
  const brake = world.institutions.debt_brake;
  if (v['laender.cuts'] === undefined || !brake || (brake.parameters.inForce ?? 1) < 0.5) return 0;
  const room = Math.max(0, v['laender.allowed'] + v['laender.balance']);
  return Math.max(0, -laenderRevenue * (1 - model(world).subnational.municipalShare) - room);
}
