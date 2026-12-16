/**
 * A pending bill's outlook in one word (screen audit 2, December 15): the
 * Vorhaben list and the Lage card said "knapp" for every bill that would fail
 * today, even one 332 votes short. The word now follows the first stage that
 * would fail in `previewProcedure`: "knapp" only within a few votes of what
 * that stage needs, "keine Mehrheit" beyond, "blockiert" where a body decides
 * without a count (the coalition committee, a cabinet, a veto player).
 */

import type { Proposal, StageRecord, World } from '@/lib/types/world';

export interface BillOutlook {
  word: 'Mehrheit' | 'knapp' | 'keine Mehrheit' | 'blockiert';
  /** True while the bill would pass today. */
  passes: boolean;
}

/** How close is close: 5 % of the votes the stage needs, at least 3 votes. */
const closeMargin = (required: number) => Math.max(3, Math.ceil(required * 0.05));

/** The votes the first failing stage lacks today, or null where it decides without a count. */
export function missingVotes(world: World, proposal: Proposal, failed: StageRecord): number | null {
  const stage = world.procedures?.[proposal.procedure]?.stages[failed.stage];
  const votes = failed.votes;
  if (!stage || !votes || stage.kind === 'coalition' || stage.rule === 'unanimity' || stage.rule === 'formal') return null;
  // An objection law fails when enough Länder object (and the Bundestag cannot override): the objecting votes over the line.
  if (stage.rule === 'objection') return Math.max(1, votes.no - votes.required + 1);
  return Math.max(1, Math.ceil(votes.required - votes.yes));
}

/** The outlook of a pending bill from its preview (the first record that fails, if any). */
export function billOutlook(world: World, proposal: Proposal, failed: StageRecord | undefined): BillOutlook {
  if (!failed) return { word: 'Mehrheit', passes: true };
  const missing = missingVotes(world, proposal, failed);
  if (missing === null) return { word: 'blockiert', passes: false };
  return { word: missing <= closeMargin(failed.votes!.required) ? 'knapp' : 'keine Mehrheit', passes: false };
}
