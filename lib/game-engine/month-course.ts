/**
 * The way the key numbers came, for the month report's rewind (December 22, 2026): where each stood at the end of
 * every month so far, and what the player decided then. A projection of the world's history; nothing reads it back.
 */
import type { GameState } from '@/lib/types/game-state';
import { monthLabel } from './bills';
import type { Kpi } from './cockpit';
import { decisionsIn } from './decisions';

export interface CourseRow {
  /** The value `ago` months before the report's, or null where the world kept none. */
  at: (ago: number) => number | null;
  /** The track the figure stands on; every row's is equally long, so a point is as wide everywhere. */
  from: number;
  to: number;
}

export interface MonthCourse {
  /** How many months back the numbers reach. */
  months: number;
  rows: Record<string, CourseRow>;
  /** "April 2025": the month at whose end the numbers stood there. */
  label: (ago: number) => string;
  /** What the player decided in that month, in the words of its report. */
  decided: (ago: number) => string[];
}

/** Every track shows at least this many points. */
const TRACK = 24;
const MARGIN = 3;

export function monthCourse(state: GameState, kpis: Kpi[]): MonthCourse | null {
  const world = state.world;
  if (!world) return null;
  const { round, startRound, governmentSince } = world.meta;
  const reach = (id: string) => {
    const length = world.history[id]?.length ?? 0;
    // A number that paused (a coalition that ended and another that began) is only sure since this government.
    return length === round - startRound + 1 ? length - 1 : Math.max(0, Math.min(length - 1, round - (governmentSince ?? startRound)));
  };
  const values = Object.fromEntries(kpis.map(kpi => {
    const past = (world.history[kpi.id] ?? []).slice(-reach(kpi.id) - 1);
    return [kpi.id, past.length ? past : [kpi.value]];
  }));
  const span = (list: number[]) => Math.max(...list) - Math.min(...list);
  const length = Math.min(100, Math.max(TRACK, ...kpis.map(kpi => span(values[kpi.id]) + 2 * MARGIN)));
  return {
    months: Math.max(0, ...kpis.map(kpi => values[kpi.id].length - 1)),
    rows: Object.fromEntries(kpis.map(kpi => {
      const list = values[kpi.id];
      const middle = (Math.max(...list) + Math.min(...list)) / 2;
      const from = Math.round(Math.min(100 - length, Math.max(0, middle - length / 2)));
      return [kpi.id, { at: (ago: number) => list.at(-1 - ago) ?? null, from, to: from + length }];
    })),
    label: ago => monthLabel(world, round - 1 - ago),
    decided: ago => decisionsIn(state, state.round.number - 1 - ago).map(line => line.text),
  };
}
