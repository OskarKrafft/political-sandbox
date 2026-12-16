// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { governmentState } from './test-helpers';
import { lessonMonth, nextLesson } from './onboarding';

describe('the chief of staff on the situation: notes about the world, not the buttons (vision 9.1, December 16)', () => {
  it('says nothing in an ordinary first month: the screens explain themselves', () => {
    expect(nextLesson(governmentState(4, 4), [], null)).toBeNull();
  });

  it('explains a situation when the world first makes it matter, once, at most one a month', () => {
    const state = governmentState(8, 4);
    const shocked = { ...state, world: { ...state.world!, variables: { ...state.world!.variables, 'trade.usTariff': 16.5 } } };
    expect(nextLesson(shocked, [], null)).toMatchObject({ id: 'shock', anchor: 'briefing' });
    expect(nextLesson(shocked, ['shock'], null)).toBeNull();
    expect(nextLesson(shocked, [], lessonMonth(shocked))).toBeNull();
    const stressed = { ...state, world: { ...state.world!, variables: { ...state.world!.variables, 'kommunen.stress': 1.5 } } };
    expect(nextLesson(stressed, [], null)?.id).toBe('laender-budgets');
    const power = { ...state, world: { ...state.world!, variables: { ...state.world!.variables, 'norms.AFD': 0.8 } } };
    expect(nextLesson(power, [], null)?.id).toBe('power');
  });

  it('never changes the world, and says nothing once the campaign is over', () => {
    const start = governmentState(4, 4);
    const shocked = { ...start, world: { ...start.world!, variables: { ...start.world!.variables, 'trade.usTariff': 16.5 } } };
    const before = JSON.stringify(shocked.world);
    nextLesson(shocked, [], null);
    expect(JSON.stringify(shocked.world)).toBe(before);
    expect(nextLesson({ ...shocked, campaign: { ...shocked.campaign, result: { type: 'victory', reason: 'Test' } as never } }, [], null)).toBeNull();
  });
});
