/**
 * The statutory pension insurance as a fund (vision 7: "social insurance
 * funds"; G8). Pensioners and contributors follow demography (physics: the
 * baby boomers retire whatever anyone decides), pensions follow wages and the
 * level the law guarantees (`pension_level`), contributions follow the wage
 * bill and the contribution rate, the federal grants follow wages and the
 * rate (§ 213 SGB VI), and the reserve absorbs the difference month by month.
 *
 * Every January the rate is set by the law's own formula (§ 158 SGB VI): so
 * that the reserve at the end of the year lies between 0.2 and 1.5 months of
 * spending. Rules can change what the formula works with — the guaranteed
 * level, the retirement age, a cap on the rate above which the federal budget
 * pays — but not the formula's result. The rate reaches households through
 * wages and business incomes (`distribution.ts`) and labour costs through the
 * economy's problem; a capped rate reaches the federal budget.
 *
 * Calibrated to the general pension insurance of 2024 (Bundesrechnungshof
 * 2025) and to the official projection of the rate (Rentenversicherungsbericht
 * 2025: 18.6 % through 2027, 19.8 % in 2028, 20.1 % in 2030 with the level at
 * 48 %); demography is the fitted estimate.
 */

import type { World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import type { ProgrammeBudget } from './fiscal';
import { calendarMonth, calendarYear } from './fiscal';
import { model } from './settings';

export const PENSION_RULE = 'pension_insurance';
const LEVEL_RULE = 'pension_level';

/** A rule's value in force, or its definition's reference. */
const inForce = (world: World, institution: string, parameter: string, fallback: number): number => {
  const rule = world.institutions[institution];
  return rule?.effective[parameter] ?? rule?.parameterDefinitions[parameter]?.reference ?? fallback;
};

export interface PensionFlows {
  base: number;
  contributions: number;
  grants: number;
  spending: number;
  /** Contributions the federal budget pays where a cap holds the rate below what the formula needs (€ bn a year). */
  extra: number;
}

/** The retirement age that holds this month: it follows the rule's in steps (`pension.retirementAge`), or the rule where the world keeps no fund. */
const retirementAge = (world: World, get: (id: string) => number): number =>
  world.variables['pension.retirementAge'] === undefined ? inForce(world, PENSION_RULE, 'retirementAge', 67) : get('pension.retirementAge');

/**
 * The fund's flows at a rate (€ bn a year), in the world as it is this month —
 * or, with `ahead`, with demography that many months further on (the formula
 * looks at the coming year's middle; wages scale all flows alike).
 */
export function pensionFlows(world: World, get: (id: string) => number, rate: number, needed = rate, ahead = 0): PensionFlows {
  const c = model(world).pensions;
  const years = (Math.max(0, world.meta.round - world.meta.startRound) + ahead) / 12;
  const wages = get('macro.gdp') / get('reference.macro.gdp');
  const age = retirementAge(world, get) - 67;
  // Contributors by demography and the cycle; those who retire later add their work on top (and earn the average wage).
  const contributors = Math.pow(1 + c.contributorGrowth / 100, years) * (1 - (get('macro.unemployment') - get('reference.macro.unemployment')) / 100);
  const pensioners = Math.pow(1 + c.pensionerGrowth / 100, years) * Math.max(0.2, 1 - c.agePensioners * age);
  const level = inForce(world, LEVEL_RULE, 'levelPct', 48) / (world.institutions[LEVEL_RULE]?.parameterDefinitions.levelPct?.reference ?? 48);
  // The wage bill follows nominal output, plus the work of those who retire later.
  const base = get('reference.pension.base') * wages * (1 + c.ageContributors * age);
  // A pension follows the average wage (the wage bill per contributor) and the guaranteed level.
  const spending = get('reference.pension.spending') * pensioners * (wages / Math.max(0.2, contributors)) * level;
  const startRate = get('reference.pension.rate');
  // The federal budget pays its share of a higher level through the rule's own cost (`pension_level.costs`).
  const levelGrant = (inForce(world, LEVEL_RULE, 'levelPct', 48) - (world.institutions[LEVEL_RULE]?.parameterDefinitions.levelPct?.reference ?? 48)) * (world.institutions[LEVEL_RULE]?.costs.find(cost => cost.parameter === 'levelPct')?.bnPerUnit ?? 0);
  const grants = get('reference.pension.grants') * wages * (1 + c.grantRateElasticity * (rate - startRate) / startRate) + levelGrant;
  const extra = Math.max(0, needed - rate) * base / 100;
  return { base, contributions: rate * base / 100, grants: grants + extra, spending, extra };
}

/**
 * The rate the formula sets for the coming year: within the corridor, in steps
 * of a tenth of a point. `until` is the months to that January (0 when the
 * formula runs; more for the autumn's outlook).
 */
export function formulaRate(world: World, get: (id: string) => number, rate: number, reserve: number, until = 0): number {
  const c = model(world).pensions;
  const at = (value: number) => { const flows = pensionFlows(world, get, value, value, until + 6); return reserve + flows.contributions + flows.grants - flows.spending; };
  const monthly = pensionFlows(world, get, rate, rate, until + 12).spending / 12;
  const low = c.corridorLow * monthly;
  const high = c.corridorHigh * monthly;
  const end = at(rate);
  if (end >= low && end <= high) return rate;
  // The year-end reserve is linear in the rate: solve for the bound it crosses.
  const slope = at(rate + 1) - end;
  const target = end < low ? low : high;
  const exact = rate + (target - end) / slope;
  const step = c.rateStep;
  const rounded = end < low ? Math.ceil(exact / step - 1e-9) * step : Math.floor(exact / step + 1e-9) * step;
  return Math.round(rounded * 1000) / 1000;
}

/** The fund each month (phase 26.5: after the economy, before the federal budget). */
export const pensionsMechanic: MechanicDefinition = {
  id: 'pensions', label: 'Gesetzliche Rentenversicherung', phase: 26.5,
  reads: ['macro.*', 'reference.*', 'pension.*'], writes: ['pension.*'], assumptions: [],
  capabilities: ['log'],
  run(ctx) {
    const world = ctx.world;
    if (world.variables['pension.rate'] === undefined) return;
    const get = (id: string) => ctx.get(id);
    let rate = get('pension.rate');
    let needed = get('pension.neededRate');
    let reserve = get('pension.reserve');
    let age = get('pension.retirementAge');
    // January: the retirement age moves a step towards the rule's (the cohorts it reaches), then the formula sets the year's rate;
    // a cap in force holds it, and the federal budget pays the rest.
    if (calendarMonth(world.meta.round) === 1) {
      const target = inForce(world, PENSION_RULE, 'retirementAge', 67);
      const step = model(world).pensions.agePhaseIn;
      age = Math.abs(target - age) <= step ? target : age + Math.sign(target - age) * step;
      ctx.set('pension.retirementAge', age);
      const formula = formulaRate(world, get, needed, reserve);
      const capped = cappedRate(world, formula);
      if (Math.abs(capped - rate) > 1e-9 || Math.abs(formula - needed) > 1e-9) {
        const year = calendarYear(world, world.meta.round);
        const up = capped > rate;
        ctx.appendLog({
          id: `pension:${world.meta.round}`, round: world.meta.round, kind: 'decision', actor: 'government',
          title: `Rentenbeitrag ${Math.abs(capped - rate) < 1e-9 ? 'bleibt bei' : up ? 'steigt auf' : 'sinkt auf'} ${capped.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} % (${year})`,
          description: `So verlangt es die Formel des § 158 SGB VI: Die Nachhaltigkeitsrücklage muss Ende ${year} zwischen ${model(world).pensions.corridorLow.toLocaleString('de-DE')} und ${model(world).pensions.corridorHigh.toLocaleString('de-DE')} Monatsausgaben liegen; heute sind es ${(reserve / (pensionFlows(world, get, rate).spending / 12)).toLocaleString('de-DE', { maximumFractionDigits: 1 })}.${formula > capped + 1e-9 ? ` Ohne die Obergrenze wären es ${formula.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %; den Unterschied zahlt der Bund.` : ''}`,
          tone: up ? 'negative' : 'neutral',
        });
      }
      rate = capped;
      needed = formula;
    }
    const flows = pensionFlows(world, get, rate, needed);
    const balance = flows.contributions + flows.grants - flows.spending;
    reserve += balance / 12;
    ctx.set('pension.rate', rate);
    ctx.set('pension.neededRate', needed);
    ctx.set('pension.contributions', flows.contributions);
    ctx.set('pension.grants', flows.grants);
    ctx.set('pension.spending', flows.spending);
    ctx.set('pension.balance', balance);
    ctx.set('pension.reserve', reserve);
    ctx.set('pension.reserveMonths', reserve / (flows.spending / 12));
    ctx.set('pension.extraSubsidy', flows.extra);
  },
};

/** The rate a cap in force allows, or the formula's. */
const cappedRate = (world: World, formula: number): number =>
  inForce(world, PENSION_RULE, 'rateCapActive', 0) >= 0.5 ? Math.min(formula, inForce(world, PENSION_RULE, 'rateCapPct', 20)) : formula;

export interface PensionOutlook {
  /** The rate next January, with a cap in force, and the formula's own. */
  rate: number;
  formula: number;
  /** The reserve at the end of the year, in monthly spending. */
  reserveMonths: number;
}

/**
 * What the formula will set next January, from the reserve the year is heading
 * for — the autumn's estimate (Schätzerkreis), for the briefing. A projection
 * of today's world, not a state: shocks and laws until then can change it.
 */
export function pensionOutlook(world: World): PensionOutlook | null {
  if (world.variables['pension.rate'] === undefined) return null;
  const get = (id: string) => world.variables[id] ?? 0;
  const until = 12 - calendarMonth(world.meta.round);
  const reserve = get('pension.reserve') + get('pension.balance') * until / 12;
  const formula = formulaRate(world, get, get('pension.neededRate'), reserve, until);
  return { rate: cappedRate(world, formula), formula, reserveMonths: reserve / (get('pension.spending') / 12) };
}

/** The federal budget's programmes with what it pays where a cap holds the pension rate (on the social line). */
export function withPensionSubsidy(programmes: ProgrammeBudget, get: (id: string) => number, world: World): ProgrammeBudget {
  const extra = world.variables['pension.extraSubsidy'] === undefined ? 0 : get('pension.extraSubsidy');
  return extra ? { ...programmes, spending: { ...programmes.spending, social: (programmes.spending.social ?? 0) + extra } } : programmes;
}
