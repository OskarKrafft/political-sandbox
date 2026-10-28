/**
 * Statutory health and long-term care insurance as funds (October 28; owner
 * October 27: "world depth for goals"; vision 7: social insurance funds).
 *
 * Both follow the wage bill on the contribution side and run ahead of it on
 * the spending side: an ageing society needs more care and more medicine
 * (`health.healthExcessPct`, `health.careExcessPct`, estimates). The health
 * insurance's additional contribution is set each January so that contributions
 * and the federal grant cover the coming year's spending — what the funds and
 * the Schätzerkreis do; a cost containment rule lowers spending and leaves
 * gaps in care. The care insurance's rate is in the law: a deficit draws on the
 * reserve, and below its legal minimum the Bund lends, as in 2025 and 2026.
 * Rates above the start reach wages and business incomes (`distribution.ts`)
 * and labour costs (the economy's problem); both balances count in the general
 * government's deficit (`eu-fiscal.ts`).
 */

import type { World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { calendarMonth, calendarYear } from './fiscal';
import { model } from './settings';

export const HEALTH_RULE = 'health_insurance';
export const CARE_RULE = 'care_insurance';

const inForce = (world: World, institution: string, parameter: string, fallback: number): number => {
  const rule = world.institutions[institution];
  return rule?.effective[parameter] ?? rule?.parameterDefinitions[parameter]?.reference ?? fallback;
};
const pct = (value: number) => value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const bn = (value: number) => `${value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Mrd. €`;

/** Whether the world keeps the health and care insurance as funds. */
export const hasHealthFunds = (world: Pick<World, 'variables'>): boolean => world.variables['health.rate'] !== undefined;

export interface FundFlows {
  base: number;
  spending: number;
  grant: number;
  contributions: number;
}

/** Years since the start, with `ahead` months more (the coming year's middle for the January setting). */
const years = (world: World, ahead: number) => (Math.max(0, world.meta.round - world.meta.startRound) + ahead) / 12;

/** The health insurance's flows at a total rate (general plus additional contribution), € bn a year. */
export function healthFlows(world: World, get: (id: string) => number, rate: number, ahead = 0): FundFlows {
  const wages = get('macro.gdp') / get('reference.macro.gdp');
  const base = get('reference.health.base') * wages;
  const curb = 1 - inForce(world, HEALTH_RULE, 'spendingCurbPct', 0) / 100;
  const spending = get('reference.health.spending') * wages * Math.pow(1 + model(world).health.healthExcessPct / 100, years(world, ahead)) * curb;
  return { base, spending, grant: inForce(world, HEALTH_RULE, 'federalGrantBn', 14.5), contributions: rate * base / 100 };
}

/** The care insurance's flows at its rate in force, € bn a year. */
export function careFlows(world: World, get: (id: string) => number, ahead = 0): FundFlows & { rate: number } {
  const wages = get('macro.gdp') / get('reference.macro.gdp');
  const base = get('reference.care.base') * wages;
  const rate = inForce(world, CARE_RULE, 'ratePct', 3.6);
  const spending = get('reference.care.spending') * wages * Math.pow(1 + model(world).health.careExcessPct / 100, years(world, ahead));
  return { base, spending, grant: inForce(world, CARE_RULE, 'federalGrantBn', 0), contributions: rate * base / 100, rate };
}

/** The additional contribution that covers the coming year (from `until` months ahead, its middle six months later), in steps. */
export function neededAddOn(world: World, get: (id: string) => number, until = 0): number {
  const general = get('reference.health.generalRate');
  const flows = healthFlows(world, get, general, until + 6);
  const exact = (flows.spending - flows.grant) / flows.base * 100 - general;
  const step = model(world).health.rateStep;
  return Math.max(0, Math.round(Math.ceil(exact / step - 1e-9) * step * 1000) / 1000);
}

/** The funds each month (phase 26.6: after the pension insurance, before the federal budget). */
export const healthMechanic: MechanicDefinition = {
  id: 'health_funds', label: 'Kranken- und Pflegeversicherung', phase: 26.6,
  reads: ['macro.*', 'reference.*', 'health.*', 'care.*', 'pension.rate'], writes: ['health.*', 'care.*', 'social.*'], assumptions: [],
  capabilities: ['log'],
  run(ctx) {
    const world = ctx.world;
    if (world.variables['health.rate'] === undefined) return;
    const get = (id: string) => ctx.get(id);
    const round = world.meta.round;
    let addOn = get('health.addOn');
    const general = get('reference.health.generalRate');
    // January: the funds set the year's additional contribution so that it covers the coming year; and the care insurance's year closes.
    if (calendarMonth(round) === 1) {
      const next = neededAddOn(world, get);
      const year = calendarYear(world, round);
      if (Math.abs(next - addOn) > 1e-9) {
        ctx.appendLog({
          id: `health:${round}`, round, kind: 'decision', actor: 'government',
          title: `Zusatzbeitrag der Krankenkassen ${next > addOn ? 'steigt' : 'sinkt'} auf ${pct(next)} % (${year})`,
          description: `Die Ausgaben wachsen schneller als die Löhne; mit dem Bundeszuschuss von ${bn(inForce(world, HEALTH_RULE, 'federalGrantBn', 14.5))} braucht die Krankenversicherung zusammen ${pct(general + next)} % der beitragspflichtigen Einkommen, je zur Hälfte von Beschäftigten und Arbeitgebern.`,
          tone: next > addOn ? 'negative' : 'neutral',
        });
      }
      addOn = next;
      const loans = get('care.loans') - get('care.loansAtYearStart');
      if (loans > 0.05) {
        ctx.appendLog({
          id: `care:${round}`, round, kind: 'decision', actor: 'government',
          title: `Pflegeversicherung: Der Bund leiht ${bn(loans)} (${year - 1})`,
          description: `Der Beitrag von ${pct(inForce(world, CARE_RULE, 'ratePct', 3.6))} % deckt die Ausgaben nicht mehr; die Rücklage liegt an ihrer gesetzlichen Mindesthöhe, die Darlehen summieren sich auf ${bn(get('care.loans'))}. Ein höherer Beitrag oder ein Bundeszuschuss schließt die Lücke.`,
          tone: 'negative',
        });
      }
      ctx.set('care.loansAtYearStart', get('care.loans'));
    }
    const health = healthFlows(world, get, general + addOn);
    ctx.set('health.addOn', addOn);
    ctx.set('health.rate', general + addOn);
    ctx.set('health.spending', health.spending);
    ctx.set('health.grant', health.grant);
    ctx.set('health.contributions', health.contributions);
    ctx.set('health.balance', health.contributions + health.grant - health.spending);
    // The care insurance: the reserve absorbs the balance down to its minimum; below it the Bund lends.
    const care = careFlows(world, get);
    const balance = care.contributions + care.grant - care.spending;
    const minimum = model(world).health.careMinReserveMonths * care.spending / 12;
    let reserve = get('care.reserve') + balance / 12;
    let loans = get('care.loans');
    if (reserve < minimum) { loans += minimum - reserve; reserve = minimum; }
    ctx.set('care.rate', care.rate);
    ctx.set('care.spending', care.spending);
    ctx.set('care.grant', care.grant);
    ctx.set('care.contributions', care.contributions);
    ctx.set('care.balance', balance);
    ctx.set('care.reserve', reserve);
    ctx.set('care.loans', loans);
    const pension = world.variables['pension.rate'] === undefined ? 0 : get('pension.rate');
    ctx.set('social.contributionRate', pension + general + addOn + care.rate + get('reference.social.unemploymentRate'));
  },
};

export interface HealthOutlook {
  /** The additional contribution next January as the autumn's estimate sees it. */
  addOn: number;
}

/** The Schätzerkreis in the autumn: next January's additional contribution, from today's world (a projection, not a state). */
export function healthOutlook(world: World): HealthOutlook | null {
  if (!hasHealthFunds(world)) return null;
  const get = (id: string) => world.variables[id] ?? 0;
  return { addOn: neededAddOn(world, get, 12 - calendarMonth(world.meta.round) + 1) };
}
