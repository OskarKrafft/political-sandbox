// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { GameLoop } from './GameLoop';
import { governmentState, stateWithMotion } from './test-helpers';
import { decisionsIn, monthDecisions } from './decisions';
import { chiefOfStaffLine, monthFacts, monthReport } from './briefing';
import { motionView, pendingMotions } from './motions';

const loop = new GameLoop();

describe('the month as decisions (vision 9.1; owner, October 27)', () => {
  it('opens with what waits this month, in the screen\'s order: a dilemma that holds the month, then the move', () => {
    const pending = loop.advanceRound(governmentState(3));
    expect(pending.campaign.pendingDilemma?.dilemmaId).toBe('first-hundred-days');
    const agenda = monthDecisions(pending);
    expect(agenda[0]).toMatchObject({ kind: 'dilemma', status: 'open', blocking: true, anchor: 'decision-dilemma' });
    expect(agenda.at(-1)).toMatchObject({ kind: 'move', status: 'open', blocking: false, anchor: 'decision-move' });
    expect(agenda.at(-1)!.note).toMatch(/^Nach der politischen Entscheidung/);
    // Taken: the course is named, and the line no longer points at a panel that has gone.
    const chosen = loop.resolveDilemma(pending, pending.campaign.pendingDilemma!.instanceId, 'listen');
    expect(monthDecisions(chosen)[0]).toMatchObject({ kind: 'dilemma', status: 'decided', blocking: false, anchor: '' });
    expect(monthDecisions(chosen)[0].note).toMatch(/^Dein Kurs: /);
  });

  it('says what happens without a decision on motions, and records the player\'s line, card and course for the month report (multi-round)', () => {
    const state = stateWithMotion();
    const motions = monthDecisions(state).find(decision => decision.kind === 'motions')!;
    expect(motions).toMatchObject({ status: 'default', anchor: 'decision-motions' });
    expect(motions.note).toBe('Ohne Entscheidung lehnt deine Partei mit der Koalition ab.');
    const motion = pendingMotions(state.world!).find(proposal => !motionView(state.world!, proposal).firewall)!;
    const lined = loop.setLine(state, motion.id, 'free');
    const card = ACTION_DECKS.government.find(entry => entry.id === 'gov-infrastructure-compromise')!;
    const played = loop.resolveAction({ ...lined, hand: [card] }, card);
    const agenda = monthDecisions(played);
    if (pendingMotions(played.world!).filter(proposal => !motionView(played.world!, proposal).firewall).length === 1) {
      expect(agenda.find(decision => decision.kind === 'motions')).toMatchObject({ status: 'decided' });
      expect(agenda.find(decision => decision.kind === 'motions')!.note).toMatch(/: freigeben$/);
    }
    expect(agenda.at(-1)).toMatchObject({ kind: 'move', status: 'decided' });
    expect(agenda.at(-1)!.note).toBe(`Gespielt: ${played.events.at(-1)!.title}`);
    // The month ends: the report opens with what the player decided, and the narrator hears it first.
    const next = loop.advanceRound(played);
    const report = monthReport(next)!;
    const texts = report.decisions.map(line => line.text);
    expect(texts).toEqual(expect.arrayContaining([played.events.at(-1)!.title, expect.stringMatching(/^Die SPD gibt die Abstimmung frei: /)]));
    expect(report.decisions.find(line => line.text === played.events.at(-1)!.title)!.detail).toMatch(/Vorschlag \(Einspruchsgesetz\)/);
    // One act, one line: the card's own line names the bill it introduced, with no second "Eingebracht" line (screen audit 2).
    const introduced = next.world!.proposals!.filter(proposal => proposal.author === next.world!.meta.player && proposal.createdRound === next.world!.meta.round - 1);
    expect(introduced.length).toBeGreaterThan(0);
    for (const proposal of introduced) expect(texts).not.toContain(`Eingebracht: ${proposal.title}`);
    expect(report.decisions.find(line => line.text === played.events.at(-1)!.title)!.detail).toMatch(new RegExp(`^Eingebracht als „${introduced[0].title}“ · Vorschlag`));
    expect(monthFacts(report)[0]).toMatch(/^Entscheidung der Parteiführung: /);
    expect(decisionsIn(next, next.round.number)).toEqual([]);
  });

  it('leaves what the month turn decided to the month it happened in: other parties\' failed motions are no decisions of the player (multi-round)', () => {
    // Month walk, December 23, 2026: the AfD's and the Left's motions failed at the end of April as the SPD wanted, and
    // the May report listed them as „Deine Entscheidungen“ in red, with „Einen Abend ärgern“ from the chief of staff.
    let state = governmentState(1, 42);
    const reports = [];
    for (let i = 0; i < 4; i++) {
      state = { ...loop.advanceRound(state), campaign: { ...state.campaign, pendingDilemma: null } };
      reports.push(monthReport(state)!);
    }
    const failedIn = reports.find(report => report.laws.some(line => line.text === 'Gescheitert im Bundestag: Antrag der AfD: Asyl- und Grenzpolitik'))!;
    expect(failedIn.month).toBe('April 2025');
    expect(failedIn.laws.find(line => line.text === 'Gescheitert im Bundestag: Antrag der AfD: Asyl- und Grenzpolitik')!.tone).toBe('neutral');
    for (const report of reports) {
      expect(report.decisions.filter(line => /^(Gescheitert|Beschlossen)/.test(line.text))).toEqual([]);
      expect(chiefOfStaffLine(report)).not.toMatch(/Antrag der/);
    }
    // The events themselves stay in the log as they were (old saves carry them).
    expect(state.events.some(event => /^decision:\d+:\d+$/.test(event.id) && event.title.startsWith('Gescheitert (Bundestag): Antrag der AfD'))).toBe(true);
  });

  it('reports a quiet month as one in which the player decided nothing', () => {
    const state = governmentState(2);
    const next = loop.advanceRound(state);
    expect(monthReport(next)!.decisions).toEqual([]);
  });
});
