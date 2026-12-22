// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { CAMPAIGN_END_ROUND } from '../Campaign';
import { stepWorld } from './engine';
import { electoralLaw, electionToday, EARLY_ELECTION_MONTHS, TERM_MONTHS } from './elections';

/** Steps to the next election and stops there (the vote sets the next one four years on). */
const toElection = (world: World): World => {
  const round = world.meta.electionRound!;
  let current = world;
  while (current.meta.round < round) current = stepWorld(current);
  return current;
};
const sum = (values: Record<string, number>) => Object.values(values).reduce((total, value) => total + value, 0);

describe('elections in the world (vision Section 8: elections are milestones, not the end)', () => {
  it('holds the election on its round: the polls of the day as votes, seats by the law in force, the next election four years on', () => {
    const before = governmentState(2, 42).world!;
    const world = toElection(before);
    // March 2029 (round 50): 46 to 48 months after the constituent session of 25 March 2025 (Art. 39 Abs. 1 GG).
    expect(world.meta.round).toBe(CAMPAIGN_END_ROUND);
    const record = world.meta.elections!.at(-1)!;
    expect(record).toMatchObject({ round: CAMPAIGN_END_ROUND, totalSeats: 630, threshold: 5, early: false });
    expect(sum(record.shares)).toBeCloseTo(100, 6);
    expect(sum(record.seats)).toBe(630);
    // Seats are the world's state from now on; nobody under the threshold sits in the Bundestag (the SSW excepted).
    for (const [party, seats] of Object.entries(record.seats)) {
      expect(world.variables[`seats.${party}`]).toBe(seats);
      if (record.shares[party] < 5 && party !== 'SSW') expect(seats).toBe(0);
    }
    expect(world.meta.electionRound).toBe(CAMPAIGN_END_ROUND + TERM_MONTHS);
    expect(world.meta.formationPending).toBe(true);
    expect(world.log.some(entry => entry.id === `election:${CAMPAIGN_END_ROUND}` && entry.kind === 'decision' && /^Bundestagswahl: SPD [\d,]+ % \(/.test(entry.title))).toBe(true);
  });

  it('applies the electoral law then in force: a lower threshold seats a smaller party (shortcut 8: no constant)', () => {
    const world = governmentState(2, 42).world!;
    expect(electoralLaw(world)).toEqual({ threshold: 5, seats: 630, exempt: ['SSW'] });
    const today = electionToday(world);
    const small = Object.entries(today.shares).find(([party, share]) => share > 2.5 && share < 5 && party !== 'SSW');
    expect(small).toBeDefined();
    const law = world.institutions.electoral_law;
    const lowered: World = { ...world, institutions: { ...world.institutions, electoral_law: { ...law, parameters: { ...law.parameters, threshold: 2.5 }, effective: { ...law.effective, threshold: 2.5, seats: 598 } } } };
    const record = electionToday(lowered);
    expect(record.seats[small![0]]).toBeGreaterThan(0);
    expect(sum(record.seats)).toBe(598);
    // A threshold above five percent is for the Constitutional Court to strike down.
    expect(law.review?.[0]).toMatchObject({ id: 'electoral_equality', when: [{ parameter: 'threshold', op: '>', value: 5 }], voids: ['threshold'] });
  });

  it('calls an early election when the coalition breaks: the SPD governs alone without a majority until the vote', () => {
    const start = governmentState(4, 4).world!;
    const shaky: World = { ...start, actors: { ...start.actors, CDU: { ...start.actors.CDU, traits: { ...start.actors.CDU.traits, exitThreshold: 100 } } } };
    const broken = stepWorld(shaky);
    expect(broken.meta.coalitionEndedBy).toBe('CDU');
    expect(broken.meta.governingParties).toEqual(['SPD']);
    expect(broken.meta.electionRound).toBe(broken.meta.round + EARLY_ELECTION_MONTHS);
    expect(broken.log.some(entry => entry.kind === 'decision' && entry.title === 'CDU/CSU beendet die Koalition' && /vorgezogenen Neuwahl/.test(entry.description))).toBe(true);
    const voted = toElection(broken);
    expect(voted.meta.elections!.at(-1)).toMatchObject({ round: broken.meta.round + EARLY_ELECTION_MONTHS, early: true });
    expect(voted.meta.formationPending).toBe(true);
  });
});
