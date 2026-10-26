// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { governmentState } from './test-helpers';
import { GameLoop } from './GameLoop';
import { LESSON_COUNT, lessonMonth, monthsPlayed, nextLesson } from './onboarding';

const loop = new GameLoop();
const card = ACTION_DECKS.government.find(entry => entry.id === 'gov-minimum-wage')!;

describe('learning by playing: one lesson at a time, when it matters (vision 9.1)', () => {
  it('starts with the month\'s move, and moves on once the card is played', () => {
    const start = governmentState(4, 4);
    expect(monthsPlayed(start)).toBe(0);
    expect(nextLesson(start, [], null)).toMatchObject({ id: 'move', anchor: 'move' });
    // A card played: the move lesson has nothing left to explain.
    const played = loop.resolveAction(start, card);
    expect(nextLesson(played, [], null)?.id).not.toBe('move');
  });

  it('counts months from the first one the player can act in: the formation month does not count', () => {
    const start = governmentState(4, 4);
    // A full game's world starts at the formation; the goals are set when the player first acts.
    const formed = { ...start, world: { ...start.world!, meta: { ...start.world!.meta, startRound: 3 }, goals: [{ createdRound: 4 } as never] } };
    expect(monthsPlayed(formed)).toBe(0);
    expect(nextLesson(formed, [], null)?.id).toBe('move');
    expect(monthsPlayed(loop.advanceRound(formed))).toBe(1);
  });

  it('gives at most one new lesson a month, in order, and skips what is not relevant yet', () => {
    const start = governmentState(4, 4);
    // Dismissed this month: nothing more until the next one.
    expect(nextLesson(start, ['move'], lessonMonth(start))).toBeNull();
    let state = start;
    const shown: string[] = [];
    const seen: string[] = [];
    for (let month = 0; month < 10 && !state.campaign.result; month++) {
      const lesson = nextLesson(state, seen, null);
      if (lesson) { shown.push(lesson.id); seen.push(lesson.id); }
      const pending = state.campaign.pendingDilemma;
      if (pending) continue;
      state = loop.advanceRound(state);
    }
    // Each lesson once; the first month teaches the move; the report waits for a month to report on.
    expect(new Set(shown).size).toBe(shown.length);
    expect(shown[0]).toBe('move');
    expect(shown.indexOf('report')).toBeGreaterThan(0);
    expect(shown.length).toBeLessThanOrEqual(LESSON_COUNT);
  });

  it('explains a waiting decision before anything else in that month', () => {
    let state = governmentState(4, 8);
    for (let month = 0; month < 12 && !state.campaign.pendingDilemma; month++) state = loop.advanceRound(state);
    expect(state.campaign.pendingDilemma).toBeTruthy();
    expect(nextLesson(state, ['move'], null)).toMatchObject({ id: 'decision', anchor: 'lead' });
  });

  it('never changes the world, and says nothing once the campaign is over', () => {
    const start = governmentState(4, 4);
    const before = JSON.stringify(start.world);
    nextLesson(start, [], null);
    expect(JSON.stringify(start.world)).toBe(before);
    expect(nextLesson({ ...start, campaign: { ...start.campaign, result: { type: 'victory', reason: 'Test' } as never } }, [], null)).toBeNull();
  });

  it('explains a situation when the world first makes it matter, apart from the course (October 26)', () => {
    const state = governmentState(8, 4);
    const course = ['move', 'decision', 'motions', 'report', 'team', 'gm', 'workshop', 'delegate', 'goals', 'detail'];
    expect(nextLesson(state, course, null)).toBeNull();
    const shocked = { ...state, world: { ...state.world!, variables: { ...state.world!.variables, 'trade.usTariff': 16.5 } } };
    expect(nextLesson(shocked, course, null)).toMatchObject({ id: 'shock', situational: true, anchor: 'briefing' });
    const stressed = { ...state, world: { ...state.world!, variables: { ...state.world!.variables, 'kommunen.stress': 1.5 } } };
    expect(nextLesson(stressed, course, null)?.id).toBe('laender-budgets');
    const power = { ...state, world: { ...state.world!, variables: { ...state.world!.variables, 'norms.AFD': 0.8 } } };
    expect(nextLesson(power, course, null)?.id).toBe('power');
    expect(LESSON_COUNT).toBe(10);
  });
});
