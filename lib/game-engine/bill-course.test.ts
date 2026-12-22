import { describe, expect, it } from 'vitest';
import type { Proposal } from '@/lib/types/world';
import { governmentState } from './test-helpers';
import { billAt, billNews, stationsFor } from './bill-course';

const world = governmentState(4, 42).world!;
const bill = (over: Partial<Proposal>): Proposal => ({
  id: 'b', title: 'Entwurf', author: 'SPD', changes: [], procedure: 'consent_law', stage: 0, stageStartedRound: 1, status: 'pending', createdRound: 1, sourceLogId: '', agreedBy: [], record: [], ...over,
});
const vote = (stage: number, round: number, passed = true) => ({ stage, kind: (['coalition', 'cabinet', 'bundestag', 'bundesrat'] as const)[stage], round, passed, note: '' });

describe('where a bill stood, month by month', () => {
  it('follows the record from the draft to the statute book', () => {
    const law = bill({ status: 'enacted', stage: 3, createdRound: 2, record: [vote(0, 3), vote(1, 4), vote(2, 6), vote(3, 7)] });
    const at = (round: number) => billAt(world, law, round)?.station ?? null;
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(at)).toEqual([null, 'coalition', 'cabinet', 'bundestag', 'bundestag', 'bundesrat', 'enacted', 'enacted']);
  });

  it('starts an opposition motion in the Bundestag, and leaves a refused one under the station that refused it', () => {
    const motion = bill({ author: 'GRUNE', status: 'failed', stage: 2, createdRound: 2, record: [vote(2, 4, false)] });
    expect(billAt(world, motion, 3)).toEqual({ station: 'bundestag', failed: false });
    expect(billAt(world, motion, 4)).toEqual({ station: 'bundestag', failed: true });
  });

  it('keeps a mediated bill where it was refused until it is decided', () => {
    const mediated = bill({ status: 'enacted', stage: 3, record: [vote(0, 2), vote(1, 3), vote(2, 5), vote(3, 6, false), vote(3, 7)] });
    expect(billAt(world, mediated, 6)).toEqual({ station: 'bundesrat', failed: false });
    expect(billAt(world, mediated, 7)).toEqual({ station: 'enacted', failed: false });
  });

  it('shows a station of its own only where a bill goes there, and says what a month brought', () => {
    expect(stationsFor(world, []).map(station => station.id)).toEqual(['coalition', 'cabinet', 'bundestag', 'bundesrat', 'enacted']);
    const eu = bill({ procedure: 'eu_legislation', stage: 2 });
    expect(stationsFor(world, [eu]).map(station => station.id)).toContain('europe');
    const law = bill({ status: 'enacted', stage: 3, createdRound: 2, record: [vote(0, 3), vote(1, 4), vote(2, 6), vote(3, 7)] });
    expect(billNews(world, [law], 2)).toEqual(['Entwurf eingebracht']);
    expect(billNews(world, [law], 4)).toEqual(['Entwurf durch: Kabinett']);
    expect(billNews(world, [law], 7)).toEqual(['Entwurf beschlossen']);
  });
});
