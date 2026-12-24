/**
 * Trade with China as something that divides (December 24, 2026; roadmap
 * T5.2, G51, L6): the same wave of cheap goods makes shopping cheaper for
 * everyone and takes jobs from those who make the goods here.
 *
 * A wave (`geo.chinaSurge`, a crisis that is China's act) lowers import
 * prices within months; the competition reaches factories over years. Each
 * branch loses jobs by how much it competes with those goods, how much it
 * exports and how much it needs China's raw materials. Households get the
 * price through what they buy (channel `consumption`) and the lost wages
 * through who works in industry (channel `industry`). How many jobs the same
 * wave costs is contested (`china_shock`).
 *
 * EU duties take the price advantage back: shoppers pay, competing branches
 * keep work, and Beijing answers, which costs exports. Nothing here says
 * whether that is worth it.
 *
 * De-risking pays for other suppliers. They deliver only after
 * `supplierMonths`; until then an export stop hits as hard as before, and
 * without the money they leave again (`stepSuppliers`, called by
 * `geopolitics`).
 *
 * `industryForecast` and `tradeAmounts` run the same step the mechanic runs,
 * so a preview shows what the simulation then does. A game begun before has
 * no `World.industry` and plays as it did.
 */

import type { AssumptionReader } from './fiscal';
import type { Driver, IndustrySector, Institution, SupplierProject, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { model } from './settings';

/** The model version (`WorldStart.model`) from which trade with China reaches prices, branches and suppliers. */
export const CHINA_TRADE_SINCE = 10;
/** The distribution channel through which industrial jobs reach households. */
export const INDUSTRY_CHANNEL = 'industry';
export const CHINA_TARIFFS = 'eu_china_tariffs';
export const DERISKING = 'china_derisking';

const EPS = 1e-9;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

type RuleValues = (institution: Institution) => Record<string, number>;
const ruleValue = (world: World, values: RuleValues, id: string, parameter: string): number => {
  const institution = world.institutions[id];
  return institution ? values(institution)[parameter] ?? institution.parameterDefinitions[parameter].reference : 0;
};
const tariffIn = (world: World, values: RuleValues) => ruleValue(world, values, CHINA_TARIFFS, 'pct');
const inForce: RuleValues = institution => institution.effective;

/** What the tension with China moves towards beyond its start: de-risking and duties on its goods raise it, a better relation eases it. */
export function tensionDrivers(world: World, derisking: number, tariff: number, relation: number): { derisk: number; tariff: number; relation: number } {
  const g = model(world).geo;
  const start = world.institutions[DERISKING]?.parameterDefinitions.level?.reference ?? 0;
  return { derisk: g.chinaDerisk * (derisking - start), tariff: model(world).chinaTrade.tariffTension * tariff / 100, relation: -g.chinaRelation * relation };
}

// ------------------------------------------------------------------
// Second suppliers
// ------------------------------------------------------------------

/**
 * One month of other suppliers: what is finished delivers, what the rule pays
 * for beyond that begins to be built, and what nobody pays for any more
 * shrinks. Projects begun are finished.
 */
export function stepSuppliers(world: World, projects: SupplierProject[], available: number, paid: number): { projects: SupplierProject[]; available: number } {
  const c = model(world).chinaTrade;
  const round = world.meta.round;
  const open = projects.filter(project => project.due > round);
  let next = available + projects.reduce((sum, project) => project.due <= round ? sum + project.capacity : sum, 0);
  if (next > paid) next -= c.supplierFade * (next - paid);
  const missing = paid - next - open.reduce((sum, project) => sum + project.capacity, 0);
  if (missing > EPS) open.push({ capacity: missing, due: round + c.supplierMonths });
  return { projects: open, available: clamp(next) };
}

// ------------------------------------------------------------------
// Prices, competition, jobs
// ------------------------------------------------------------------

interface IndustryState {
  /** Import prices of Chinese goods against the start, %. */
  price: number;
  /** How far the wave's competition has reached factories, 0–1. */
  pressure: number;
  /** Jobs per branch against the start, %. */
  change: number[];
}
interface IndustryInput { surge: number; tariff: number; exportGap: number; supplyHit: number; shock: number }

/** A branch's weight in import competition, relative to industry's average. */
function importWeights(sectors: IndustrySector[]): number[] {
  const jobs = sectors.reduce((sum, sector) => sum + sector.jobs, 0) || 1;
  const average = sectors.reduce((sum, sector) => sum + sector.jobs * sector.imports, 0) / jobs || 1;
  return sectors.map(sector => sector.imports / average);
}

/** What each cause takes from a branch in the long run, % of its jobs (negative: lost). */
const branchTargets = (world: World, sector: IndustrySector, weight: number, pressure: number, input: IndustryInput) => {
  const c = model(world).chinaTrade;
  return {
    imports: -input.shock * c.industryLossPct * weight * pressure,
    exports: sector.exports * input.exportGap,
    supply: -c.supplyLossPct * sector.materials * input.supplyHit,
  };
};

/** One month, for the mechanic and for every preview. */
function stepIndustry(world: World, sectors: IndustrySector[], weights: number[], state: IndustryState, input: IndustryInput): IndustryState {
  const c = model(world).chinaTrade;
  const cheaper = c.surgePricePct * input.surge;
  const pressure = state.pressure + c.competitionAdjust * (Math.max(0, cheaper - input.tariff) / c.surgePricePct - state.pressure);
  return {
    price: state.price + c.priceAdjust * (input.tariff - cheaper - state.price),
    pressure,
    change: sectors.map((sector, index) => {
      const target = branchTargets(world, sector, weights[index], pressure, input);
      return state.change[index] + c.jobsAdjust * (target.imports + target.exports + target.supply - state.change[index]);
    }),
  };
}

const jobsOf = (sectors: IndustrySector[], change: number[]) => sectors.reduce((sum, sector, index) => sum + sector.jobs * change[index] / 100, 0);
const stateOf = (world: World, sectors: IndustrySector[]): IndustryState => ({
  price: world.variables['industry.importPrices'], pressure: world.variables['industry.pressure'],
  change: sectors.map(sector => world.variables[`industry.change.${sector.id}`]),
});

/** Prices and jobs after `forecastMonths` with the rules at these values from now on; everything else as it is today. */
function runForward(world: World, sectors: IndustrySector[], values: RuleValues, shock: number): IndustryState {
  const m = model(world);
  const { chinaTrade: c, geo: g, trade: t } = m;
  const v = world.variables;
  const weights = importWeights(sectors);
  const tariff = tariffIn(world, values);
  const pull = tensionDrivers(world, ruleValue(world, values, DERISKING, 'level'), tariff, 0);
  let state = stateOf(world, sectors);
  let surge = v['geo.chinaSurge'];
  // Only what the rules change matters for a comparison: tension and exports as deviations from where today's course leads.
  let tension = 0;
  let exports = 0;
  for (let month = 0; month < c.forecastMonths; month++) {
    tension += g.chinaAdjust * (pull.derisk + pull.tariff - tension);
    surge *= 1 - c.surgeDecay;
    state = stepIndustry(world, sectors, weights, state, { surge, tariff, exportGap: exports, supplyHit: 0, shock });
    exports += t.adjustment * (-g.chinaShare * g.tensionExports * tension - exports);
  }
  return state;
}

/** € bn a year households pay less (negative: more) for goods at this import price. */
const savedBn = (world: World, price: number): number => {
  const c = model(world).chinaTrade;
  return -price / 100 * c.importsBn * c.consumerShare * c.passThrough;
};
/** € bn a year of net income that this change in jobs (thousands) brings or takes. */
const wagesBn = (world: World, jobs: number): number => jobs * 1000 * model(world).chinaTrade.netLossEur * 12 / 1e9;

/** Whether the rules that bear on trade with China stand at these values anyway. */
const asInForce = (world: World, values: RuleValues) =>
  Math.abs(tariffIn(world, values) - tariffIn(world, inForce)) < EPS && Math.abs(ruleValue(world, values, DERISKING, 'level') - ruleValue(world, inForce, DERISKING, 'level')) < EPS;

/**
 * € bn a year trade with China adds to households at the given rules: today's
 * prices and jobs, plus what other values than those in force would change
 * within `forecastMonths`.
 */
export function tradeAmounts(world: World, values: RuleValues, assumption: AssumptionReader): { consumption: number; industry: number } {
  const sectors = world.industry;
  if (!sectors) return { consumption: 0, industry: 0 };
  let { price } = stateOf(world, sectors);
  let jobs = world.variables['industry.jobs'];
  if (!asInForce(world, values)) {
    const shock = assumption('china_shock');
    const [then, now] = [runForward(world, sectors, values, shock), runForward(world, sectors, inForce, shock)];
    price += then.price - now.price;
    jobs += jobsOf(sectors, then.change) - jobsOf(sectors, now.change);
  }
  return { consumption: savedBn(world, price), industry: wagesBn(world, jobs) };
}

/** Industrial jobs (thousands) more or fewer after `forecastMonths` with these changes than without them. */
export function industryForecast(world: World, changes: { institution: string; parameter: string; to: number }[], shock?: number): number {
  const sectors = world.industry;
  if (!sectors || !changes.some(change => change.institution === CHINA_TARIFFS || change.institution === DERISKING)) return 0;
  const reading = shock ?? world.assumptions.china_shock?.options.find(option => option.id === world.assumptions.china_shock.current)?.value ?? 1;
  const values: RuleValues = institution => changes.reduce((sum, change) => change.institution === institution.id ? { ...sum, [change.parameter]: change.to } : sum, institution.parameters);
  const jobs = (at: RuleValues) => jobsOf(sectors, runForward(world, sectors, at, reading).change);
  return jobs(values) - jobs(institution => institution.parameters);
}

/** Prices, competition and jobs of the month (phase 23: after the world outside, before trade and the economy). */
export const industryMechanic: MechanicDefinition = {
  id: 'industry', label: 'Industrie und Handel mit China', phase: 23,
  reads: ['industry.*', 'geo.chinaSurge', 'geo.supplyHit', 'trade.exportGap'], writes: ['industry.*'], assumptions: ['china_shock'],
  capabilities: ['trace'],
  run(ctx) {
    const world = ctx.world;
    const sectors = world.industry;
    if (!sectors) return;
    const c = model(world).chinaTrade;
    const before = stateOf(world, sectors);
    const input: IndustryInput = {
      surge: ctx.get('geo.chinaSurge'), tariff: tariffIn(world, inForce), shock: ctx.assumption('china_shock'),
      // What exporters sold last month: trade comes after industry.
      exportGap: ctx.get('trade.exportGap'), supplyHit: ctx.get('geo.supplyHit'),
    };
    const weights = importWeights(sectors);
    const next = stepIndustry(world, sectors, weights, before, input);
    ctx.set('industry.importPrices', next.price);
    ctx.set('industry.pressure', next.pressure);
    sectors.forEach((sector, index) => ctx.set(`industry.change.${sector.id}`, next.change[index]));
    const [jobsBefore, jobs] = [ctx.get('industry.jobs'), jobsOf(sectors, next.change)];
    ctx.set('industry.jobs', jobs);
    // Output follows competition as a level, like an export gap (the gap's own persistence carries the rest); exports and stalled supply chains
    // reach output through `trade`. Prices reach inflation when they change.
    const gapPersistence = model(world).fiscal.gapPersistence;
    const output = (pressure: number) => -input.shock * c.industryLossPct * pressure * c.outputPerIndustry;
    ctx.set('industry.outputImpulse', output(next.pressure) - gapPersistence * output(before.pressure));
    ctx.set('industry.inflationImpulse', -(savedBn(world, next.price) - savedBn(world, before.price)) / c.consumptionBn * 100);
    const cause = (key: 'imports' | 'exports' | 'supply') =>
      c.jobsAdjust * sectors.reduce((sum, sector, index) => sum + sector.jobs / 100 * branchTargets(world, sector, weights[index], next.pressure, input)[key], 0);
    const drivers: Driver[] = [
      { id: 'imports', label: 'Billigere Waren aus China', value: cause('imports') },
      { id: 'exports', label: 'Was die Exporteure verkaufen', value: cause('exports') },
      { id: 'supply', label: 'Fehlende Rohstoffe', value: cause('supply') },
      { id: 'recovery', label: 'Neue Stellen und Anpassung der Betriebe', value: -c.jobsAdjust * jobsBefore },
    ];
    if (Math.abs(jobs - jobsBefore) > EPS) {
      ctx.explain({ metric: 'industry.jobs', label: 'Stellen in der Industrie gegenüber dem Start (Tsd.)', before: jobsBefore, after: jobs, target: jobs, drivers: drivers.filter(driver => Math.abs(driver.value) > EPS) });
    }
  },
};

/** Defines prices, branches and suppliers at the start, all neutral. */
export function defineIndustry(world: World, sectors: IndustrySector[], family: (id: string, label: string, unit: string, min: number, max: number, kind: 'state' | 'derived', derivedBy?: string) => void): void {
  world.industry = structuredClone(sectors);
  world.suppliers = [];
  family('geo.chinaSurge', 'Welle billiger Waren aus China', 'Index 0–1', 0, 1, 'state', 'geopolitics');
  family('geo.suppliers', 'Bedarf an kritischen Rohstoffen, den andere Lieferanten decken', 'Anteil', 0, 1, 'state', 'geopolitics');
  family('industry.importPrices', 'Preise chinesischer Waren gegenüber dem Start', '%', -100, 100, 'state', 'industry');
  family('industry.pressure', 'Konkurrenzdruck durch Waren aus China', 'Index 0–1', 0, 1, 'state', 'industry');
  family('industry.change.*', 'Stellen einer Branche gegenüber dem Start', '%', -100, 100, 'state', 'industry');
  family('industry.jobs', 'Stellen in der Industrie gegenüber dem Start', 'Tsd.', -1e4, 1e4, 'derived', 'industry');
  family('industry.outputImpulse', 'Impuls der Importkonkurrenz auf die Produktionslücke', 'Punkte', -10, 10, 'derived', 'industry');
  family('industry.inflationImpulse', 'Impuls der Importpreise aus China auf die Inflation', 'Punkte', -20, 20, 'derived', 'industry');
  for (const id of ['geo.chinaSurge', 'industry.importPrices', 'industry.pressure', 'industry.jobs', 'industry.outputImpulse', 'industry.inflationImpulse', ...sectors.map(sector => `industry.change.${sector.id}`)]) world.variables[id] = 0;
  world.variables['geo.suppliers'] = world.institutions[DERISKING]?.effective.level ?? 0;
}

export interface ChinaTradeView {
  /** The wave of cheap goods, 0–1. */
  surge: number;
  /** Import prices against the start, %, and what that saves an average household, € a month (negative: costs). */
  prices: number;
  savedEur: number;
  /** Industrial jobs against the start, thousands, and by branch (the hardest hit first). */
  jobs: number;
  sectors: { id: string; label: string; jobs: number; change: number }[];
  /** The share of critical raw materials other suppliers can deliver, what is being built and the month the next part delivers. */
  suppliers: { available: number; building: number; next: number | null };
}

/** Trade with China for the screen; null in a game that does not know it. */
export function chinaTrade(world: World): ChinaTradeView | null {
  const sectors = world.industry;
  if (!sectors) return null;
  const v = world.variables;
  const projects = world.suppliers ?? [];
  return {
    surge: v['geo.chinaSurge'], prices: v['industry.importPrices'],
    savedEur: savedBn(world, v['industry.importPrices']) * 1e9 / ((world.fiscal?.householdsMillion ?? 41.3) * 1e6) / 12,
    jobs: v['industry.jobs'],
    sectors: sectors.map(({ id, label, jobs }) => ({ id, label, jobs, change: jobs * v[`industry.change.${id}`] / 100 })).sort((a, b) => a.change / a.jobs - b.change / b.jobs),
    suppliers: {
      available: v['geo.suppliers'], building: projects.reduce((sum, project) => sum + project.capacity, 0),
      next: projects.reduce<number | null>((first, project) => first === null || project.due < first ? project.due : first, null),
    },
  };
}
