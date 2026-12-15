/**
 * "Deine Bilanz" (G58, December 15, 2026): what the laws in force do against
 * the problems people feel, as voters credit it — the record of a term
 * (`record.<issue>`, world/mechanics.ts) told per issue, with the laws behind
 * it and what it is worth in the polls. A projection: it reads the world and
 * writes nothing.
 */

import type { World } from '@/lib/types/world';
import { actorsOfKind, issueIds, issueResponsibility, lawAuthors } from './world/model';
import { model } from './world/settings';

export interface RecordLaw {
  /** The rule as the player knows it ("Gemeinnütziger und kommunaler Wohnungsbau"). */
  label: string;
  /** The party whose enacted bill set it last; null for a rule no bill changed (a court, the start). */
  author: string | null;
  authorName: string | null;
  own: boolean;
  /** True while the rule's effect is still phasing in (implementation lag). */
  phasing: boolean;
}

export interface RecordRow {
  issue: string;
  label: string;
  /** Relief voters credit, on the 0–100 scale of problem pressure (negative: the laws made it worse). */
  points: number;
  /** The party's claim on it: its bills and its ministry (0–1). */
  claim: number;
  laws: RecordLaw[];
  /** The problem's pressure now and at the start, 0–100. */
  pressure: number;
  pressureAtStart: number;
}

export interface TermRecord {
  party: string;
  governing: boolean;
  rows: RecordRow[];
  /** About this many points of the party's poll come from voters crediting its record (0 for an unchanged world). */
  pollPoints: number;
  /** About this many points of government approval come from the record. */
  approvalPoints: number;
  /** The contested assumption the credit rests on, with its current option. */
  assumption: { id: string; question: string; option: string } | null;
  /** False in saves from before the record (December 15, 2026). */
  available: boolean;
}

const LIMIT = 0.0005;

/** The rules in force that move an issue's problem, with who wrote them. */
function lawsOn(world: World, issue: string, party: string): RecordLaw[] {
  const authorOf = new Map<string, string>();
  for (const proposal of world.proposals ?? []) if (proposal.status === 'enacted' && proposal.sourceLogId) authorOf.set(proposal.sourceLogId, proposal.author);
  const laws: (RecordLaw & { size: number })[] = [];
  for (const institution of Object.values(world.institutions)) {
    let size = 0;
    let author: string | null = null;
    let phasing = false;
    for (const effect of institution.problemEffects) {
      if (effect.issue !== issue) continue;
      const reference = institution.parameterDefinitions[effect.parameter]?.reference ?? 0;
      const target = institution.parameters[effect.parameter] - reference;
      const active = institution.effective[effect.parameter] - reference;
      if (Math.abs(target) < 1e-9 && Math.abs(active) < 1e-9) continue;
      size += Math.abs(effect.perUnit * (Math.abs(active) > 1e-9 ? active : target));
      phasing ||= Math.abs(institution.effective[effect.parameter] - institution.parameters[effect.parameter]) > 1e-9;
      const last = institution.history.findLast(entry => entry.parameter === effect.parameter);
      author = (last && authorOf.get(last.sourceLogId)) ?? author;
    }
    if (size > 0) laws.push({ label: institution.label, author, authorName: author ? world.actors[author]?.displayName ?? author : null, own: author === party, phasing, size });
  }
  return laws.sort((a, b) => b.size - a.size).map(law => ({ label: law.label, author: law.author, authorName: law.authorName, own: law.own, phasing: law.phasing }));
}

export function termRecord(world: World, party: string = world.meta.player): TermRecord {
  const available = issueIds(world).some(issue => world.variables[`record.${issue}`] !== undefined);
  const governing = world.meta.governingParties.includes(party);
  const authors = lawAuthors(world);
  const share = model(world).record.authorShare;
  const rows: RecordRow[] = [];
  for (const issue of issueIds(world)) {
    const value = world.variables[`record.${issue}`] ?? 0;
    if (Math.abs(value) < LIMIT) continue;
    const responsibility = issueResponsibility(world, party, issue);
    rows.push({
      issue, label: world.issues[issue].label, points: value * 100,
      claim: share * (authors[issue]?.[party] ?? 0) + (1 - share) * responsibility,
      laws: lawsOn(world, issue, party),
      pressure: (world.variables[`problem.${issue}`] ?? 0) * 100,
      pressureAtStart: (world.variables[`reference.problem.${issue}`] ?? 0) * 100,
    });
  }
  rows.sort((a, b) => Math.abs(b.points) - Math.abs(a.points));

  // What the record is worth: the logit groups of the last month, as points (the slope of the logistic at the level reached).
  const cache = world.termCache.opinion;
  const segments = actorsOfKind(world, 'voter_segment');
  const poll = (world.variables[`poll.${party}`] ?? 0) / 100;
  const credit = party === world.meta.player ? cache?.['p:credit'] : undefined;
  const pollPoints = credit ? 100 * poll * (1 - poll) * segments.reduce((sum, segment, k) => sum + segment.weight * (credit[k] ?? 0), 0) : 0;
  const record = cache?.['a:record'];
  const approvalPoints = record ? 100 * segments.reduce((sum, segment, k) => {
    const approval = world.variables[`approval.${segment.id}`] ?? 0.5;
    return sum + segment.weight * approval * (1 - approval) * (record[k] ?? 0);
  }, 0) : 0;

  const assumption = world.assumptions.credit_for_results;
  return {
    party, governing, rows, pollPoints, approvalPoints, available,
    assumption: assumption ? { id: assumption.id, question: assumption.question, option: assumption.options.find(option => option.id === assumption.current)?.label ?? assumption.current } : null,
  };
}
