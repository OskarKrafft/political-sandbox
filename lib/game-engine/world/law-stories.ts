/**
 * The press on a bill's fate (December 22, 2026; G55, G58). A law that
 * passes is its author's success, and each outlet judges it by its line: the
 * frame `achievement` reads where the law ends and which way it moves
 * (`outletAgreement`), a platform by its users (`world/platforms.ts`), a
 * newsroom within its distance to a party all others exclude
 * (`coverageTone`). A governing party's bill that fails is its author's
 * defeat: critical in every outlet, less so where the outlet wanted the bill
 * (`Narrative.toneRule`). An opposition motion that fails is routine and no
 * story; its firewall and wedge votes are (`parties.ts`), and a court's
 * ruling has its own (`decideDueStage`).
 *
 * Before December 22 the papers reported a bill's announcement and the
 * groups' campaigns on it, never its passage or its failure: in the first
 * year a government that passed its laws and one whose bills failed polled
 * alike (reward test, month 12: 21.5 against 21.1 %), because only the
 * announcement made news and the record of a law takes months to show.
 */
import type { Narrative, ProcedureStage, Proposal, World } from '@/lib/types/world';
import { clamp } from './math';
import { coverageTone } from './media-norm';
import { actorsOfKind } from './model';
import { model } from './settings';

/** A bill's course on the issue it moves most: where it starts and where it would end, or nulls when it moves none. */
function courseOf(world: World, impact: { course: Record<string, number> }): { issue: string | null; from: number | null; stance: number | null } {
  const issue = Object.entries(impact.course).filter(([, step]) => Math.abs(step) > 1e-9).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
  if (!issue || !world.issues[issue]) return { issue: null, from: null, stance: null };
  const from = world.variables[`policy.${issue}`] ?? 0.5;
  return { issue, from, stance: clamp(from + impact.course[issue]) };
}

/** Whose story it is: a party's bill is the party's (a party statute is the party conference's business, not the press's). */
const storyAuthor = (world: World, proposal: Proposal): string | null =>
  world.actors[proposal.author]?.kind === 'party' && proposal.procedure !== 'party_statute' ? proposal.author : null;

/** News value falls when the same kind of story about the subject on the issue is still running (as for messages). */
function newsValue(world: World, subject: string, issue: string | null, frame: Narrative['frame'], intensity: number): number {
  const running = world.narratives
    .filter(story => story.subject === subject && story.issue === issue && story.frame === frame)
    .reduce((sum, story) => sum + story.intensity, 0);
  return intensity / (1 + model(world).saturation * running);
}

const withTones = (world: World, base: Omit<Narrative, 'tones'>): Narrative =>
  ({ ...base, tones: Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, coverageTone(world, outlet, base)])) });

/**
 * The press on a law that passed: its author's success, judged by each
 * outlet's line (frame `achievement`). Its tone is the outlet's agreement
 * alone, without the bonus an announced success gets: a law an outlet
 * rejects reads badly there.
 */
export function lawStory(world: World, proposal: Proposal, impact: { course: Record<string, number> }, round: number, logId: string): Narrative | null {
  const subject = storyAuthor(world, proposal);
  if (!subject) return null;
  const { issue, from, stance } = courseOf(world, impact);
  const p = model(world).legislation;
  return withTones(world, {
    id: `law:${proposal.id}:${round}`, round, title: `Beschlossen: ${proposal.title}`, issue, subject, frame: 'achievement', stance,
    ...(issue && from !== null ? { from } : {}),
    toneRule: { base: 0, perAgreement: p.lawToneAgreement },
    channel: 'press', intensity: newsValue(world, subject, issue, 'achievement', p.lawStory), sourceLogId: logId,
  });
}

/**
 * The press on a governing party's bill that failed at a stage: its author's
 * defeat, critical everywhere and less so where the outlet wanted the bill.
 * The id ends with the stage's kind, which the headline names („im
 * Bundesrat“).
 */
export function defeatStory(world: World, proposal: Proposal, stage: ProcedureStage, impact: { course: Record<string, number> }, round: number, logId: string): Narrative | null {
  const subject = storyAuthor(world, proposal);
  if (!subject || !(world.meta.governingParties as string[]).includes(subject)) return null;
  const { issue, from, stance } = courseOf(world, impact);
  const p = model(world).legislation;
  return withTones(world, {
    id: `defeat:${proposal.id}:${round}:${stage.kind}`, round, title: `Gescheitert (${stage.label}): ${proposal.title}`, issue, subject, frame: 'conflict', stance,
    ...(issue && from !== null ? { from } : {}),
    toneRule: { base: p.defeatTone, perAgreement: p.defeatToneAgreement },
    channel: 'press', intensity: newsValue(world, subject, issue, 'conflict', p.defeatStory), sourceLogId: logId,
  });
}
