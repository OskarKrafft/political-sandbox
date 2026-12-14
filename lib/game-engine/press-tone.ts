/**
 * How the papers cover the player this month, as the world computed it
 * (gap G16, December 14, 2026): the intensity-weighted tone of every story of
 * the month whose subject is the player's side (the government when the
 * player governs, otherwise the player's party). The narrator's headlines are
 * held to it, so a paper the world has turn critical does not cheer in print.
 *
 * Read-only projection of `world.narratives`; nothing here writes the world.
 */

import type { World } from '../types/world';
import { actorsOfKind } from './world/model';
export { toneWord, toneWords, type ToneWord } from '@/lib/text/tone';

/**
 * The month's tone per paper (by its display name: "BILD", "taz", "FAZ" …)
 * towards the player's side, from the stories of the current round. A paper
 * with no such story this month is left out (nothing to hold it to).
 */
export function pressTones(world: World): Record<string, number> {
  const player = world.meta.player;
  const governing = (world.meta.governingParties as string[]).includes(player);
  const subjects = new Set<string>([player, ...(governing ? ['government'] : [])]);
  const stories = (world.narratives ?? []).filter(story => story.round === world.meta.round && subjects.has(story.subject) && story.intensity > 0);
  const tones: Record<string, number> = {};
  for (const outlet of actorsOfKind(world, 'media_outlet')) {
    let weight = 0;
    let sum = 0;
    for (const story of stories) {
      const tone = story.tones[outlet.id];
      if (tone === undefined) continue;
      weight += story.intensity;
      sum += story.intensity * tone;
    }
    if (weight > 0) tones[outlet.displayName] = Math.round((sum / weight) * 100) / 100;
  }
  return tones;
}

/** The tones of the three papers the narrator writes headlines for, as the narrate request takes them. */
export function headlineTones(world: World): { BILD?: number; taz?: number; FAZ?: number } {
  const tones = pressTones(world);
  const picked: { BILD?: number; taz?: number; FAZ?: number } = {};
  for (const outlet of ['BILD', 'taz', 'FAZ'] as const) if (tones[outlet] !== undefined) picked[outlet] = tones[outlet];
  return picked;
}
