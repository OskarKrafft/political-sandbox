// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Proposal, World, WorldChange } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { enactChanges, setAssumption, stepWorld } from './engine';
import { latestExplanation } from './explain';
import { attritionAt, lawAuthors } from './model';

/*
 * G58 (December 15, 2026): a good term has to show in public standing. The
 * record is what the laws in force do against the problems, built up month by
 * month; voters credit the government with it and the party whose bill it is
 * with its share (under the contested `credit_for_results` assumption).
 */

const base = (): World => governmentState(2, 4).world!;
const months = (world: World, count: number) => { let current = world; for (let i = 0; i < count; i++) current = stepWorld(current); return current; };
const housing: WorldChange[] = [
  { kind: 'set_parameter', institution: 'budget_law', parameter: 'enactedForYear', value: 2026 },
  { kind: 'set_parameter', institution: 'public_housing', parameter: 'bnPerYear', value: 10 },
];

/** The housing programme enacted as a bill of `author` (the log entry the rule's history points to). */
function enacted(world: World, author: string): World {
  const next = enactChanges(world, housing, { id: 'housing', title: 'Wohnungsbauprogramm' }).world;
  const sourceLogId = next.institutions.public_housing.history.at(-1)!.sourceLogId;
  const bill = { id: 'bill:housing', title: 'Wohnungsbauprogramm', author, changes: housing, status: 'enacted', record: [], createdRound: next.meta.round, sourceLogId } as unknown as Proposal;
  return { ...next, proposals: [...(next.proposals ?? []), bill] };
}

describe('the record of a term (G58)', () => {
  it('builds up what a law does against a problem, lifts approval and the author’s poll, and names it (multi-round)', () => {
    const start = base();
    const player = start.meta.player;
    const partner = start.meta.governingParties.find(party => party !== player)!;
    const own = months(enacted(start, player), 24);
    const partners = months(enacted(start, partner), 24);
    const none = months(start, 24);
    const blind = months(enacted(setAssumption(start, 'credit_for_results', 'none'), player), 24);

    // Only the law builds a record, and it grows once the programme takes effect.
    expect(none.variables['record.housing']).toBeCloseTo(0, 9);
    expect(own.variables['record.housing']).toBeGreaterThan(0.01);
    expect(months(enacted(start, player), 30).variables['record.housing']).toBeGreaterThan(own.variables['record.housing']);
    expect(lawAuthors(own).housing).toEqual({ [player]: 1 });

    // Voters who credit results approve more of the government than voters who do not.
    expect(own.variables['gov.approval']).toBeGreaterThan(blind.variables['gov.approval']);
    // The author claims the credit: the same law lifts the player's party more as its own bill than as the partner's.
    expect(own.variables[`poll.${player}`]).toBeGreaterThan(partners.variables[`poll.${player}`]);
    expect(partners.variables[`poll.${partner}`]).toBeGreaterThan(own.variables[`poll.${partner}`]);

    // The explanation names the record and the assumption it rests on.
    const driver = latestExplanation(own, 'gov.approval')!.drivers.find(entry => entry.id === 'record');
    expect(driver).toMatchObject({ label: 'Bilanz der Gesetze' });
    expect(driver!.value).toBeGreaterThan(0);
    expect(driver!.assumptions.map(assumption => assumption.id)).toEqual(['credit_for_results']);
  });

  it('lets the wear of office level off after the honeymoon instead of growing without end', () => {
    const world = base();
    expect(attritionAt(world, 1)).toBeCloseTo(0.006, 3);
    expect(attritionAt(world, 48) - attritionAt(world, 24)).toBeLessThan(attritionAt(world, 24) - attritionAt(world, 0));
    expect(attritionAt(world, 480)).toBeCloseTo(0.006 * 24, 4);
  });

  it('plays on in a save from before the record', () => {
    const world = base();
    const old = { ...world, variables: Object.fromEntries(Object.entries(world.variables).filter(([id]) => !id.startsWith('record.'))) };
    const after = months(enacted(old, old.meta.player), 3);
    expect(after.variables['record.housing']).toBeUndefined();
    expect(after.variables['gov.approval']).toBeGreaterThan(0);
  });
});
