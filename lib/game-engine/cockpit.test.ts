// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { GameLoop } from './GameLoop';
import { governmentState } from './test-helpers';
import { cockpitKpis, deskCounts } from './cockpit';
import { chiefOfStaffLine, monthFacts, monthReport } from './briefing';

const loop = new GameLoop();
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };

describe('the cockpit: the numbers that matter, with trends only where there is history', () => {
  it('shows the key numbers with their change, and a trend from the third month on', () => {
    let state = governmentState(2, 4);
    const first = cockpitKpis(state);
    expect(first.map(kpi => kpi.label)).toEqual(['SPD in Umfragen', 'Zustimmung zur Regierung', 'Mitglieder', 'Koalition', 'CDU/CSU zufrieden']);
    expect(first[0].value).toBe(state.world!.variables['poll.SPD']);
    // A trend line only once the world knows three months.
    expect(first[0].trend === null).toBe((state.world!.history['poll.SPD'] ?? []).length < 3);
    state = month(state);
    const second = cockpitKpis(state);
    expect(second[0].delta).toBeCloseTo(state.world!.variables['poll.SPD'] - state.world!.history['poll.SPD'].at(-2)!, 9);
    state = month(month(state));
    expect(cockpitKpis(state)[0].trend?.length).toBeGreaterThanOrEqual(3);
  });

  it('counts what waits on the desk and gives the chief of staff the month\'s facts', () => {
    let state = governmentState(2, 4);
    const desk = deskCounts(state);
    expect(desk.freeAssignments).toBeGreaterThan(0);
    expect(desk.decision).toBe(!!state.campaign.pendingDilemma);
    expect(chiefOfStaffLine(null)).toContain('Erster Monat im Amt');
    state = month(state);
    const report = monthReport(state)!;
    expect(monthFacts(report).length).toBeGreaterThan(0);
    expect(chiefOfStaffLine(report).length).toBeGreaterThan(10);
  });
});
