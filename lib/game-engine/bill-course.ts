/**
 * Where every bill stood, month by month, for the board on the Vorhaben tab (December 22, 2026): read back from each
 * bill's record. A projection; the only guess in it (how a pending bill would end) is today's preview, made elsewhere.
 */
import type { Proposal, World } from '@/lib/types/world';
import { firstStageFor, isCourtCase } from './world/legislation';
import { isOppositionMotion } from './world/parties';

export type StationId = 'coalition' | 'cabinet' | 'europe' | 'bundestag' | 'bundesrat' | 'other' | 'enacted';

const STATIONS: { id: StationId; label: string; /** Shown even when no bill has ever stood there. */ always?: boolean }[] = [
  { id: 'coalition', label: 'Koalition', always: true },
  { id: 'cabinet', label: 'Kabinett', always: true },
  { id: 'europe', label: 'Europa' },
  { id: 'other', label: 'Weitere' },
  { id: 'bundestag', label: 'Bundestag', always: true },
  { id: 'bundesrat', label: 'Bundesrat', always: true },
  { id: 'enacted', label: 'In Kraft', always: true },
];

/** The bills the Vorhaben tab lists: not another opposition party's motion, not a case before the court. */
export const isPlan = (world: World, proposal: Proposal): boolean => !isOppositionMotion(world, proposal) && !isCourtCase(world, proposal);

export interface BillPlace {
  station: StationId;
  /** It ended there: the station's vote stopped it. */
  failed: boolean;
}

/** The station a stage of a bill's procedure belongs to. */
export function stationOf(world: World, proposal: Proposal, stage: number): StationId {
  const kind = world.procedures?.[proposal.procedure]?.stages[stage]?.kind;
  if (kind === 'coalition' || kind === 'cabinet' || kind === 'bundestag' || kind === 'bundesrat') return kind;
  return kind === 'commission' || kind === 'european_parliament' || kind === 'council' || kind === 'member_states' ? 'europe' : 'other';
}

/** Where a bill stood in the month of `round`, or null before it was introduced. */
export function billAt(world: World, proposal: Proposal, round: number): BillPlace | null {
  if (proposal.createdRound > round) return null;
  const last = proposal.record.filter(entry => entry.round <= round).at(-1);
  const decided = last === proposal.record.at(-1);
  if (decided && proposal.status === 'enacted') return { station: 'enacted', failed: false };
  if (last && decided && proposal.status === 'failed') return { station: stationOf(world, proposal, last.stage), failed: true };
  if (decided) return { station: stationOf(world, proposal, proposal.stage), failed: false };
  const procedure = world.procedures?.[proposal.procedure];
  // A stage that refused and did not end the bill (the mediation committee) keeps it where it is.
  const stage = last ? last.stage + (last.passed ? 1 : 0) : procedure ? firstStageFor(world, proposal.author, procedure) : 0;
  return { station: stationOf(world, proposal, stage), failed: false };
}

/** The stations the board needs for these bills, in the order bills pass them. */
export function stationsFor(world: World, proposals: Proposal[]) {
  const used = new Set(proposals.flatMap(proposal => [proposal.stage, ...proposal.record.map(entry => entry.stage)].map(stage => stationOf(world, proposal, stage))));
  return STATIONS.filter(station => station.always || used.has(station.id)).map(({ id, label }) => ({ id, label }));
}

/** What happened to the bills in the month of `round`, the votes first, then the drafts brought in. */
export function billNews(world: World, proposals: Proposal[], round: number): string[] {
  return [
    ...proposals.flatMap(proposal => proposal.record.filter(entry => entry.round === round).map(entry => {
      const label = world.procedures?.[proposal.procedure]?.stages[entry.stage]?.label ?? 'Verfahren';
      const through = entry === proposal.record.at(-1) && proposal.status === 'enacted';
      return `${proposal.title} ${through ? 'beschlossen' : entry.passed ? `durch: ${label}` : `gescheitert: ${label}`}`;
    })),
    ...proposals.filter(proposal => proposal.createdRound === round).map(proposal => `${proposal.title} eingebracht`),
  ];
}
