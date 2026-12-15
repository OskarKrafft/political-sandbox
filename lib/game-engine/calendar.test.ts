// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GameLoop } from './GameLoop';
import { governmentState } from './test-helpers';
import { monthCalendar, stageRound, termProgress, upcoming } from './calendar';
import { bundesratDays, sittingWeeks } from '../game-data/parliament-calendar';

const loop = new GameLoop();

describe('the calendar: the world\'s months laid on the real sitting calendar', () => {
  it('knows the published 2025 sessions and marks later years as the usual rhythm', () => {
    expect(bundesratDays(2025, 11)).toEqual({ days: ['2025-11-21'], approximate: false });
    expect(sittingWeeks(2025, 10).weeks).toEqual([['2025-10-06', '2025-10-10'], ['2025-10-13', '2025-10-17']]);
    expect(sittingWeeks(2025, 8).weeks).toEqual([]);
    expect(sittingWeeks(2027, 5).approximate).toBe(true);
    expect(bundesratDays(2027, 8).days).toEqual([]);
  });

  it('places a bill on the day its body sits, and counts the term', () => {
    const state = governmentState(9, 4);
    const october = monthCalendar(state, 9);
    expect(october.label).toBe('Oktober 2025');
    expect(october.entries.find(entry => entry.title === 'Bundesrat')?.date).toBe('2025-10-17');
    expect(october.entries.filter(entry => entry.title === 'Kabinett')).toHaveLength(5);
    expect(october.entries.some(entry => entry.title === 'Deutsche Einheit')).toBe(true);

    const introduced = loop.introduceBill(state, { changes: [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 14 }] });
    const bill = introduced.world!.proposals!.find(proposal => proposal.author === 'SPD' && proposal.status === 'pending')!;
    const round = stageRound(introduced.world!, bill);
    expect(round).toBeGreaterThanOrEqual(9);
    const entry = monthCalendar(introduced, round).entries.find(item => item.proposal === bill.id);
    expect(entry).toMatchObject({ own: true, title: bill.title });
    expect(upcoming(introduced, 6).some(item => item.proposal === bill.id)).toBe(true);

    const term = termProgress(state);
    expect(term).toMatchObject({ month: 9, startRound: 1 });
    expect(term.of).toBeGreaterThan(40);
  });
});
