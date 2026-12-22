/**
 * The Länder as the map shows them (a projection, read-only): who governs
 * each, its Bundesrat votes, whether its government is made of the federal
 * coalition's parties only, and — for a decided or previewed Bundesrat stage —
 * how it votes and why. Nothing here decides anything; the votes come from
 * `decideStage` (the record of a bill) or `previewEveryStage` (today's verdict).
 */

import type { ActorId, StageRecord, Vote, World, WorldChange } from '../types/world';
import { actorsOfKind } from './world/model';
import { draftProposal, previewEveryStage } from './world/legislation';
import { billTitle } from './bills';
import { landPartyName } from './world/party-names';

export type LandBloc = 'coalition' | 'mixed' | 'opposition';

export interface LandView {
  /** The shape's id (`bw`); the world's actor is `land.bw`. */
  id: string;
  actor: ActorId;
  name: string;
  votes: number;
  government: string[];
  /** The government's parties as the world names them ("Grüne", "CDU/CSU"). */
  names: string[];
  /** The same parties as the Land names them: the Union is the CDU there, in Bavaria the CSU. */
  landNames: string[];
  /** The party that leads the Land government (the first named). */
  lead: string;
  /** Made only of the federal coalition's parties, with others, or without them. */
  bloc: LandBloc;
  vote?: Vote;
  reason?: string;
  /** Election night: the party with the most second votes in the Land (`label` as it stood there, "CSU"). */
  result?: { party: string; label: string };
}

export function landsView(world: World, record?: StageRecord | null): LandView[] {
  const governing = world.meta.governingParties as string[];
  return actorsOfKind(world, 'land_government').map(land => {
    const government = [...(land.government ?? [])];
    const inside = government.filter(party => governing.includes(party)).length;
    const decided = record?.votes?.byActor[land.id];
    return {
      id: land.id.replace(/^land\./, ''), actor: land.id, name: land.displayName, votes: land.weight, government, names: government.map(party => world.actors[party]?.displayName ?? party),
      landNames: government.map(party => landPartyName(world.actors[party]?.displayName ?? party, land.id)), lead: government[0] ?? '',
      bloc: inside === government.length && inside > 0 ? 'coalition' : inside > 0 ? 'mixed' : 'opposition',
      ...(decided ? { vote: decided.vote, reason: decided.reason } : {}),
    };
  });
}

/** The Bundesrat's arithmetic: votes of Länder governed by the coalition alone, with others, without it; the majority. */
export function bundesratBlocs(world: World): Record<LandBloc, number> & { total: number; majority: number } {
  const lands = landsView(world);
  const sum = (bloc: LandBloc) => lands.filter(land => land.bloc === bloc).reduce((total, land) => total + land.votes, 0);
  const total = lands.reduce((sum, land) => sum + land.votes, 0);
  return { coalition: sum('coalition'), mixed: sum('mixed'), opposition: sum('opposition'), total, majority: Math.floor(total / 2) + 1 };
}

/**
 * How the Bundesrat would decide on these changes today, as if every earlier
 * stage had passed (a bill that fails in the coalition committee still shows
 * where the Länder stand), or null without a Bundesrat stage.
 */
export function bundesratPreview(world: World, changes: WorldChange[]): StageRecord | null {
  if (!world.procedures || !changes.length) return null;
  const proposal = draftProposal(world, world.meta.player, changes, billTitle(world, changes));
  if (!proposal) return null;
  return previewEveryStage(world, proposal).find(record => record.kind === 'bundesrat') ?? null;
}
