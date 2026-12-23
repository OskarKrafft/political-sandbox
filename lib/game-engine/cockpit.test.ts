// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { GameLoop } from './GameLoop';
import { governmentState } from './test-helpers';
import { cockpitKpis, deskCounts, monthVerdict, type Kpi } from './cockpit';
import { chiefOfStaffLine, monthFacts, monthReport, type ReportLine } from './briefing';
import { exitLine } from './world/coalition-mood';

const loop = new GameLoop();
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };

describe('the cockpit: the numbers that matter, with trends only where there is history', () => {
  it('shows the key numbers with their change, and a trend from the third month on', () => {
    let state = governmentState(2, 4);
    const first = cockpitKpis(state);
    expect(first.map(kpi => kpi.label)).toEqual(['SPD in Umfragen', 'Zustimmung zur Regierung', 'Parteibasis', 'Koalition', 'CDU/CSU zufrieden']);
    // Each reads in a word; the gauges carry the lines the world acts on (the actors' own thresholds) and the last election.
    expect(first.every(kpi => kpi.status.word.length > 0)).toBe(true);
    // The partner's line, lower while an early election would cost it seats by today's polls (G13, December 22, 2026).
    expect(first.find(kpi => kpi.id === 'coalition.stability')!.meter.danger?.at).toBe(Math.round(exitLine(state.world!, 'CDU').value));
    expect(first.find(kpi => kpi.id === 'members.SPD')!.meter.danger?.at).toBe(state.world!.actors.SPD.traits.leadershipThreshold ?? 20);
    expect(first[0].meter.reference).toMatchObject({ at: 16.4, label: 'Wahl 2025: 16,4 %' });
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
    // A law the month enacted is a law, not a bill that comes along (persona quick check, December 23, 2026).
    const enacted: ReportLine = { tone: 'positive', text: 'Beschlossen: Mietpreisbremse', bill: 'Mietpreisbremse' };
    const failed: ReportLine = { tone: 'negative', text: 'Gescheitert im Bundesrat: Steueränderungsgesetz 2026', bill: 'Steueränderungsgesetz 2026' };
    const passed: ReportLine = { tone: 'positive', text: 'Rentengesetz: Kabinett passiert', bill: 'Rentengesetz' };
    const said = (laws: ReportLine[]) => chiefOfStaffLine({ ...report, decisions: [], laws });
    expect(said([passed, enacted])).toBe('„Mietpreisbremse“ ist beschlossen. Genieß den Abend – ab morgen fragen alle, ob es wirkt.');
    expect(said([failed, enacted])).toBe('„Mietpreisbremse“ ist beschlossen, „Steueränderungsgesetz 2026“ gescheitert. Heute anstoßen, ab morgen fragen alle, ob es wirkt.');
    expect(said([passed])).toBe('„Rentengesetz“ kommt voran. Genieß den Abend – morgen will die Fraktion das Nächste.');
  });

  it('reads the month in one line from how the key numbers moved together, and names the biggest mover', () => {
    const kpi = (id: string, label: string, delta: number | null, digits = 0, unit = ''): Kpi => ({
      id, label, value: 50, unit, digits, delta, trend: null, hint: '', status: { word: '', tone: 'ok' }, meter: { min: 0, max: 100 }, drivers: '',
    });
    const set = (poll: number, approval: number, members: number, stability: number) => [kpi('poll.SPD', 'SPD in Umfragen', poll, 1, ' %'), kpi('gov.approval', 'Zustimmung zur Regierung', approval), kpi('members.SPD', 'Parteibasis', members), kpi('coalition.stability', 'Koalition', stability)];
    expect(monthVerdict(set(0.6, 2, 1, 0))).toMatchObject({ tone: 'good', headline: 'Ein guter Monat für dich.', biggest: 'SPD in Umfragen +0,6 Punkte' });
    expect(monthVerdict(set(-0.6, -3, 0, -1))).toMatchObject({ tone: 'bad', biggest: 'Zustimmung zur Regierung −3' });
    // A poll up while the coalition suffers is no bad month: light and shade.
    expect(monthVerdict(set(0.4, 0, 0, -2)).tone).toBe('mixed');
    expect(monthVerdict(set(0, 0.2, 0, 0))).toMatchObject({ tone: 'calm', biggest: null });
    expect(monthVerdict(set(0.2, 0.6, 0, 0)).tone).toBe('up');
    // The first month knows no change yet.
    expect(monthVerdict(set(0, 0, 0, 0).map(entry => ({ ...entry, delta: null }))).tone).toBe('calm');
  });
});
