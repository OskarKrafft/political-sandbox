import { describe, expect, it } from 'vitest';
import { campSpot, chamberSpots, crowdColumns, planCrowd, type Tally } from './crowd';

const CASES: [string, Tally, number][] = [
  ['a vote that falls short', { yes: 270, no: 360, abstain: 0 }, 316],
  ['a lone abstention', { yes: 120, no: 509, abstain: 1 }, 315],
  ['two thirds, with many abstentions', { yes: 328, no: 0, abstain: 302 }, 420],
];

describe('the crowd on the start page', () => {
  it.each(CASES)('gives every member a place of their own inside the stage: %s', (_, tally, needed) => {
    for (const [width, height] of [[358, 300], [1200, 380]]) {
      const plan = planCrowd(width, height, tally, needed);
      const spots = (['yes', 'abstain', 'no'] as const).flatMap(side => Array.from({ length: tally[side] }, (_, rank) => campSpot(plan, side, rank)));
      expect(new Set(spots.map(spot => `${spot.x.toFixed(2)},${spot.y.toFixed(2)}`)).size).toBe(630);
      for (const spot of spots) {
        expect(spot.x).toBeGreaterThanOrEqual(0);
        expect(spot.x).toBeLessThanOrEqual(width);
        expect(spot.y - plan.pitch * 1.62).toBeGreaterThanOrEqual(0);
        expect(spot.y).toBeLessThanOrEqual(height);
      }
      expect(plan.lineY).toBeGreaterThan(0);
    }
  });

  it('draws the line where the votes needed are reached: short of it without a majority, at it with one', () => {
    const short = planCrowd(358, 300, { yes: 270, no: 360, abstain: 0 }, 316);
    const head = (plan: typeof short, count: number) => campSpot(plan, 'yes', count - 1).y - plan.pitch * 1.62;
    expect(head(short, 270)).toBeGreaterThan(short.lineY + short.pitch / 2);
    const carried = planCrowd(358, 300, { yes: 413, no: 153, abstain: 64 }, 284);
    expect(head(carried, 413)).toBeLessThan(carried.lineY);
  });

  it('sets the labels under the camps, and seats the chamber across the stage', () => {
    for (const [, tally] of CASES) expect(crowdColumns(tally).reduce((sum, share) => sum + share, 0)).toBeCloseTo(1);
    const { spots } = chamberSpots(358, 300, 630);
    expect(spots).toHaveLength(630);
    expect(Math.min(...spots.map(spot => spot.x))).toBeGreaterThan(0);
    expect(Math.max(...spots.map(spot => spot.x))).toBeLessThan(358);
  });
});
