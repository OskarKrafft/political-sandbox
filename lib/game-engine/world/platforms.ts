/**
 * Platforms without a newsroom speak with their users' voice (G55, December
 * 22, 2026).
 *
 * Social media had a lens of their own: the ideal 0.5 on every issue and no
 * line, so they cheered any step towards the middle, even a pension cut most
 * of their users reject, and a moderate wealth tax as loudly as a broadly
 * popular law. What a platform carries is what its users post: here the voter
 * segments, weighted by their size and the platform's share of their media
 * diet (`mediaDiet`), each reading the story by its own ideal and judging a
 * change by its direction (`segmentReading`, `USER_LINE` in `model.ts`).
 * The story's tone for the platform (`Narrative.tones`) is that common mood;
 * how far each segment sees mostly its own side's reaction instead is the
 * player's assumption `social_echo` (`echoOf`, read in `segmentExposure`).
 */
import type { Actor, Narrative, World } from '@/lib/types/world';
import { clamp } from './math';
import { actorsOfKind, segmentReading } from './model';

/** The platform's users: every voter segment with the platform in its diet, weighted by its size and that share. */
export function audienceOf(world: World, outlet: Actor): { segment: Actor; weight: number }[] {
  return actorsOfKind(world, 'voter_segment')
    .map(segment => ({ segment, weight: segment.weight * (segment.mediaDiet?.[outlet.id] ?? 0) }))
    .filter(entry => entry.weight > 0);
}

/** How far an outlet speaks with its users' voice instead of its own lens, 0–1 (trait `userVoice`; 0 for a newsroom and in older saves). */
export const userVoiceOf = (outlet: Actor): number => clamp(outlet.traits.userVoice ?? 0, 0, 1);

/** The users' common reading of a story, weighted by audience; null without users. */
function usersMean(world: World, outlet: Actor, read: (segment: Actor) => number): number | null {
  let sum = 0;
  let weights = 0;
  for (const { segment, weight } of audienceOf(world, outlet)) {
    sum += weight * read(segment);
    weights += weight;
  }
  return weights > 0 ? sum / weights : null;
}

/** An outlet's tone blended with its users' common reading as far as it speaks with their voice (`base` is its own). */
export function withUsersTone(world: World, outlet: Actor, narrative: Pick<Narrative, 'issue' | 'stance' | 'frame' | 'from' | 'toneRule'>, base: number): number {
  const voice = userVoiceOf(outlet);
  if (!voice) return base;
  const users = usersMean(world, outlet, segment => segmentReading(outlet, segment, narrative));
  return users === null ? base : (1 - voice) * base + voice * users;
}
