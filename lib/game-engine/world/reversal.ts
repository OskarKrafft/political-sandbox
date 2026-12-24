/**
 * Undoing a rival's law (December 24, 2026; roadmap L10, T6; vision 7.1,
 * pillar 2): after a change of office the new majority reviews what the old
 * one decided. Any party but the author may want a rule back as it was, in
 * government or in opposition; partners in office leave each other's laws alone.
 *
 * It is one more value a party weighs for a rule, next to steps of its range
 * (`partyOptions`), through the procedure any bill takes. Whether it wants
 * it follows from its own course: habit, its voters and its partners speak
 * for leaving the law alone. A party that did not carry the law has a word to
 * keep when it takes back exactly that law (`parties.reversalMotive`), which
 * a further cut does not have. Every party has it against every other.
 *
 * Taking back a rule ends the rule. Homes built or bought, members won and
 * habits formed are state of their own and go on by their own rules.
 *
 * Stepping stones (G60): one rule at a time, never a package; the word to
 * keep is an estimate, not a remembered promise.
 */

import type { ActorId, Institution, Proposal, World } from '@/lib/types/world';
import { decidedRound, isCourtCase } from './legislation';
import { model } from './settings';

/** The model version (`WorldStart.model`) from which parties take back rivals' laws. */
export const REVERSAL_SINCE = 13;

export interface Reversible {
  /** The rival's law whose rule could be taken back. */
  law: Proposal;
  /** The value before the law. */
  before: number;
}
/** A law a party could take back, and whether it is on record against it: then it has a word to keep. */
export interface ReversibleBy extends Reversible { opposed: boolean }

/** Laws in force by rule (`institution.parameter`): the last one that set it, with the value it replaced. Only where the rule still stands as the law left it. */
export function standingLaws(world: World): Map<string, Reversible> {
  const standing = new Map<string, Reversible>();
  const enacted = (world.proposals ?? []).filter(proposal => proposal.status === 'enacted' && !isCourtCase(world, proposal)).sort((a, b) => decidedRound(a) - decidedRound(b));
  for (const law of enacted) for (const change of law.changes) {
    const key = `${change.institution}.${change.parameter}`;
    const institution = world.institutions[change.institution];
    const entry = lastChange(institution, change.parameter);
    if (entry && Math.abs(entry.to - institution.parameters[change.parameter]) < 1e-9 && Math.abs(entry.from - entry.to) > 1e-9) standing.set(key, { law, before: entry.from });
    else standing.delete(key);
  }
  return standing;
}

const lastChange = (institution: Institution | undefined, parameter: string) => [...(institution?.history ?? [])].reverse().find(entry => entry.parameter === parameter);

/** Whether a party carried a law: it wrote it, consented to it, or its members voted for it. Without a vote on record nobody is known to have opposed it. */
export function carried(law: Proposal, party: ActorId): boolean {
  if (law.author === party || (law.agreedBy as string[] | undefined)?.includes(party)) return true;
  const votes = [...law.record].reverse().find(record => record.kind === 'bundestag')?.votes?.byActor;
  return !votes || votes[party]?.vote === 'yes';
}

/** The laws a party may want to take back: those of others, except of a party it governs with. */
export function reversibleBy(world: World, party: ActorId, standing = standingLaws(world)): Map<string, ReversibleBy> {
  if ((world.meta.start?.model ?? 1) < REVERSAL_SINCE) return new Map();
  const governing = world.meta.governingParties as string[];
  const together = (author: string) => governing.includes(author) && governing.includes(party);
  return new Map([...standing]
    .filter(([, { law }]) => law.author !== party && !together(law.author))
    .map(([key, entry]) => [key, { ...entry, opposed: !carried(entry.law, party) }]));
}

/** What keeping its word adds to a party's motive for taking a law back. */
export const reversalMotive = (world: World): number => model(world).parties.reversalMotive;
