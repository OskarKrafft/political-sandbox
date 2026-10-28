/**
 * Greenhouse gas emissions (October 28; owner October 27: "world depth for
 * goals"). Each sector of the inventory follows its trend with the measures in
 * force at the start (the Umweltbundesamt's projection), moves with the
 * economy where it emits as it produces, and with the rules in force: a rule
 * declares how far it moves a sector at full effect (`Institution.emissions`),
 * and people and capital stocks follow over `emissions.adjustMonths` — a car or
 * a boiler is replaced over years, not in the month a law passes.
 *
 * The Climate Protection Act sets the targets as a rule like any other. Each
 * month the world projects the next target year with the rules in force (as
 * the UBA's projection data do), and each March it reports the year before:
 * logged, and told by the press against the target — a gap is bad news for the
 * government, if more so in outlets that care about the climate. What follows
 * politically follows through the media and the actors, never as a fixed
 * effect.
 */

import type { EmissionsSector, Narrative, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import type { AssumptionReader } from './fiscal';
import { calendarMonth, calendarYear, worldAssumptions } from './fiscal';
import { actorsOfKind } from './model';
import { model } from './settings';

export const CLIMATE_LAW = 'climate_protection_act';
const GROWN_ASSUMPTIONS = 'gen_*';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const mt = (value: number) => Math.round(value).toLocaleString('de-DE');
const pct = (value: number) => value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Whether the world counts emissions. */
export const hasEmissions = (world: Pick<World, 'emissions' | 'variables'>): boolean => !!world.emissions && world.variables['emissions.total'] !== undefined;

/**
 * How far the rules move each sector at full effect (a share of the sector;
 * negative = fewer): the values in effect for this month's emissions, or with
 * `enacted` the values decided (a projection, by when every lag has run).
 */
export function emissionsTargets(world: World, assumption: AssumptionReader = worldAssumptions(world), enacted = false): Record<string, number> {
  const targets: Record<string, number> = Object.fromEntries((world.emissions?.sectors ?? []).map(sector => [sector.id, 0]));
  for (const institution of Object.values(world.institutions)) {
    for (const effect of institution.emissions ?? []) {
      const definition = institution.parameterDefinitions[effect.parameter];
      if (!definition || !(effect.sector in targets)) continue;
      const value = (enacted ? institution.parameters[effect.parameter] : institution.effective[effect.parameter]) ?? definition.reference;
      targets[effect.sector] += effect.perUnit * (value - definition.reference) * (effect.assumption ? assumption(effect.assumption) : 1);
    }
  }
  for (const id of Object.keys(targets)) targets[id] = clamp(targets[id], -0.95, 1);
  return targets;
}

export interface ClimateTarget {
  year: number;
  /** Reduction against 1990, percent. */
  reductionPct: number;
  /** Emissions the target allows in its year (Mt). */
  allowedMt: number;
}

/** The next target of the Climate Protection Act from a year on; null without the law. */
export function climateTarget(world: World, year: number): ClimateTarget | null {
  const law = world.institutions[CLIMATE_LAW];
  const setup = world.emissions;
  if (!law || !setup) return null;
  const value = (parameter: string) => law.parameters[parameter] ?? law.parameterDefinitions[parameter]?.reference ?? 0;
  const neutrality = Math.round(value('neutralityYear'));
  const steps = [
    { year: 2030, reductionPct: value('target2030Pct') },
    { year: 2040, reductionPct: value('target2040Pct') },
    { year: neutrality, reductionPct: 100 - model(world).emissions.residualPct },
  ].filter(step => step.year <= neutrality).sort((a, b) => a.year - b.year);
  const next = steps.find(step => step.year >= year) ?? steps[steps.length - 1];
  return { ...next, allowedMt: setup.baseYearMt * (1 - next.reductionPct / 100) };
}

/** A sector's trend in a month (rounds count from January of the start year, when the sectors' rates were set). */
export const sectorTrend = (sector: EmissionsSector, round: number): number => sector.startMt * Math.pow(1 + sector.trendPctPerYear / 100, round / 12);

/** What the world projects for the middle of a year with the rules in force at full effect and a closed output gap (Mt). */
export function projectedEmissions(world: World, year: number, targets = emissionsTargets(world, worldAssumptions(world), true)): number {
  if (!world.emissions || !world.fiscal) return 0;
  const july = (year - world.fiscal.calendarYear) * 12 + 6;
  return world.emissions.sectors.reduce((sum, sector) => sum + sectorTrend(sector, july) * (1 + targets[sector.id]), 0);
}

/** The press on the year's data: a gap to the target is bad news for the government, the more so where an outlet cares about the climate. */
function releaseStory(world: World, id: string, round: number, title: string, gap: number | null): Narrative {
  const short = gap !== null && gap > 0;
  return {
    id, round, issue: 'climate_energy', subject: world.meta.chancellorParty, stance: null, channel: 'press', sourceLogId: id,
    frame: short ? 'accountability' : 'achievement', intensity: 0.15 + Math.min(0.2, Math.abs(gap ?? 0) / 200), title,
    tones: Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => {
      const care = outlet.preferences.ideal.climate_energy ?? 0.5;
      return [outlet.id, short ? -(0.15 + 0.5 * care) : 0.1 + 0.3 * care];
    })),
  };
}

/**
 * The sectors each month (phase 31, after the economy): trend, activity, the
 * rules' effects as they work through; the year's account each January; the
 * projection for the next target year; the year's data each March.
 */
export const emissionsMechanic: MechanicDefinition = {
  id: 'emissions', label: 'Treibhausgasemissionen', phase: 31,
  reads: ['emissions.*', 'macro.outputGap', 'reference.macro.outputGap'],
  writes: ['emissions.*'], assumptions: ['carbon_price_response', GROWN_ASSUMPTIONS], capabilities: ['log', 'narratives'],
  run(ctx) {
    const world = ctx.world;
    const setup = world.emissions;
    if (!setup || !world.fiscal || world.variables['emissions.total'] === undefined) return;
    const c = model(world).emissions;
    const round = world.meta.round;
    const gap = world.variables['macro.outputGap'] === undefined ? 0 : ctx.get('macro.outputGap') - ctx.get('reference.macro.outputGap');
    const targets = emissionsTargets(world, id => ctx.assumption(id));
    let total = 0;
    for (const sector of setup.sectors) {
      const policy = ctx.get(`emissions.policy.${sector.id}`);
      const next = policy + (targets[sector.id] - policy) / Math.max(1, c.adjustMonths);
      ctx.set(`emissions.policy.${sector.id}`, next);
      const value = Math.max(0, sectorTrend(sector, round) * (1 + (sector.activity ?? 0) * gap / 100) * (1 + next));
      ctx.set(`emissions.${sector.id}`, value);
      total += value;
    }
    ctx.set('emissions.total', total);
    ctx.set('emissions.reductionPct', (1 - total / setup.baseYearMt) * 100);
    // The year's account: January closes the year before.
    const month = calendarMonth(round);
    if (month === 1) {
      ctx.set('emissions.previousYear', ctx.get('emissions.lastYear'));
      ctx.set('emissions.lastYear', ctx.get('emissions.yearToDate'));
      ctx.set('emissions.yearToDate', 0);
    }
    ctx.set('emissions.yearToDate', ctx.get('emissions.yearToDate') + total / 12);
    // The projection for the next target year, with the rules in force at full effect.
    const year = calendarYear(world, round);
    const target = climateTarget(world, year + 1);
    const projection = projectedEmissions(world, target?.year ?? year + 5, emissionsTargets(world, id => ctx.assumption(id), true));
    ctx.set('emissions.projection', projection);
    ctx.set('emissions.targetYear', target?.year ?? 0);
    ctx.set('emissions.allowed', target?.allowedMt ?? 0);
    ctx.set('emissions.gap', target ? projection - target.allowedMt : 0);
    if (month !== c.releaseMonth) return;
    // The Umweltbundesamt's data for the year before, with the projection.
    const last = ctx.get('emissions.lastYear');
    const previous = ctx.get('emissions.previousYear');
    const change = previous > 0 ? (last / previous - 1) * 100 : 0;
    const id = `emissions:${round}`;
    const shortfall = target ? projection - target.allowedMt : null;
    const title = `Treibhausgasbilanz ${year - 1}: ${mt(last)} Mio. t (${change <= 0 ? '−' : '+'}${pct(Math.abs(change))} %)${shortfall !== null && shortfall > 0 ? ` – Klimaziel ${target!.year} in Gefahr` : ''}`;
    ctx.appendLog({
      id, round, kind: 'decision', actor: world.meta.chancellorParty, title,
      description: `Das Umweltbundesamt meldet ${mt(last)} Mio. t Treibhausgase für ${year - 1}, ${pct((1 - last / setup.baseYearMt) * 100)} % weniger als 1990.${target
        ? ` Mit den Regeln, die gelten, lägen die Emissionen ${target.year} bei ${mt(projection)} Mio. t; das Klimaschutzgesetz erlaubt ${mt(target.allowedMt)} Mio. t (−${pct(target.reductionPct)} %). ${shortfall! > 0 ? `Es fehlen ${mt(shortfall!)} Mio. t: Die Bundesregierung muss nachsteuern.` : 'Das Ziel ist erreichbar.'}`
        : ''}`,
      tone: shortfall !== null && shortfall > 0 ? 'negative' : 'positive',
    });
    ctx.setNarratives([...ctx.world.narratives, releaseStory(world, id, round, title, shortfall)]);
  },
};

export interface ClimateImpact {
  /** The target year the projection is for. */
  year: number;
  /** How much the changes move the projection, Mt a year (negative = fewer). */
  changeMt: number;
  /** The projection with the changes, and what the target allows then (null without a climate law). */
  projection: number;
  allowed: number | null;
}

/** What changes to rules would do to the projection for the next target year, at full effect (a preview; nothing is enacted). */
export function climateImpact(world: World, parameters: { institution: string; parameter: string; to: number }[]): ClimateImpact | null {
  if (!hasEmissions(world) || !world.fiscal) return null;
  const institutions = { ...world.institutions };
  for (const change of parameters) {
    const institution = institutions[change.institution];
    if (!institution) continue;
    institutions[change.institution] = { ...institution, parameters: { ...institution.parameters, [change.parameter]: change.to }, effective: { ...institution.effective, [change.parameter]: change.to } };
  }
  const after: World = { ...world, institutions };
  const year = calendarYear(world, world.meta.round) + 1;
  const target = climateTarget(after, year);
  const targetYear = target?.year ?? climateTarget(world, year)?.year ?? year + 5;
  const projection = projectedEmissions(after, targetYear);
  const changeMt = projection - projectedEmissions(world, targetYear);
  if (Math.abs(changeMt) < 0.5 && (target?.allowedMt ?? 0) === (climateTarget(world, year)?.allowedMt ?? 0)) return null;
  return { year: targetYear, changeMt, projection, allowed: target?.allowedMt ?? null };
}
