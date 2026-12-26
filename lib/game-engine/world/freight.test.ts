// @vitest-environment node
import { expect, it } from 'vitest';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import type { World, WorldChange } from '@/lib/types/world';
import { investmentView } from '../atlas-investment';
import { draftChanges } from '../bills';
import { governmentState } from '../test-helpers';
import { applyActs, createWorld, enactChanges, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { freightProjection, freightSite, advanceFreight, initialFreight } from './freight';
import { model } from './settings';

const base = () => governmentState(2, 42).world!;
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const enact = (world: World, ...changes: WorldChange[]) => enactChanges(world, changes, { id: 'fixture', title: 'After passage' }).world;
function months(world: World, count: number) {
  while (count--) world = stepWorld(world);
  return world;
}
const budget = (world: World) => months(enact(world, set('budget_law', 'enactedForYear', 2027)), 1);

it('compares the same saved starting point, pays once and sends the exact offer into the draft', () => {
  const w = budget(base());
  const before = JSON.stringify(w);
  const draft = investmentView(w, 6, { duisburgPct: 75, grantPct: 100 })!.draft!;
  const changes = draftChanges(w, draft);
  expect(changes).toEqual([set('infrastructure_fund', 'bnPerYear', 6), set('freight_grants', 'duisburgPct', 75), set('freight_grants', 'grantPct', 100)]);
  const forecast = freightProjection(w, changes, 12)!;
  const control = freightProjection(w, [], 12)!;
  expect(control.additional).toBe(0);
  expect(JSON.stringify(w)).toBe(before);
  const after = months(enact(w, ...changes), 12);
  const ledger = after.freight!;
  expect(ledger).toEqual(forecast);
  expect(ledger.duisburg.public).toBeGreaterThan(ledger.leipzig.public);
  expect(ledger.duisburg.public + ledger.leipzig.public + ledger.elsewhere).toBeCloseTo(ledger.additional);
  expect(ledger.additional).toBeCloseTo(3250);
  const sameBudget = months(enact(w, changes[0]), 12);
  expect(sameBudget.variables['line.special_fund']).toBeCloseTo(after.variables['line.special_fund']);
  expect(sameBudget.variables['budget.borrowing']).toBeCloseTo(after.variables['budget.borrowing']);
  expect(months(JSON.parse(JSON.stringify(after)), 3).freight).toEqual(months(after, 3).freight);
});

it('can stall, resume and finish without consuming the other site’s money or building past capacity', () => {
  const terms = { bnPerYear: 12, pilotPct: 2, grantPct: 80, duisburgPct: 100, provisional: false, yieldPct: 2 };
  const costs = model().freight;
  const run = (state: ReturnType<typeof initialFreight>, rate: number) => advanceFreight(state, { ...terms, yieldPct: rate }, costs);
  const held = advanceFreight(initialFreight(), { ...terms, provisional: true }, costs);
  expect(held.duisburg.public).toBe(0);
  const first = run(held, 2);
  expect(first.duisburg.private).toBeGreaterThan(0);
  const blocked = run(first, 20);
  expect(blocked.duisburg.public).toBe(first.duisburg.public);
  expect(blocked.duisburg.status).toBe('refused');
  let done = blocked;
  for (let i = 0; i < 20; i++) done = run(done, 2);
  expect(done.duisburg.status).toBe('open');
  expect(done.leipzig.public).toBe(0);
  expect(freightSite(done, 'duisburg').progress).toBe(1);
  expect(done.duisburg.public + done.elsewhere).toBeCloseTo(done.additional);
  expect(advanceFreight(done, { ...terms, bnPerYear: 0 }, costs).duisburg.public).toBe(done.duisburg.public);
  expect(run(done, 2).duisburg.public).toBe(done.duisburg.public);
});

it('redirects new instalments without tearing down sunk work or charging twice during an existing ramp', () => {
  const funded = months(enact(budget(base()), set('infrastructure_fund', 'bnPerYear', 4), set('freight_grants', 'grantPct', 100)), 3);
  const old = funded.freight!;
  expect(old.leipzig.public).toBeGreaterThan(0);
  const offer = investmentView(funded, 4, { duisburgPct: 100, grantPct: 100 })!;
  expect(offer.draft!.changes).toEqual([{ institution: 'freight_grants', parameter: 'duisburgPct', value: 100 }]);
  const control = freightProjection(funded, [], 6)!;
  const shifted = freightProjection(funded, offer.changes, 6)!;
  expect(shifted.leipzig.public).toBe(old.leipzig.public);
  expect(shifted.duisburg.public).toBeGreaterThan(control.duisburg.public);
  expect(shifted.additional).toBeCloseTo(control.additional);
  expect(months(enact(funded, ...offer.changes), 6).freight).toEqual(shifted);
  expect(months(funded, 6).freight).toEqual(control);
});

it('preserves old starts, and rebuilds an ordinary proposal without injecting a vote', () => {
  const fresh = base();
  const old = createWorld(scenario2025('SPD'), { ...fresh.meta.start!, model: 15 });
  expect(old.institutions.freight_grants).toBeUndefined();
  expect(months(old, 2).freight).toBeUndefined();
  expect(investmentView(old, 4, { duisburgPct: 0, grantPct: 50 })?.draft?.changes).toHaveLength(1);
  const draft = investmentView(fresh, 4, { duisburgPct: 30, grantPct: 85 })!.draft!;
  const attempt = applyActs(fresh, 'SPD', [{ kind: 'propose', changes: draftChanges(fresh, draft), title: 'Zwei Güterhöfe' }], { id: 'freight', title: 'Projekt' }).world;
  expect(attempt.proposals?.some(p => p.title === 'Zwei Güterhöfe')).toBe(true);
  const later = months(attempt, 8);
  expect(rebuildWorld(later, scenario2025('SPD'))?.freight).toEqual(later.freight);
});
