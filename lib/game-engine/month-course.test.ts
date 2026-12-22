import { describe, expect, it } from 'vitest';
import { GameLoop } from './GameLoop';
import { cockpitKpis } from './cockpit';
import { monthReport } from './briefing';
import { monthCourse } from './month-course';
import { governmentState } from './test-helpers';

const played = (months: number) => {
  const loop = new GameLoop();
  let state = governmentState(2, 42);
  for (let month = 0; month < months; month++) {
    state = loop.advanceRound({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
  }
  return state;
};

describe('the way the key numbers came', () => {
  it('reads every month back from the world\'s history, newest first', () => {
    const state = played(4), world = state.world!;
    const kpis = cockpitKpis(state), course = monthCourse(state, kpis)!;
    expect(course.months).toBe(world.meta.round - world.meta.startRound);
    for (const kpi of kpis) {
      const history = world.history[kpi.id];
      expect(course.rows[kpi.id].at(0)).toBeCloseTo(kpi.value);
      expect(course.rows[kpi.id].at(1)! + kpi.delta!).toBeCloseTo(kpi.value);
      expect(course.rows[kpi.id].at(course.months)).toBe(history[0]);
      expect(course.rows[kpi.id].at(course.months + 1)).toBeNull();
    }
    expect(course.label(0)).toBe(monthReport(state)!.month);
  });

  it('gives every row an equally long track that holds its whole way', () => {
    const state = played(4), kpis = cockpitKpis(state), course = monthCourse(state, kpis)!;
    const lengths = new Set(kpis.map(kpi => course.rows[kpi.id].to - course.rows[kpi.id].from));
    expect(lengths.size).toBe(1);
    for (const kpi of kpis) for (let ago = 0; ago <= course.months; ago++) {
      const { at, from, to } = course.rows[kpi.id];
      expect(at(ago)!).toBeGreaterThanOrEqual(from);
      expect(at(ago)!).toBeLessThanOrEqual(to);
    }
  });

  it('claims no month for a number that paused, beyond the government in office', () => {
    const state = played(4), world = state.world!;
    const history = { ...world.history, 'coalition.stability': world.history['coalition.stability'].slice(1) };
    const paused = { ...state, world: { ...world, history, meta: { ...world.meta, governmentSince: world.meta.round - 2 } } };
    const { at } = monthCourse(paused, cockpitKpis(paused))!.rows['coalition.stability'];
    expect(at(2)).not.toBeNull();
    expect(at(3)).toBeNull();
  });
});
