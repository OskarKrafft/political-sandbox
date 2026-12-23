/**
 * Which law made the difference (L10, T4; vision L8): the same game again,
 * from its start and its log, with one law falling the moment it is brought
 * in. Everything else the player did stays, no model is asked, and everyone
 * else reacts to the world as it then is. Compared is one question: where
 * would the party that stopped the failed bill stand today?
 *
 * A comparison, not a proof: without the law the other actors may take other
 * decisions on the way, and those count too.
 */

import type { Proposal, World } from '@/lib/types/world';
import { SCENARIOS } from '@/lib/game-data/scenarios';
import { whatChanged } from './world/attempts';
import { canReplay, rebuildWorld } from './world/counterfactual';
import { decidedRound, isCourtCase } from './world/legislation';
import { verbFor, withArticle } from './world/party-names';

/** Laws offered for the question at most. */
const OFFERED = 3;

/** Laws passed since a bill failed that a rerun can leave out: those on the same issue first, then the latest. */
export function lawsSince(world: World, bill: Proposal): Proposal[] {
  if (bill.status !== 'failed' || !canReplay(world, SCENARIOS[world.meta.scenarioId])) return [];
  const issues = new Set(bill.changes.map(change => world.institutions[change.institution]?.issue));
  const related = (law: Proposal) => law.changes.some(change => issues.has(world.institutions[change.institution]?.issue));
  return (world.proposals ?? [])
    .filter(law => law.status === 'enacted' && decidedRound(law) >= decidedRound(bill) && !isCourtCase(world, law))
    .sort((a, b) => Number(related(b)) - Number(related(a)) || decidedRound(b) - decidedRound(a))
    .slice(0, OFFERED);
}

export interface WithoutLaw {
  law: string;
  /** The decider's margin today as the game went, and without the law (at or above 0: yes). */
  actual: number;
  without: number;
  /** Whether the bill would pass today, as the game went and without the law. */
  passes: boolean;
  passesWithout: boolean;
  text: string;
}

/** The answer for one failed bill and one law; null where the game cannot be replayed or nobody weighs the bill. */
export function withoutLaw(world: World, billId: string, lawId: string): WithoutLaw | null {
  const scenario = SCENARIOS[world.meta.scenarioId];
  const bill = world.proposals?.find(proposal => proposal.id === billId);
  const law = world.proposals?.find(proposal => proposal.id === lawId);
  const today = bill && whatChanged(world, bill);
  if (!bill || !law || !today?.decider || today.decider.after === null || !canReplay(world, scenario)) return null;
  const other = rebuildWorld(world, scenario, { withoutBill: lawId });
  const same = other?.proposals?.find(proposal => proposal.id === billId);
  const then = other && same && whatChanged(other, same);
  if (!then?.decider || then.decider.id !== today.decider.id || then.decider.after === null) return null;
  const [actual, without] = [today.decider.after, then.decider.after];
  const [passes, passesWithout] = [!today.blocked, !then.blocked];
  const name = withArticle(today.decider.name, 'nominative');
  const were = verbFor(today.decider.name, 'wäre', 'wären');
  const place = Math.abs(without - actual) < 0.01 ? `${were} ${name} heute an derselben Stelle`
    : `${were} ${name} heute ${without > actual ? 'näher an einem Ja' : 'weiter von einem Ja entfernt'}`;
  const outcome = passes === passesWithout ? '' : passesWithout ? ', und der Entwurf käme durch' : ', und der Entwurf würde scheitern';
  return { law: lawId, actual, without, passes, passesWithout, text: `Ohne „${law.title}“ ${place}${outcome}.` };
}
