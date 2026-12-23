// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GameLoop } from './GameLoop';
import { governmentState } from './test-helpers';
import { monthCalendar, stageRound, termProgress, upcoming } from './calendar';
import type { GameState } from '../types/game-state';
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

  it('lists a stage in the month whose end decides it, as the Lage says (screen audit 2)', () => {
    const state = governmentState(9, 4);
    const world = state.world!;
    const procedure = Object.keys(world.procedures!).find(id => world.procedures![id].stages.some(stage => stage.kind === 'bundestag'))!;
    const stage = world.procedures![procedure].stages.findIndex(entry => entry.kind === 'bundestag');
    // A one-month stage started this month is decided when this month ends.
    const bill = { id: 'bill:calendar', title: 'Testantrag', author: 'GRUNE', procedure, stage, stageStartedRound: world.meta.round, record: [], changes: [], status: 'pending', createdRound: world.meta.round, agreedBy: [] } as never;
    const months = world.procedures![procedure].stages[stage].months;
    expect(stageRound({ ...world, proposals: [bill] }, bill)).toBe(Math.max(world.meta.round, world.meta.round + months - 1));
  });

  it('shows the party conference and the month\'s TV slot, but keeps the cabinet and holidays out of what to prepare', () => {
    const state = governmentState(9, 4);
    const world = state.world!;
    const motion = { id: 'motion:test', wing: 'wing.SPD.jusos', mover: null, proposal: 'bill:x', title: 'Antrag der Jusos: keine Abstriche', filed: 9, decides: 10 };
    const withMotion = { ...state, world: { ...world, people: { ...world.people!, motion } } };
    const october = monthCalendar(withMotion, 9);
    expect(october.entries.find(entry => entry.title === 'Bundesparteitag')).toMatchObject({ kind: 'party', own: true, note: 'Abstimmung: Antrag der Jusos: keine Abstriche' });
    expect(october.entries.some(entry => entry.title === 'Klartext um zehn')).toBe(true);
    expect(monthCalendar(withMotion, 10).entries.some(entry => entry.title === 'Klartext um zehn' || entry.title === 'Bundesparteitag')).toBe(false);
    expect(october.entries.find(entry => entry.title === 'Deutsche Einheit')?.background).toBe(true);
    expect(upcoming(withMotion, 2).some(entry => entry.background)).toBe(false);
  });

  it('keeps a vote in the month it was announced for once it is behind us, and lays the stages ahead on later months', () => {
    let state = loop.introduceBill(governmentState(9, 4), { changes: [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 14 }] });
    const id = state.world!.proposals!.at(-1)!.id;
    const stages = state.world!.procedures![state.world!.proposals!.at(-1)!.procedure].stages.length;
    const all = (from: GameState) => Array.from({ length: 12 }, (_, at) => monthCalendar(from, 9 + at).entries.filter(entry => entry.proposal === id)).flat();
    const planned = all(state);
    // Every stage once, the last one settles it; nothing of it reaches the list of what is coming on Lage.
    expect(planned.map(entry => entry.stage)).toEqual(Array.from({ length: stages }, (_, at) => at));
    expect(planned.map(entry => !!entry.expected)).toEqual([false, ...Array(stages - 1).fill(true)]);
    expect(planned.at(-1)!.final).toBe(true);
    expect(upcoming(state, 12).filter(entry => entry.proposal === id)).toHaveLength(1);
    const first = planned[0];
    for (let at = 0; at < 3; at++) state = loop.advanceRound({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
    const past = all(state).find(entry => entry.stage === first.stage)!;
    expect(past).toMatchObject({ round: first.round, date: first.date });
    expect(['passed', 'failed']).toContain(past.result);
    expect(past.record?.stage).toBe(first.stage);
    expect(upcoming(state, 3).some(entry => entry.result)).toBe(false);
  });
});
