import { describe, expect, it } from 'vitest';
import { coalitionSeats, seatLayout, seatOwners, type HemicycleParty } from './MajorityHemicycle';

const PARTIES: HemicycleParty[] = [
  { id: 'LINKE', label: 'Die Linke', seats: 64, color: 'm' },
  { id: 'SPD', label: 'SPD', seats: 120, color: 'r' },
  { id: 'GRUNE', label: 'Grüne', seats: 85, color: 'g' },
  { id: 'SSW', label: 'SSW', seats: 1, color: 'n' },
  { id: 'CDU', label: 'CDU/CSU', seats: 208, color: 'b' },
  { id: 'AFD', label: 'AfD', seats: 152, color: 'a' },
];

describe('the landing page chamber', () => {
  it('lays out exactly one seat per member, from the left end to the right end', () => {
    const seats = seatLayout(630);
    expect(seats).toHaveLength(630);
    expect(new Set(seats.map(seat => `${seat.x},${seat.y}`)).size).toBe(630);
    expect(seats[0].x).toBeLessThan(seats[629].x);
    // The 316th seat sits at the middle: a majority crosses the line there.
    expect(Math.abs(seats[315].x - 360)).toBeLessThan(40);
  });

  it('seats the coalition first, so that a majority reaches past the middle, and counts it', () => {
    const owners = seatOwners(PARTIES, ['CDU', 'SPD']);
    expect(owners).toHaveLength(630);
    expect(owners.slice(0, 328).every(owner => owner === 'SPD' || owner === 'CDU')).toBe(true);
    expect(coalitionSeats(PARTIES, ['CDU', 'SPD'], 316)).toEqual({ seats: 328, majority: true, missing: 0 });
    expect(coalitionSeats(PARTIES, ['SPD', 'GRUNE', 'LINKE'], 316)).toEqual({ seats: 269, majority: false, missing: 47 });
  });
});
