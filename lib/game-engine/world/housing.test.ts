// @vitest-environment node
/**
 * L10, T2: homes as a stock (vision 7.1, G8, G54). Money starts projects,
 * projects become homes, people move in; what is built stays when the money
 * stops, and a bound home leaves its binding one day. The building time
 * counts once. A game begun before keeps its old calculation.
 */
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { applyActs, createWorld, enactChanges, setAssumption, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { householdIncomes } from './distribution';
import { hastenProjects, homesPerYear, housingProgress } from './housing';
import { latestExplanation } from './explain';

const PROGRAMME = 'public_housing';
const LAG = 18;
const base = (seed = 4): World => governmentState(2, seed).world!;
const set = (parameter: string, value: number, institution = PROGRAMME): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
/** Budgets for the coming years, so that no provisional budget holds new spending back. */
const budgets = set('enactedForYear', 2060, 'budget_law');
const enact = (world: World, ...changes: WorldChange[]) => enactChanges(world, changes, { id: `law:${world.meta.round}`, title: 'Gesetz' }).world;
/** A month after the budget law, so that the provisional budget the talks left behind is over. */
const ready = (world: World = base()): World => stepWorld(enact(world, budgets));
const months = (world: World, count: number, each?: (world: World, before: World) => void): World => {
  let next = world;
  for (let i = 0; i < count; i++) { const before = next; next = stepWorld(next); each?.(next, before); }
  return next;
};
const v = (world: World, id: string) => world.variables[`housing.${id}`];
const owners = ['private', 'public', 'cooperative'] as const;
const homes = (world: World) => owners.reduce((sum, owner) => sum + v(world, `homes.${owner}`), 0);
const spending = (world: World) => world.institutions[PROGRAMME].effective.bnPerYear;

describe('money becomes homes, once (L10, T2)', () => {
  it('multi-round: 4 bn € a year is paid as before, and the homes stand after the building time, not half-finished on the way', () => {
    const start = enact(ready(), set('bnPerYear', 4));
    let paid = 0;
    const seen: { completed: number; occupied: number; spending: number }[] = [];
    const end = months(start, 48, world => {
      paid += spending(world) / 12;
      seen.push({ completed: v(world, 'completed'), occupied: v(world, 'occupied'), spending: spending(world) });
      // Every euro is in a finished home or in one under construction.
      const { projects } = world.housing!;
      expect(projects.reduce((sum, project) => sum + project.paid, 0)).toBeCloseTo(paid, 9);
      expect(projects.filter(project => project.done <= world.meta.round).every(project => Math.abs(project.paid - project.cost) < 1e-9)).toBe(true);
      expect(homes(world) - homes(start)).toBeCloseTo(v(world, 'completed'), 6);
    });
    // The budget sees the same rise over the building time as every other rule's lag.
    expect(seen[0].spending).toBeCloseTo(4 / LAG, 9);
    expect(seen[LAG - 1].spending).toBeCloseTo(4, 9);
    expect(end.institutions[PROGRAMME].effective.bnPerYear).toBeCloseTo(4, 9);
    // No home before the building time is over; a month's worth each month from then on; people move in the month after.
    const aMonth = homesPerYear(end, PROGRAMME, { bnPerYear: 4 }) / 12;
    expect(aMonth).toBeCloseTo(40 / 12, 6);
    expect(seen[LAG - 2].completed).toBe(0);
    expect(seen[LAG - 1].completed).toBeCloseTo(aMonth, 9);
    expect(seen[LAG - 1].occupied).toBe(0);
    expect(seen[LAG].occupied).toBeCloseTo(aMonth, 9);
    expect(seen[47].completed).toBeCloseTo(aMonth * (48 - LAG + 1), 6);
  });

  it('changes nothing without money: stocks, spending and rents stay where they were', () => {
    const start = ready();
    const end = months(start, 24);
    for (const id of ['homes.private', 'homes.public', 'homes.cooperative', 'bound', 'completed', 'building']) expect(v(end, id), id).toBe(v(start, id));
    expect(end.housing!.projects).toEqual([]);
    expect(spending(end)).toBe(0);
  });

  it('a repeal stops new projects; those begun are finished and paid, and the homes stay', () => {
    const start = months(enact(ready(), set('bnPerYear', 4)), 24);
    const repealed = enact(start, set('bnPerYear', 0));
    const begun = v(start, 'completed') + v(start, 'building');
    const end = months(repealed, 30, world => expect(v(world, 'completed') + v(world, 'building')).toBeCloseTo(begun, 9));
    expect(v(end, 'building')).toBeCloseTo(0, 9);
    expect(v(end, 'completed')).toBeCloseTo(begun, 6);
    expect(spending(end)).toBeCloseTo(0, 9);
    expect(end.housing!.projects.reduce((sum, project) => sum + project.paid, 0)).toBeCloseTo(24 * 4 / 12, 6);
  });

  it('a provisional budget starts nothing new and finishes what was begun', () => {
    // No budget law for the coming year: in January the new programme rests (Art. 111 GG).
    const start = enact(base(), set('bnPerYear', 4));
    let resting = 0;
    months(start, 24, (world, before) => {
      const last = world.housing!.projects.at(-1);
      if (before.variables['budget.provisional'] >= 0.5) {
        resting += 1;
        expect(last?.round).not.toBe(world.meta.round);
        expect(spending(world)).toBeLessThanOrEqual(spending(before) + 1e-9);
      }
    });
    expect(resting).toBeGreaterThan(3);
  });

  it('a ministry that pushes finishes begun homes a month earlier and pays the same for them', () => {
    const world = months(enact(ready(), set('bnPerYear', 4)), 6);
    const pushed = structuredClone(world);
    expect(hastenProjects(pushed, PROGRAMME, 1)).toBe(true);
    const at = (of: World, count: number) => months(of, count).housing!.projects.slice(0, 6);
    expect(at(pushed, 11).every((project, index) => project.done === world.housing!.projects[index].done - 1)).toBe(true);
    const paid = (projects: ReturnType<typeof at>) => projects.reduce((sum, project) => sum + project.paid, 0);
    expect(paid(at(pushed, 20))).toBeCloseTo(paid(at(world, 20)), 9);
    expect(v(months(pushed, LAG - 7), 'completed')).toBeGreaterThan(v(months(world, LAG - 7), 'completed'));
    expect(hastenProjects(ready(), PROGRAMME, 1)).toBe(false);
  });

  it('beyond the building capacity the money buys fewer homes, how many fewer is contested; all of it is spent', () => {
    const built = (option: string) => {
      const world = setAssumption(base(), 'construction_capacity', option);
      return months(enact(ready(world), set('bnPerYear', 20)), 30);
    };
    const [elastic, partly, fixed] = ['elastic', 'partly', 'fixed'].map(built);
    expect(v(elastic, 'completed')).toBeGreaterThan(v(partly, 'completed') * 1.2);
    expect(v(partly, 'completed')).toBeGreaterThan(v(fixed, 'completed') * 1.2);
    for (const world of [elastic, partly, fixed]) expect(spending(world)).toBeCloseTo(20, 9);
    // Within the capacity the assumption makes no difference.
    expect(homesPerYear(setAssumption(base(), 'construction_capacity', 'fixed'), PROGRAMME, { bnPerYear: 4 })).toBeCloseTo(40, 6);
  });
});

describe('what the homes do (L10, T2)', () => {
  it('eases the housing problem when homes are finished, not when money is granted, and names it', () => {
    const plain = ready();
    const funded = enact(ready(), set('bnPerYear', 4));
    const gap = (count: number) => months(funded, count).variables['problem.housing'] - months(plain, count).variables['problem.housing'];
    expect(gap(LAG - 1)).toBeCloseTo(0, 9);
    expect(gap(LAG + 12)).toBeLessThan(-0.02);
    const story = latestExplanation(months(funded, LAG), 'housing.homes.public')!;
    expect(story.drivers.map(driver => driver.label)).toEqual(['Fertiggestellt: Gemeinnütziger und kommunaler Wohnungsbau']);
    expect(story.drivers.reduce((sum, driver) => sum + driver.value, 0)).toBeCloseTo(story.after - story.before, 9);
  });

  it('lets tenants pay less once they live there: those with the largest share of tenants gain most', () => {
    const world = months(enact(ready(), set('bnPerYear', 10)), 48);
    const without = { ...world, housing: { projects: [], funding: {} } };
    const incomes = (of: World) => householdIncomes(of, institution => institution.effective, of.variables['macro.gdp'], () => 1);
    const gain = (segment: string) => incomes(world)[segment] - incomes(without)[segment];
    expect(gain('young_adults')).toBeGreaterThan(gain('rural_middle'));
    expect(gain('rural_middle')).toBeGreaterThan(0);
  });

  it('a home leaves its binding when the years are over: it still stands, its rent is no longer bound; longer bindings cost homes', () => {
    const start = enact(ready(), set('bnPerYear', 4), set('bindingYears', 10));
    const bound = v(start, 'bound');
    const oneYear = enact(months(start, 12), set('bnPerYear', 0));
    const built = months(oneYear, 24);
    expect(v(built, 'bound') - bound).toBeCloseTo(v(built, 'completed'), 6);
    const later = months(built, 120);
    expect(v(later, 'completed')).toBeCloseTo(v(built, 'completed'), 9);
    expect(v(later, 'bound')).toBeCloseTo(bound, 6);
    const years = (bindingYears: number) => homesPerYear(start, PROGRAMME, { bnPerYear: 4, bindingYears });
    expect(years(10)).toBeGreaterThan(years(30));
    expect(years(30)).toBeGreaterThan(years(99));
  }, 60_000);

  it('says how far a programme is: funded, finished, lived in and still affordable', () => {
    const world = months(enact(ready(), set('bnPerYear', 4)), 24);
    const progress = housingProgress(world, PROGRAMME)!;
    expect(progress.funded).toBeCloseTo(progress.building + progress.completed, 9);
    expect(progress.completed).toBeGreaterThan(progress.occupied);
    expect(progress.affordable).toBeCloseTo(progress.completed, 9);
    expect(progress.firstDone).toBe(3 + LAG);
    expect(housingProgress(base(), PROGRAMME)).toBeNull();
  });
});

describe('older games and replay (L10, T2)', () => {
  const legacy = (model?: number): World => {
    const start = structuredClone(base().meta.start!);
    if (model === undefined) delete start.model; else start.model = model;
    return createWorld(scenario2025('SPD'), start);
  };

  it('a game begun before homes were counted keeps its old calculation, and its rebuild does too', () => {
    for (const model of [undefined, 2]) {
      const start = legacy(model);
      expect(start.housing).toBeUndefined();
      expect(start.institutions[PROGRAMME].delivery).toBeUndefined();
      expect(Object.keys(start.variables).some(id => id.startsWith('housing.'))).toBe(false);
      const world = months(applyActs(start, 'SPD', [{ kind: 'propose', changes: [set('bnPerYear', 4)], title: 'Wohnen' }], { id: 'w', title: 'Wohnen' }).world, 12);
      const rebuilt = rebuildWorld(world, scenario2025('SPD'))!;
      expect(rebuilt.variables).toEqual(world.variables);
      const funded = months(enact(ready(start), set('bnPerYear', 4)), 9);
      expect(funded.institutions[PROGRAMME].effective.bnPerYear).toBeCloseTo(2, 9);
      expect(funded.variables['problem.housing']).toBeLessThan(months(ready(start), 9).variables['problem.housing']);
    }
  });

  it('a preview leaves the stocks alone; save, reload and rebuild mid-construction give the same homes', () => {
    const introduced = applyActs(base(), 'SPD', [{ kind: 'propose', changes: [set('bnPerYear', 4)], title: 'Wohnen' }], { id: 'w', title: 'Wohnen' }).world;
    const played = months(introduced, 20);
    const reloaded = JSON.parse(JSON.stringify(played)) as World;
    expect(stepWorld(reloaded).housing).toEqual(stepWorld(played).housing);
    const rebuilt = rebuildWorld(reloaded, scenario2025('SPD'))!;
    expect(rebuilt.housing).toEqual(played.housing);
    expect(rebuilt.variables).toEqual(played.variables);
  });
});
