import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { coalitionSeats, MajorityHemicycle, seatLayout, seatOwners, type HemicycleParty } from './MajorityHemicycle';

const PARTIES: HemicycleParty[] = [
  { id: 'LINKE', label: 'Die Linke', seats: 64, color: 'm' },
  { id: 'SPD', label: 'SPD', seats: 120, color: 'r' },
  { id: 'GRUNE', label: 'Grüne', seats: 85, color: 'g' },
  { id: 'SSW', label: 'SSW', seats: 1, color: 'n' },
  { id: 'CDU', label: 'CDU/CSU', seats: 208, color: 'b' },
  { id: 'AFD', label: 'AfD', seats: 152, color: 'a' },
];

describe('the chamber a player puts a coalition together in', () => {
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

  it('counts a coalition against the majority of 316 as parties join and leave', () => {
    renderWithI18n(<MajorityHemicycle parties={PARTIES} majority={316} initialCoalition={['CDU', 'SPD']} />);
    const parties = screen.getByRole('group', { name: 'Parties in the 2025 Bundestag' });
    // Reduced motion is not set in jsdom: the chamber starts without a coalition.
    fireEvent.click(within(parties).getByRole('button', { name: /CDU\/CSU/ }));
    expect(screen.getByText('108 seats short of a majority.')).toBeInTheDocument();
    fireEvent.click(within(parties).getByRole('button', { name: /^SPD/ }));
    expect(within(parties).getByRole('button', { name: /^SPD/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('328 seats – a majority on paper.')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Selected: SPD \+ CDU\/CSU with 328 seats/ })).toBeInTheDocument();
    fireEvent.click(within(parties).getByRole('button', { name: /CDU\/CSU/ }));
    expect(screen.getByText('196 seats short of a majority.')).toBeInTheDocument();
  });
});
