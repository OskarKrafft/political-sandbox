// @vitest-environment node
/**
 * L10, T2, second part: who controls the homes (vision 7.1, G8, G60). Homes
 * change owner by purchase and sale, one for one; a right for the tenants of
 * public homes makes it easier to organise them and makes nobody a member.
 * A repealed right leaves the members who joined, a sale the homes it sold.
 */
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { applyActs, createWorld, enactChanges, setAssumption, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { householdIncomes } from './distribution';
import { latestExplanation } from './explain';
import { expectedCampaigns } from './legislation';

const TRADE = 'public_home_trade';
const COUNCILS = 'tenant_councils';
const base = (seed = 4): World => governmentState(2, seed).world!;
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const budgets = set('budget_law', 'enactedForYear', 2060);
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
const members = (world: World, group = 'mieterbund') => world.variables[`organisation.members.${group}`];
const rentLaw = [set('rent_regulation', 'strictness', 0.8)];
const strength = (world: World) => expectedCampaigns(world, rentLaw, 'SPD').find(entry => entry.group === 'mieterbund')!.strength;

describe('homes change owner, one for one (L10, T2)', () => {
  it('multi-round: purchase and sale move homes between owners; the total and the money add up every month', () => {
    const start = enact(ready(), set(TRADE, 'purchaseBn', 6), set(TRADE, 'saleThousand', 60));
    let paid = 0;
    let sold = 0;
    const end = months(start, 36, (world, before) => {
      paid += world.institutions[TRADE].effective.purchaseBn / 12;
      sold += world.institutions[TRADE].effective.saleThousand / 12;
      expect(homes(world)).toBeCloseTo(homes(before), 6);
      expect(v(world, 'homes.public') - v(start, 'homes.public')).toBeCloseTo(v(world, 'bought') - v(world, 'sold'), 6);
    });
    expect(v(end, 'sold')).toBeCloseTo(sold, 6);
    // Berlin paid 2.46 bn € for about 14,750 homes in 2021: 6,000 homes per bn €.
    expect(v(end, 'bought')).toBeCloseTo(paid * 6, 6);
    expect(v(end, 'homes.cooperative')).toBe(v(start, 'homes.cooperative'));
    const story = latestExplanation(end, 'housing.homes.public')!;
    expect(story.drivers.map(driver => driver.label)).toEqual(['Angekauft', 'Verkauft']);
    expect(story.drivers.reduce((sum, driver) => sum + driver.value, 0)).toBeCloseTo(story.after - story.before, 9);
  });

  it('what is sold stays sold when the law is repealed, and nobody sells more than there is', () => {
    const sale = months(enact(ready(), set(TRADE, 'saleThousand', 200)), 24);
    const repealed = months(enact(sale, set(TRADE, 'saleThousand', 0)), 12);
    const rest = months(repealed, 12);
    expect(v(rest, 'homes.public')).toBe(v(repealed, 'homes.public'));
    expect(v(rest, 'homes.public')).toBeLessThan(v(ready(), 'homes.public') - 200);
    const few = { ...sale, variables: { ...sale.variables, 'housing.homes.public': 10 } };
    const after = months(few, 3);
    expect(v(after, 'homes.public')).toBeCloseTo(0, 9);
    // No proceeds without homes.
    expect(after.institutions[TRADE].effective.saleThousand).toBeCloseTo(0, 9);
  });

  it('tenants of bought homes pay less, those of sold homes more', () => {
    const rents = (world: World) => householdIncomes(world, institution => institution.parameters, world.variables['macro.gdp'], () => 1).young_adults
      - householdIncomes({ ...world, variables: { ...world.variables, 'housing.bought': 0, 'housing.sold': 0 } }, institution => institution.parameters, world.variables['macro.gdp'], () => 1).young_adults;
    expect(rents(months(enact(ready(), set(TRADE, 'purchaseBn', 10)), 24))).toBeGreaterThan(0);
    expect(rents(months(enact(ready(), set(TRADE, 'saleThousand', 100)), 24))).toBeLessThan(0);
  });
});

describe('a say for tenants makes organising easier (L10, T2)', () => {
  const say = set(COUNCILS, 'say', 1);

  it('multi-round: with the same money and the same homes, the association grows only where tenants have a say', () => {
    const funding = set('public_housing', 'bnPerYear', 4);
    const [plain, right] = [enact(ready(), funding), enact(ready(), funding, say)].map(world => months(world, 48));
    // The comparison isolates the right: the homes are the same, and so is what they cost.
    for (const id of ['homes.public', 'completed', 'occupied', 'bound']) expect(v(right, id), id).toBe(v(plain, id));
    expect(right.institutions.public_housing.effective).toEqual(plain.institutions.public_housing.effective);
    expect(members(plain)).toBe(members(base()));
    expect(members(right)).toBeGreaterThan(members(plain) * 1.02);
    expect(strength(right)).toBeGreaterThan(strength(plain));
    // Others gain nothing by it.
    for (const group of ['eigentuemer', 'gewerkschaften']) expect(members(right, group)).toBe(members(plain, group));
    const story = latestExplanation(right, 'organisation.members.mieterbund')!;
    expect(story.drivers.map(driver => driver.id)).toEqual(['joins', 'say', 'leaves']);
    expect(story.drivers.reduce((sum, driver) => sum + driver.value, 0)).toBeCloseTo(story.after - story.before, 9);
  }, 60_000);

  it('makes nobody a member: without outreach, or where councils are taken to be a token, nothing grows', () => {
    const tokens = months(enact(ready(setAssumption(base(), 'tenant_say', 'token')), say), 24);
    expect(members(tokens)).toBe(members(base()));
    const silent = structuredClone(ready());
    silent.actors.mieterbund.organisation!.outreachShare = 0;
    expect(members(months(enact(silent, say), 24))).toBeLessThan(members(base()));
  });

  it('reaches further the more homes are public, and less after a sale', () => {
    // Without alliances: a rival's, signed in one of the three runs only, would blur what the homes do.
    const law = enact({ ...ready(), alliances: undefined }, say);
    const grown = (world: World) => members(months(world, 36));
    const [sold, kept, bought] = [enact(law, set(TRADE, 'saleThousand', 200)), law, enact(law, set(TRADE, 'purchaseBn', 20))].map(grown);
    expect(kept).toBeGreaterThan(sold);
    expect(bought).toBeGreaterThan(kept);
  }, 60_000);

  it('a repeal ends the right, not the membership: who joined stays until they leave', () => {
    const grown = months(enact(ready(), say), 36);
    const later = months(enact(grown, set(COUNCILS, 'say', 0)), 24);
    expect(members(later)).toBeGreaterThan(members(base()) + 0.5 * (members(grown) - members(base())));
    expect(latestExplanation(later, 'organisation.members.mieterbund')!.drivers.some(driver => driver.id === 'say')).toBe(false);
  }, 60_000);

  it('stays within bounds for thirty years: the homes with a say can be won once, not again and again', () => {
    const strong = setAssumption(ready(), 'tenant_say', 'strong');
    const end = months(enact(strong, say), 360);
    expect(members(end)).toBeLessThan(members(base()) + v(end, 'homes.public'));
    expect(members(end)).toBeGreaterThan(members(base()) * 1.2);
  }, 240_000);
});

describe('older games and replay (L10, T2, second part)', () => {
  it('a game begun before has neither rule nor assumption, and its rebuild is the same', () => {
    for (const model of [undefined, 3]) {
      const start = structuredClone(base().meta.start!);
      if (model === undefined) delete start.model; else start.model = model;
      const world = createWorld(scenario2025('SPD'), start);
      expect(world.institutions[TRADE]).toBeUndefined();
      expect(world.institutions[COUNCILS]).toBeUndefined();
      expect(world.assumptions.tenant_say).toBeUndefined();
      expect(world.variables['housing.bought']).toBeUndefined();
      const played = months(world, 12);
      const rebuilt = rebuildWorld(played, scenario2025('SPD'))!;
      expect(rebuilt.variables).toEqual(played.variables);
    }
  });

  it('a preview leaves the stocks alone; save, reload and rebuild give the same homes and members', () => {
    const changes = [say(), set(TRADE, 'purchaseBn', 5)];
    const start = base();
    const before = structuredClone(start);
    expectedCampaigns(start, changes, 'SPD');
    expect(start).toEqual(before);
    const played = months(applyActs(start, 'SPD', [{ kind: 'propose', changes, title: 'Mieterräte' }], { id: 'w', title: 'Mieterräte' }).world, 20);
    const reloaded = JSON.parse(JSON.stringify(played)) as World;
    expect(stepWorld(reloaded).variables).toEqual(stepWorld(played).variables);
    expect(rebuildWorld(reloaded, scenario2025('SPD'))!.variables).toEqual(played.variables);
  });
  const say = () => set(COUNCILS, 'say', 1);
});
