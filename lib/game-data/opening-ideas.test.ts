import { describe, expect, it } from 'vitest';
import { quickGovernment } from '@/lib/game-engine/quick-start';
import { draftProposal, judgeProposal, previewEveryStage } from '@/lib/game-engine/world/legislation';
import { ELECTION_2025 } from './election-2025';
import { OPENING_IDEAS, votesNeeded } from './opening-ideas';

describe('the start page\'s votes', () => {
  // The start page shows them without building a world, whatever the seed of the game that follows.
  it.each([1, 42, 991])('are the world\'s own judgements (seed %i)', seed => {
    const world = quickGovernment(seed).world!;
    expect(world.meta.player).toBe('SPD');
    for (const idea of OPENING_IDEAS) {
      const proposal = draftProposal(world, 'SPD', idea.changes, idea.label)!;
      const tally = { yes: 0, no: 0, abstain: 0 };
      for (const [party, vote] of Object.entries(idea.votes)) {
        // The party that brings the bill in is for it; every other group judges for itself.
        expect(party === 'SPD' ? 'yes' : judgeProposal(world, proposal, party)?.vote, `${idea.id}: ${party}`).toBe(vote);
        expect(world.variables[`seats.${party}`]).toBe(ELECTION_2025.results[party].seats);
        tally[vote] += ELECTION_2025.results[party].seats;
      }
      expect(tally.yes + tally.no + tally.abstain).toBe(ELECTION_2025.totalSeats);
      // The threshold follows the rule of the bill's own Bundestag stage.
      const stage = previewEveryStage(world, proposal).find(record => record.kind === 'bundestag')!;
      expect(!!idea.twoThirds).toBe(stage.votes!.required === 420);
      expect(votesNeeded(idea, tally, 630)).toBe(idea.twoThirds ? 420 : Math.floor((tally.yes + tally.no) / 2) + 1);
    }
  });

  it('show both: ideas that find a majority at once and ideas that need one', () => {
    const passes = OPENING_IDEAS.map(idea => {
      const sum = (vote: string) => Object.entries(idea.votes).reduce((acc, [party, cast]) => acc + (cast === vote ? ELECTION_2025.results[party].seats : 0), 0);
      return sum('yes') >= votesNeeded(idea, { yes: sum('yes'), no: sum('no') }, 630);
    });
    expect(passes).toContain(true);
    expect(passes).toContain(false);
  });
});
