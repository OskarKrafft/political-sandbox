import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { dilemmaFor } from '../game-data/campaign-events';
import { monthAims } from './aims';
import { GameLoop } from './GameLoop';
import { momentHeadline, monthMoments } from './month-moments';
import { governmentState } from './test-helpers';

const loop = new GameLoop();
/** Plays a card for a law, then months until the bill is decided. */
function decide(aim: 'law' | 'bold'): GameState {
  let state = governmentState(4, 7);
  let bill: string | undefined;
  for (let month = 0; month < 14; month++) {
    const pending = state.campaign.pendingDilemma;
    if (pending) state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world)!.choices[0].id);
    if (!bill) {
      const move = monthAims(state).find(entry => entry.id === aim)?.moves.find(entry => !entry.closed && entry.preview);
      if (move) { state = loop.resolveAction(state, move.card); bill = state.world!.proposals!.at(-1)!.id; }
    }
    state = loop.advanceRound(state);
    const now = state.world!.proposals!.find(entry => entry.id === bill);
    if (now && now.status !== 'pending') return state;
  }
  return state;
}

describe('the month\'s moments', () => {
  it('has none in a month nothing was decided', () => {
    expect(monthMoments(governmentState(4))).toEqual([]);
    expect(momentHeadline([])).toBeNull();
  });

  it('leads the report of the month a law passes with the law: its stations, what holds now, and only that month', () => {
    const state = decide('law');
    const moment = monthMoments(state).find(entry => entry.kind === 'law');
    if (moment?.kind !== 'law') throw new Error('no law passed');
    expect(momentHeadline(monthMoments(state))).toMatchObject({ tone: 'good', text: expect.stringMatching(/beschlossen\.$/) });
    expect(moment.stations.length).toBeGreaterThan(1);
    expect(moment.stations.every(station => station.passed)).toBe(true);
    expect(moment.content.join(' ')).toMatch(/\S/);
    expect(moment.timing).toMatch(/voll/);
    expect(moment.vote!.yes).toBeGreaterThan(moment.vote!.no);
    const pending = state.campaign.pendingDilemma;
    const free = pending ? loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world)!.choices[0].id) : state;
    expect(monthMoments(loop.advanceRound(free)).some(entry => entry.kind === 'law' && entry.proposal.id === moment.proposal.id)).toBe(false);
  });

  it('says when a bill of the player fell, and where', () => {
    const moments = monthMoments(decide('bold'));
    const lost = moments.find(entry => entry.kind === 'lost');
    if (lost?.kind !== 'lost') throw new Error('no bill fell');
    expect(lost.way).toMatch(/^Gescheitert /);
    expect(lost.stations.at(-1)!.passed).toBe(false);
    if (!moments.some(entry => entry.kind !== 'lost')) expect(momentHeadline(moments)!.tone).toBe('bad');
  });
});
