// @vitest-environment node
import { expect, it } from 'vitest';
import { governmentState } from './test-helpers';
import { enactChanges, stepWorld } from './world/engine';
import { draftChanges } from './bills';
import { bundesratPreview } from './laender-view';
import { investmentView } from './atlas-investment';

it('keeps the Bundesrat preview attached to the actual draft, and delivery separate from authorisation', () => {
  const world = governmentState(2, 42).world!;
  const before = JSON.stringify(world);
  const view = investmentView(world, 12)!;
  const changes = draftChanges(world, view.draft!);
  const record = bundesratPreview(world, changes)!;
  expect(view.votes).toEqual(record.votes);
  expect(view.objection).toBe(true);
  expect(view.votes?.byActor['land.nw']).toBeDefined();
  expect(view.votes?.byActor['land.sn']).toBeDefined();
  expect(investmentView(world, 0)?.draft).toBeNull();
  expect(JSON.stringify(world)).toBe(before);

  // Conditional on passage only. The test fixture isolates implementation.
  const enacted = enactChanges(world, changes, { id: 'test', title: 'Investment' }).world;
  const later = stepWorld(stepWorld(enacted));
  expect(investmentView(later, 12)).toMatchObject({ authorised: 12, effective: 0, provisional: true });
  const budgeted = enactChanges(later, [{
    kind: 'set_parameter', institution: 'budget_law', parameter: 'enactedForYear', value: 2026,
  }], { id: 'budget', title: 'Budget' }).world;
  const released = stepWorld(stepWorld(stepWorld(budgeted)));
  const delivered = investmentView(released, 12)!;
  expect(delivered.provisional).toBe(false);
  expect(delivered.authorised).toBe(12);
  expect(delivered.effective).toBeGreaterThan(0);
  expect(delivered.effective).toBeLessThan(delivered.authorised);
  expect(delivered.draft).toBeNull();
  expect(investmentView(later, 0)?.draft).not.toBeNull();
});

it('can still open the map of a save without the fund', () => {
  const world = governmentState(2, 42).world!;
  delete world.institutions.infrastructure_fund;
  expect(investmentView(world, 12)).toBeNull();
});
