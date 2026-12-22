/**
 * The newsrooms' distance to a party that every other party keeps out (G55,
 * December 22, 2026).
 *
 * Edited media take the range of legitimate debate from the parties
 * themselves: what all of them reject lies outside it, in the "sphere of
 * deviance" (Hallin 1986), and is not covered as one opinion among others.
 * A paper that shares such a party's line on migration still does not cheer
 * its election win: at the AfD's record in Saxony-Anhalt (September 2026)
 * BILD wrote of an "Implosion der politischen bürgerlichen Mitte", the taz
 * "Sie wächst und wächst". How far the distance goes is contested and the
 * player's setting (`media_firewall`): the highest tone an outlet with a
 * newsroom (`traits.gatekeeping`) gives a party all others exclude.
 *
 * The distance follows the parties' own: it is as complete as their refusal
 * to work with the party (`cooperationWith`, read through the firewall
 * assumption), so a firewall that crumbles in parliament crumbles in the
 * newsrooms too. One party's refusal (the Union's of the Linke) is a quarrel
 * among the legitimate; it counts from half of the other seats on.
 */
import type { Actor, Narrative, World } from '@/lib/types/world';
import { assumptionValue } from './fiscal';
import { cooperationWith } from './legislation';
import { outletTone, partyIds } from './model';
import { withUsersTone } from './platforms';

/** How completely the other parties in the Bundestag keep a party out, 0–1: their seat-weighted refusal to work with it, counted from half of the seats on. */
export function exclusion(world: World, party: string): number {
  if (world.actors[party]?.kind !== 'party') return 0;
  let seats = 0;
  let refused = 0;
  for (const other of partyIds(world)) {
    const held = other === party ? 0 : world.variables[`seats.${other}`] ?? 0;
    if (held <= 0) continue;
    seats += held;
    refused += held * (1 - Math.min(1, cooperationWith(world, other, party)));
  }
  return seats > 0 ? Math.max(0, Math.min(1, (refused / seats - 0.5) / 0.5)) : 0;
}

/**
 * The highest tone an outlet gives a story about this subject: 1, unless its
 * newsroom keeps out a party the others exclude; then the assumption's value
 * (1 like any party, −0.2 critical distance, −0.6 no stage without a warning),
 * as far as the party is excluded and the outlet keeps the boundary. Older
 * saves have neither the assumption nor the trait: no ceiling.
 */
export function toneCeiling(world: World, outlet: Actor, subject: string): number {
  const gate = Math.max(0, Math.min(1, outlet.traits.gatekeeping ?? 0));
  if (!gate) return 1;
  const excluded = exclusion(world, subject);
  if (!excluded) return 1;
  // Between no ceiling (1) and the assumption's, as far as the party is excluded and the outlet keeps the boundary; exact at full distance.
  const reach = excluded * gate;
  return reach * assumptionValue(world, 'media_firewall') + (1 - reach);
}

/**
 * An outlet's tone towards a story's subject: what it makes of the story
 * (`outletTone`; a platform without a newsroom, what its users make of it,
 * `withUsersTone`), held below its ceiling for a party all others keep out.
 */
export function coverageTone(world: World, outlet: Actor, narrative: Pick<Narrative, 'issue' | 'stance' | 'frame' | 'from' | 'subject' | 'toneRule'>): number {
  return Math.min(withUsersTone(world, outlet, narrative, outletTone(outlet, narrative)), toneCeiling(world, outlet, narrative.subject));
}
