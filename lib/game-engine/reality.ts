/**
 * Your world and the real one (vision 9.2: "a comparison between your world
 * and the real one"; G14). For every point of the real world the game knows
 * and the player's world has reached: what the polls or a Landtag election
 * said there, beside what this world says. A projection only — the world
 * never reads reality, and the game forecasts nothing (vision 12).
 *
 * The world has no "others": its polls share the votes among the modelled
 * parties. Real shares are compared as they were published; the world's
 * share is scaled down by the others' real share where a point lists every
 * party, so that both add up the same way.
 */

import type { World } from '../types/world';
import { REAL_LANDTAG_2026, REAL_POLLS_2025, type RealityStatus } from '../game-data/scenario-2025/reality';
import { monthLabel } from './bills';

export interface RealityRow { party: string; name: string; real: number; world: number | null }
export interface RealityPoint { kind: 'polls' | 'landtag'; label: string; month: string; status: RealityStatus; source: string; rows: RealityRow[] }

const SCENARIO = 'germany-2025';
const STATUS_LABEL: Record<RealityStatus, string> = { official: 'amtlich', preliminary: 'vorläufig', average: 'Umfragemittel', secondary: 'Sekundärquelle' };
export const realityStatusLabel = (status: RealityStatus): string => STATUS_LABEL[status];

/** A headline variable at a past round, from the world's history (the current round from its state). */
function valueAt(world: World, id: string, round: number): number | null {
  if (round === world.meta.round) return world.variables[id] ?? null;
  const history = world.history[id];
  const index = round - world.meta.startRound;
  return history && index >= 0 && index < history.length ? history[index] : null;
}

/** The Landtag election this world held in a Land at a round, with its shares (null if it held none, or before the shares were logged). */
function worldLandtag(world: World, land: string, round: number): Record<string, number> | null {
  const entry = world.log.find(item => item.id === `landtag:${land}:${round}`);
  return entry && entry.kind === 'decision' && entry.shares ? entry.shares : null;
}

export function realityComparison(world: World): RealityPoint[] | null {
  if (world.meta.scenarioId !== SCENARIO) return null;
  const name = (party: string) => world.actors[party]?.displayName ?? party;
  const points: RealityPoint[] = [];
  for (const poll of REAL_POLLS_2025) {
    if (poll.round > world.meta.round || poll.round < world.meta.startRound) continue;
    const listed = Object.values(poll.shares).reduce((sum: number, value) => sum + (value ?? 0), 0);
    // When every modelled party is listed, the rest are the others; the world's shares are scaled to leave them their room.
    const complete = Object.keys(poll.shares).length >= 7;
    const scale = complete ? listed / 100 : 1;
    points.push({
      kind: 'polls', label: poll.label, month: monthLabel(world, poll.round), status: poll.status, source: poll.source,
      rows: Object.entries(poll.shares).map(([party, real]) => {
        const value = valueAt(world, `poll.${party}`, poll.round);
        return { party, name: name(party), real: real!, world: value === null ? null : value * scale };
      }),
    });
  }
  for (const election of REAL_LANDTAG_2026) {
    if (election.round > world.meta.round) continue;
    const shares = worldLandtag(world, election.land, election.round);
    points.push({
      kind: 'landtag', label: election.label, month: monthLabel(world, election.round), status: election.status, source: election.source,
      rows: Object.entries(election.shares).map(([party, real]) => ({ party, name: name(party), real: real!, world: shares?.[party] ?? null })),
    });
  }
  return points;
}
