// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { dilemmaFor } from '@/lib/game-data/campaign-events';
import { GameLoop } from './GameLoop';
import { governmentState } from './test-helpers';
import { decisionsIn, monthDecisions } from './decisions';
import { monthFacts, monthReport } from './briefing';
import { motionView, pendingMotions } from './motions';

const loop = new GameLoop();
/** Months on, the first course taken whenever a dilemma waits, until a motion with a real choice is on the table. */
function withMotion(): GameState {
  let state = governmentState(2);
  for (let month = 0; month < 8; month++) {
    const pending = state.campaign.pendingDilemma;
    if (pending) state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world!)!.choices[0].id);
    if (pendingMotions(state.world!).some(proposal => !motionView(state.world!, proposal).firewall)) return state;
    state = loop.advanceRound(state);
  }
  throw new Error('no motion with a choice within eight months');
}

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
    const state = withMotion();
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

  it('reports a quiet month as one in which the player decided nothing', () => {
    const state = governmentState(2);
    const next = loop.advanceRound(state);
    expect(monthReport(next)!.decisions).toEqual([]);
  });
});
