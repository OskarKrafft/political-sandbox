/**
 * Two parts of a coalition partner's mood (vision 4.2): the grudges between the
 * partners and the offers from outside the government. Both are levels, summed
 * over remembered acts that fade with `memoryHalfLife`, in the logit units the
 * partner's satisfaction is computed in. Only acts after the latest coalition
 * agreement count: a new agreement settles the old accounts
 * (`MemoryEntry.settled`), as the coalition's course and poll count from the
 * formation too.
 */
import type { World } from '@/lib/types/world';
import { memoryWeight } from './model';
import { model } from './settings';
import { refusesCooperation } from './legislation';

/**
 * What the partner remembers of the counterpart's acts (concessions, snubs, discipline) and, between two parties the
 * player does not lead (`own` false), what the counterpart remembers of the partner: the grudges run both ways there.
 */
export function coalitionMemory(world: World, partner: string, counterpart: string, own: boolean): number {
  const halfLife = model(world).memoryHalfLife;
  const round = world.meta.round;
  let memory = 0;
  const actor = world.actors[partner];
  for (const entry of actor?.memory ?? []) {
    if (entry.from !== counterpart || entry.settled) continue;
    memory += 0.25 * entry.size * memoryWeight(round - entry.round, halfLife) * (actor.reactions?.[entry.kind] ?? 0);
  }
  if (!own) {
    const senior = world.actors[counterpart];
    for (const entry of senior?.memory ?? []) {
      if (entry.from !== partner || entry.settled) continue;
      memory += 0.25 * entry.size * memoryWeight(round - entry.round, halfLife) * (senior.reactions?.[entry.kind] ?? 0);
    }
  }
  return memory;
}

/**
 * An outside option: parties outside the government that court the partner make staying less necessary (opposition as
 * a full role). Offers wear out: a party courted every month learns that talk is all the opposition has (saturating).
 * An offer from a party the partner refuses to work with (its firewall) opens no way out.
 */
export function courtingPull(world: World, partner: string, counterpart: string): number {
  const halfLife = model(world).memoryHalfLife;
  let courted = 0;
  for (const entry of world.actors[partner]?.memory ?? []) {
    if (entry.kind !== 'cooperation' || entry.settled || entry.from === counterpart || (world.meta.governingParties as string[]).includes(entry.from)) continue;
    if (refusesCooperation(world, partner, entry.from)) continue;
    courted += 0.25 * entry.size * memoryWeight(world.meta.round - entry.round, halfLife);
  }
  return -model(world).parties.courtingWeight * Math.tanh(courted);
}
