/**
 * Where the 630 members stand on the start page (December 22, 2026): seated in the chamber, or gathered on the side
 * they vote for. Pure geometry, no state: the canvas in `VoteCrowd` moves the figures between these places.
 */
import { seatLayout } from './MajorityHemicycle';

export type Side = 'yes' | 'abstain' | 'no';
export interface Tally { yes: number; no: number; abstain: number }
export interface Spot { x: number; y: number }

/** A figure's height, and the distance from one row to the next, as shares of its width. */
export const FIGURE_HEIGHT = 1.62;
const ROW = 0.74;
/** A handful of abstentions stand in the gap between the two camps; more of them get a place of their own. */
const FEW = 12;

export interface CrowdPlan {
  /** Width of one figure and its place, in pixels. */
  pitch: number;
  zones: Record<Side, { x: number; width: number; perRow: number }>;
  /** Whether the abstentions have a camp of their own (three columns instead of two). */
  three: boolean;
  /** Height above the floor at which a camp holds the votes needed. */
  lineY: number;
  floor: number;
}

/** Shares of the width: two camps with a gap, or three. The labels below the floor use the same shares. */
export const crowdColumns = (tally: Tally): number[] => (tally.abstain > FEW ? [0.31, 0.035, 0.31, 0.035, 0.31] : [0.46, 0.08, 0.46]);

/** The largest figures with which every camp, and the line, fit under the ceiling. */
export function planCrowd(width: number, height: number, tally: Tally, needed: number): CrowdPlan {
  const three = tally.abstain > FEW;
  const columns = crowdColumns(tally).map(share => share * width);
  const starts = columns.map((_, index) => columns.slice(0, index).reduce((sum, column) => sum + column, 0));
  const zone = (index: number, pitch: number) => ({ x: starts[index], width: columns[index], perRow: Math.max(1, Math.floor(columns[index] / pitch - 0.5)) });
  const build = (pitch: number): CrowdPlan => {
    const zones = { yes: zone(0, pitch), abstain: zone(three ? 2 : 1, pitch), no: zone(three ? 4 : 2, pitch) };
    const top = (count: number, perRow: number) => (Math.max(1, Math.ceil(count / perRow)) - 1) * pitch * ROW + pitch * FIGURE_HEIGHT;
    const floor = height - 2;
    return { pitch, zones, three, floor, lineY: floor - top(needed, zones.yes.perRow) - pitch * 0.2 };
  };
  const highest = Math.max(tally.yes, tally.no, three ? tally.abstain : 0, needed);
  let pitch = 34;
  while (pitch > 4) {
    const plan = build(pitch);
    const rows = Math.ceil(highest / plan.zones.yes.perRow);
    if ((rows - 1) * pitch * ROW + pitch * (FIGURE_HEIGHT + 0.6) <= height) return plan;
    pitch -= 0.5;
  }
  return build(pitch);
}

/** The place of the `rank`-th figure of a camp: rows from the floor up, every other row set off by half a figure. */
export function campSpot(plan: CrowdPlan, side: Side, rank: number): Spot {
  const zone = plan.zones[side];
  const row = Math.floor(rank / zone.perRow);
  const column = rank % zone.perRow;
  const used = (zone.perRow + 0.5) * plan.pitch;
  return {
    x: zone.x + (zone.width - used) / 2 + (column + 0.5 + (row % 2 ? 0.5 : 0)) * plan.pitch,
    y: plan.floor - row * plan.pitch * ROW,
  };
}

/** The chamber before the vote: one place per member, from the left end to the right end. */
export function chamberSpots(width: number, height: number, members: number): { spots: Spot[]; pitch: number } {
  const seats = seatLayout(members);
  const scale = Math.min(width / 720, (height - 10) / 392);
  const left = (width - 720 * scale) / 2;
  return { spots: seats.map(seat => ({ x: left + seat.x * scale, y: height - 6 - (388 - seat.y) * scale })), pitch: Math.max(5, 13.5 * scale) };
}
