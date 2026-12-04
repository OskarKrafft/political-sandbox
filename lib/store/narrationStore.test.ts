// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { narrationKey } from './narrationStore';

const world = (round: number, rounds: number[]) => ({ meta: { seed: 7, round }, log: rounds.map(entryRound => ({ round: entryRound })) });

describe("the narrator's key for a month", () => {
  it("stays the same while the month goes on (a card played, the Game Master's background answer)", () => {
    const start = world(5, [3, 4, 4, 5]);
    const later = world(5, [3, 4, 4, 5, 5, 5]);
    expect(narrationKey(later)).toBe(narrationKey(start));
  });

  it('differs for the next month and for another history before the month', () => {
    expect(narrationKey(world(6, [3, 4, 4, 5]))).not.toBe(narrationKey(world(5, [3, 4, 4, 5])));
    expect(narrationKey(world(5, [3, 4, 5]))).not.toBe(narrationKey(world(5, [3, 4, 4, 5])));
  });
});
