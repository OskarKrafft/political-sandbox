// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { governmentState, housingTerm } from './test-helpers';
import { termRecord } from './term-record';

describe('Deine Bilanz (G58)', () => {
  it('tells the record per issue with the laws behind it and what it is worth', () => {
    const world = housingTerm('SPD');
    const record = termRecord(world, 'SPD');
    expect(record.available).toBe(true);
    const row = record.rows.find(entry => entry.issue === 'housing')!;
    expect(row.points).toBeGreaterThan(1);
    expect(row.laws[0]).toMatchObject({ label: 'Gemeinnütziger und kommunaler Wohnungsbau', author: 'SPD', own: true });
    // Half for the author, the rest by the ministry the SPD runs or shares.
    expect(row.claim).toBeGreaterThan(0.5);
    expect(record.pollPoints).toBeGreaterThan(0);
    expect(record.approvalPoints).toBeGreaterThan(0);
    expect(record.assumption).toMatchObject({ id: 'credit_for_results', option: 'Teilweise' });
  });

  it('names the partner’s law as the partner’s, with a smaller claim for the player', () => {
    const own = termRecord(housingTerm('SPD'), 'SPD').rows.find(entry => entry.issue === 'housing')!;
    const theirs = termRecord(housingTerm('CDU'), 'SPD').rows.find(entry => entry.issue === 'housing')!;
    expect(theirs.laws[0]).toMatchObject({ authorName: 'CDU/CSU', own: false });
    expect(theirs.claim).toBeLessThan(own.claim);
  });

  it('shows nothing in a fresh world and is unavailable in a save from before the record', () => {
    const world = governmentState(2, 4).world!;
    expect(termRecord(world).rows).toEqual([]);
    const old = { ...world, variables: Object.fromEntries(Object.entries(world.variables).filter(([id]) => !id.startsWith('record.'))) };
    expect(termRecord(old).available).toBe(false);
  });
});
