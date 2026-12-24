import { beforeEach, describe, expect, it } from 'vitest';
import { adoptGame, loadCollection, markMilestones, recordEra, unseenMilestones } from './era-collection';
import type { EraBalance } from './game-engine/legacy';

const era = (points: number, title = 'Die Jahre des Umbaus'): EraBalance => ({
  party: 'SPD', partyName: 'SPD', from: 2025, to: 2029, months: 48, monthsGoverning: 48, monthsChancellery: 0, terms: 1, ending: 'election',
  archetype: { id: 'rebuild', title, line: '' }, points, rank: { id: 'era', title: 'Eine Ära', line: '', min: 250 }, next: null,
  milestones: [{ id: 'first-law', group: 'laws', tier: 'bronze', title: 'Dein erstes Gesetz', description: '', done: true, progress: 1, hint: '' }],
  numbers: [], changes: [], changesTotal: 0, winners: [], losers: [], eased: [], worsened: [], price: [], remains: { laws: [], shifts: [], failed: [] }, voices: [], moments: [], share: '', goals: { met: 0, total: 0 },
  vote: { from: 16.4, to: 18, atElection: true },
});

describe('the collection across games (browser only)', () => {
  beforeEach(() => window.localStorage.clear());

  it('adopts a game silently, then celebrates only what is new', () => {
    expect(unseenMilestones(loadCollection(), 'g1', ['first-law'])).toEqual([]);
    adoptGame('g1', ['first-law']);
    expect(unseenMilestones(loadCollection(), 'g1', ['first-law', 'five-laws'])).toEqual(['five-laws']);
    markMilestones('g1', ['five-laws'], 'SPD', 1000);
    expect(unseenMilestones(loadCollection(), 'g1', ['first-law', 'five-laws'])).toEqual([]);
    expect(loadCollection().milestones['five-laws']).toEqual({ at: 1000, party: 'SPD' });
    // A game it knows is not adopted again.
    adoptGame('g1', ['first-law', 'five-laws', 'gain']);
    expect(unseenMilestones(loadCollection(), 'g1', ['gain'])).toEqual(['gain']);
  });

  it('keeps one era per game, best first', () => {
    recordEra('a', era(120), 1);
    recordEra('b', era(300, 'Die ruhigen Jahre'), 2);
    recordEra('a', era(200), 3);
    const eras = loadCollection().eras;
    expect(eras.map(entry => [entry.gameId, entry.points])).toEqual([['b', 300], ['a', 200]]);
    expect(loadCollection().milestones['first-law']).toBeDefined();
  });
});
