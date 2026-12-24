// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { projectedEffects } from '../law-effects';
import { createWorld, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { campaignStances, distributionImpact } from './distribution';
import { chinaTrade, industryForecast } from './china-trade';
import { model } from './settings';

/*
 * Trade with China (December 24, 2026; roadmap T5.2, G51, L6): one wave of
 * cheap goods relieves households and costs industrial jobs at the same time;
 * duties turn that around and draw an answer; a second supplier protects
 * nobody before it delivers. Crises are switched off, so that each run
 * isolates one change.
 */

const months = (world: World, count: number) => { let current = world; for (let month = 0; month < count; month++) current = stepWorld(current); return current; };
const calm = (seed = 2): World => ({ ...governmentState(seed).world!, shocks: [], crises: [] });
const nudged = (world: World, id: string, by: number): World => ({ ...world, variables: { ...world.variables, [id]: world.variables[id] + by } });
/** A rule in force: the parameter and its effective value, as if passed and implemented. */
const withRule = (world: World, institution: string, parameter: string, value: number): World => {
  const current = world.institutions[institution];
  return { ...world, institutions: { ...world.institutions, [institution]: { ...current, parameters: { ...current.parameters, [parameter]: value }, effective: { ...current.effective, [parameter]: value } } } };
};
const assume = (world: World, id: string, option: string): World => ({ ...world, assumptions: { ...world.assumptions, [id]: { ...world.assumptions[id], current: option } } });
const wave = (world: World): World => nudged(world, 'geo.chinaSurge', 0.8);

describe('trade with China: who gains and who loses by the same shock (T5, L6)', () => {
  it('lets one wave of cheap goods relieve pensioners and cost industrial workers their jobs (multi-round)', () => {
    const base = months(calm(), 24);
    const hit = months(wave(calm()), 24);
    const change = (id: string) => hit.variables[id] - base.variables[id];
    // The same shock: cheaper goods and lost jobs, together.
    expect(change('industry.importPrices')).toBeLessThan(-3);
    expect(change('industry.jobs')).toBeLessThan(-50);
    expect(change('income.pensioners')).toBeGreaterThan(2);
    expect(change('income.industrial_workers')).toBeLessThan(-5);
    // Producers: less output than without the wave, and more unemployed.
    expect(change('macro.outputGap')).toBeLessThan(0);
    expect(change('macro.unemployment')).toBeGreaterThan(0);
    // The relief comes first, the jobs go later.
    const early = months(wave(calm()), 4).variables['income.industrial_workers'] - months(calm(), 4).variables['income.industrial_workers'];
    expect(early).toBeGreaterThan(change('income.industrial_workers'));
    // The most exposed branches lose the larger share of their jobs.
    const lost = chinaTrade(hit)!.sectors;
    const share = (id: string) => { const sector = lost.find(entry => entry.id === id)!; return sector.change / sector.jobs; };
    expect(share('electronics')).toBeLessThan(share('other'));
  }, 60_000);

  it('leaves the size of the loss to the player\'s reading of the evidence, not the cheaper goods (L8)', () => {
    const run = (option: string) => months(assume(wave(calm()), 'china_shock', option), 24).variables;
    const [mild, hard] = [run('adapts'), run('hollows')];
    expect(hard['industry.jobs']).toBeLessThan(mild['industry.jobs'] - 30);
    expect(hard['industry.importPrices']).toBeCloseTo(mild['industry.importPrices'], 6);
  }, 60_000);

  it('lets duties save jobs in a wave, cost them without one, and always cost shoppers; Beijing answers', () => {
    const tariff = (world: World) => withRule(world, 'eu_china_tariffs', 'pct', 20);
    const compare = (start: World) => {
      const [without, withDuty] = [months(start, 24).variables, months(tariff(start), 24).variables];
      return (id: string) => withDuty[id] - without[id];
    };
    const [inWave, inCalm] = [compare(wave(calm())), compare(calm())];
    expect(inWave('industry.jobs')).toBeGreaterThan(10);
    expect(inCalm('industry.jobs')).toBeLessThan(0);
    for (const change of [inWave, inCalm]) {
      expect(change('income.pensioners')).toBeLessThan(-2);
      expect(change('geo.chinaTension')).toBeGreaterThan(0.05);
      expect(change('trade.exportGap')).toBeLessThan(0);
    }
  }, 60_000);

  it('shows before the vote what the duty then does: the same jobs and euros as the simulation', () => {
    const start = wave(calm());
    const horizon = model(start).chinaTrade.forecastMonths;
    const change = [{ institution: 'eu_china_tariffs', parameter: 'pct', to: 20 }];
    const [without, withDuty] = [months(start, horizon).variables, months(withRule(start, 'eu_china_tariffs', 'pct', 20), horizon).variables];
    expect(industryForecast(start, change)).toBeCloseTo(withDuty['industry.jobs'] - without['industry.jobs'], 0);
    for (const entry of distributionImpact(start, change)) {
      expect(entry.euros).toBeCloseTo(withDuty[`income.${entry.segment}`] - without[`income.${entry.segment}`], 0);
    }
    const effects = projectedEffects(start, [{ kind: 'set_parameter', institution: 'eu_china_tariffs', parameter: 'pct', value: 20 }])!;
    expect(effects.jobs!.thousand).toBeCloseTo(industryForecast(start, change), 6);
  }, 60_000);

  it('turns the same duty\'s supporters around with the world: unions campaign for it only in a wave', () => {
    const stance = (world: World) => campaignStances(world, [{ institution: 'eu_china_tariffs', parameter: 'pct', to: 25 }]).find(entry => entry.group === 'gewerkschaften')?.stance;
    expect(stance({ ...wave(calm()) })).toBe('for');
    expect(stance(calm())).not.toBe('for');
  });
});

describe('a second supplier protects only once it delivers (T5, G51)', () => {
  const controls = (world: World): World => nudged(world, 'geo.chinaControls', 0.8);
  it('spares industry nothing while it is being built, and much once it delivers (multi-round)', () => {
    const lead = model(calm()).chinaTrade.supplierMonths;
    const start = calm();
    const law = withRule(start, 'china_derisking', 'level', 0.9);
    const hitAfter = (world: World, wait: number) => stepWorld(controls(months(world, wait))).variables['geo.supplyHit'];
    // Paid for, but under construction: the export stop hits as hard as without the law.
    expect(hitAfter(law, 12)).toBeCloseTo(hitAfter(start, 12), 6);
    expect(hitAfter(law, lead + 1)).toBeLessThan(hitAfter(start, lead + 1) - 0.2);
    const building = chinaTrade(months(law, 12))!.suppliers;
    expect(building.available).toBeCloseTo(0.3, 6);
    expect(building.building).toBeCloseTo(0.6, 6);
    expect(building.next).toBe(start.meta.round + 1 + lead);
  }, 60_000);

  it('lets suppliers go once nobody pays for them any more', () => {
    const lead = model(calm()).chinaTrade.supplierMonths;
    const built = months(withRule(calm(), 'china_derisking', 'level', 0.9), lead + 2);
    const dropped = months(withRule(built, 'china_derisking', 'level', 0.3), 24);
    expect(dropped.variables['geo.suppliers']).toBeLessThan(built.variables['geo.suppliers'] - 0.1);
    expect(dropped.variables['geo.suppliers']).toBeGreaterThan(0.3);
  }, 60_000);
});

describe('trade with China: old games, replay, explanation', () => {
  it('changes nothing when China changes nothing (multi-round)', () => {
    const later = months(calm(), 24);
    expect(later.variables['geo.chinaSurge']).toBe(0);
    expect(later.variables['industry.importPrices']).toBeCloseTo(0, 9);
    expect(later.variables['geo.suppliers']).toBeCloseTo(0.3, 9);
  }, 60_000);

  it('rebuilds a game with a wave and a duty exactly', () => {
    let found: World | null = null;
    for (let seed = 1; seed <= 200 && !found; seed++) {
      let world = governmentState(2, seed).world!;
      for (let month = 0; month < 12 && !found; month++) {
        world = stepWorld(world);
        if (world.log.some(entry => entry.kind === 'shock' && entry.crisis === 'china-surge')) found = world;
      }
    }
    expect(found).not.toBeNull();
    expect(found!.variables['geo.chinaSurge']).toBeGreaterThan(0.4);
    const later = months(found!, 6);
    const rebuilt = rebuildWorld(later, SCENARIO_2025)!;
    expect(rebuilt.variables).toEqual(later.variables);
    expect(rebuilt.suppliers).toEqual(later.suppliers);
  }, 180_000);

  it('leaves a game begun before as it was: no wave, no duty, protection as soon as the rule works', () => {
    const now = governmentState(2).world!;
    const old = createWorld(SCENARIO_2025, { ...now.meta.start!, model: 9 });
    expect(old.variables['geo.chinaSurge']).toBeUndefined();
    expect(old.institutions.eu_china_tariffs).toBeUndefined();
    expect(old.suppliers).toBeUndefined();
    expect(Object.values(old.actors).some(actor => actor.interests?.industry !== undefined || actor.household?.exposure.industry !== undefined)).toBe(false);
    const quiet = { ...old, shocks: [], crises: [] };
    const hit = (level: number) => stepWorld(nudged(withRule(quiet, 'china_derisking', 'level', level), 'geo.chinaControls', 0.8)).variables['geo.supplyHit'];
    expect(hit(1)).toBeLessThan(hit(0.3) - 0.2);
    expect(chinaTrade(old)).toBeNull();
  });

  it('explains the jobs by their causes', () => {
    const world = months(wave(calm()), 6);
    const trace = world.trace.at(-1)!.metrics['industry.jobs'];
    expect(trace.drivers.find(driver => driver.id === 'imports')!.value).toBeLessThan(0);
    expect(trace.drivers.reduce((sum, driver) => sum + driver.value, 0)).toBeCloseTo(trace.after - trace.before, 6);
  });
});
