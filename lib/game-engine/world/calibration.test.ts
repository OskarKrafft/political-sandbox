// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { SEGMENT_VOTES_2025 } from '@/lib/game-data/scenario-2025/society';
import { governmentState } from '../test-helpers';
import { stepWorld } from './engine';
import { addParty } from './founding';
import { actorsOfKind, partyIds, partyUtilityGroups, segmentExposure, segmentSalience, sumValues } from './model';
import { softmax } from './math';

/** Each segment's vote share per party (percent), as the opinion mechanic computes it. */
function segmentVotes(world: World): Record<string, Record<string, number>> {
  const get = (id: string) => world.variables[id] ?? 0;
  const parties = partyIds(world);
  return Object.fromEntries(actorsOfKind(world, 'voter_segment').map(segment => {
    const exposure = segmentExposure(world, segment);
    const salience = segmentSalience(world, get, segment, exposure);
    const utilities = parties.map(party => (segment.affinity?.[party] ?? 0) + get(`calibration.intercept.${party}`) + get(`calibration.segment.${segment.id}.${party}`)
      + sumValues(partyUtilityGroups(world, get, segment, party, salience, exposure, get(`approval.${segment.id}`), { months: 0, costOfRuling: 0, retrospective: 0 })));
    const shares = softmax(utilities);
    return [segment.id, Object.fromEntries(parties.map((party, index) => [party, 100 * shares[index]]))];
  }));
}

describe('the start calibrated to how groups voted in February 2025 (G14)', () => {
  it('weighs the segments as the electorate does: pensioners three in ten, the young one in nine', () => {
    const segments = actorsOfKind(governmentState(3).world!, 'voter_segment');
    expect(segments.reduce((sum, segment) => sum + segment.weight, 0)).toBeCloseTo(1, 10);
    expect(segments.find(segment => segment.id === 'pensioners')!.weight).toBe(0.3);
    expect(segments.find(segment => segment.id === 'young_adults')!.weight).toBe(0.11);
  });

  it('reproduces every surveyed cell and the national polls at once', () => {
    const world = governmentState(3).world!;
    const votes = segmentVotes(world);
    for (const [segment, cells] of Object.entries(SEGMENT_VOTES_2025)) {
      for (const [party, share] of Object.entries(cells)) expect(votes[segment][party]).toBeCloseTo(share!, 1);
    }
    const segments = actorsOfKind(world, 'voter_segment');
    for (const party of partyIds(world)) {
      const national = segments.reduce((sum, segment) => sum + segment.weight * votes[segment.id][party], 0);
      expect(national).toBeCloseTo(world.variables[`poll.${party}`], 1);
    }
    // The Union no longer wins half of the self-employed, the Greens a quarter of the young.
    expect(votes.self_employed.CDU).toBeLessThan(36);
    expect(votes.young_adults.GRUNE).toBeLessThan(13);
    // Only surveyed cells carry an offset.
    expect(world.variables['calibration.segment.pensioners.CDU']).toBeDefined();
    expect(world.variables['calibration.segment.pensioners.FDP']).toBeUndefined();
  });

  it('keeps the first months close to the start, and replays the fit exactly', () => {
    const world = governmentState(3, 4).world!;
    let current: World = { ...world, shocks: [], crises: [] };
    for (let month = 0; month < 3; month++) current = stepWorld(current);
    // Within two points: the Union fell from 28.5 % at the election to 26 % in Infratest dimap's April 2025 poll, so a
    // tighter bound would forbid the real first months (it was 1.5 while campaigns on opposition motions still counted
    // as press for the government and propped the coalition up; second audit, December 22).
    for (const party of partyIds(world)) expect(Math.abs(current.variables[`poll.${party}`] - world.variables[`poll.${party}`])).toBeLessThan(2);
    const again = governmentState(3, 4).world!;
    expect(Object.fromEntries(Object.entries(again.variables).filter(([id]) => id.startsWith('calibration.')))).toEqual(Object.fromEntries(Object.entries(world.variables).filter(([id]) => id.startsWith('calibration.'))));
    expect(SCENARIO_2025.segmentVotes).toBe(SEGMENT_VOTES_2025);
  });

  it('lets a new party take its source\'s surveyed voters with it', () => {
    const world = structuredClone(governmentState(3).world!);
    addParty(world, { id: 'NEU', displayName: 'Neue Partei', from: 'SPD', wing: null, founder: 'test', founderName: 'Test', share: 0.2, seats: 10 } as Parameters<typeof addParty>[1]);
    expect(world.variables['calibration.segment.pensioners.NEU']).toBe(world.variables['calibration.segment.pensioners.SPD']);
  });
});
