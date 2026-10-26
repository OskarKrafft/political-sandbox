/**
 * A new party enters the world (vision L5: "a sustained conflict between a
 * wing and the leadership can end in a split, a new party or a leadership
 * coup, purely out of actor motives and history").
 *
 * No split is authored. A person decides to found a party (the `found`
 * action of the persons mechanic) when their wing is in revolt, they are
 * ambitious and popular enough to lead, and loyalty no longer holds them.
 * The party takes the wing's programme, inherits the source party's
 * dispositions and its voters' attachments, and enters the Bundestag with
 * the followers' seats. In the polls it starts at zero: the voters' own
 * judgement (the opinion mechanic) moves them towards it, starting from the
 * share of the source party's voters who would follow at once. From then on
 * it is a party like any other — it acts, votes, campaigns, can be joined by
 * further defectors, and stands at the next election.
 */

import type { Actor, Person, World } from '@/lib/types/world';
import type { Party } from '@/lib/types/enums';
import { issueIds, partyIds, actorsOfKind } from './model';
import { model } from './settings';
import { monthLabel } from './fiscal';

export interface PartyFounding {
  /** The new party's id (an abbreviation, unique in the world). */
  id: string;
  displayName: string;
  /** The party it splits from and the wing it takes with it. */
  from: string;
  wing: string | null;
  founder: string;
  founderName: string;
  /** Seats that go with the founder (the followers when the wing is in revolt). */
  seats: number;
  /** Share (0–1) of the source party's voters who would follow at once. */
  share: number;
}

/** "Bündnis Philipp Türmer", "BPT": named after the founder, as parties founded around a person are. */
function nameFor(world: World, person: Person): { id: string; displayName: string } {
  const initials = person.name.split(/[\s-]+/).filter(Boolean).map(part => part[0]!.toUpperCase()).join('');
  let id = `B${initials}`;
  for (let n = 2; world.actors[id]; n++) id = `B${initials}${n}`;
  return { id, displayName: `Bündnis ${person.name}` };
}

/** What a founding would be today: the name, the seats that follow, the share of voters who would. */
export function foundingFor(world: World, person: Person): PartyFounding {
  const p = model(world).persons;
  const wing = person.wing ? world.actors[person.wing] : undefined;
  const mood = wing ? world.variables[`wing.${wing.id}`] ?? p.splitMood : p.splitMood;
  const revolt = wing ? Math.max(0, (p.splitMood - mood) / p.splitMood) : 0;
  const share = Math.min(0.5, Math.max(0.03, p.splitVoters * (wing?.weight ?? 0.2) * (1 + revolt) * person.popularity / 50));
  const seats = Math.min(world.variables[`seats.${person.party}`] ?? 0, wing && mood < p.splitMood ? Math.max(1, person.followers ?? 0) : person.seat ? 1 : 0);
  return { ...nameFor(world, person), from: person.party, wing: wing?.id ?? null, founder: person.id, founderName: person.name, seats, share };
}

/**
 * Adds the founded party to a world (the engine's working copy, called by
 * the persons mechanic through its context). Its variables follow the
 * families every party has; its poll starts at zero and its calibration
 * intercept makes the voters' first judgement split the source party's
 * voters as the founding's share says (the logit's independence of
 * irrelevant alternatives: an alternative like the source, shifted by
 * ln(share / (1 − share)), takes that share of it in every segment before
 * its own programme and record pull voters further).
 */
export function addParty(world: World, founding: PartyFounding): void {
  const source = world.actors[founding.from];
  if (!source || world.actors[founding.id]) return;
  const wing = founding.wing ? world.actors[founding.wing] : undefined;
  const programme = wing ?? source;
  const actor: Actor = {
    id: founding.id, kind: 'party', displayName: founding.displayName, weight: source.weight,
    identity: `Gegründet ${monthLabel(world, world.meta.round)} von ${founding.founderName}${wing ? ` mit dem Flügel „${wing.displayName}“` : ''} der ${source.displayName}. Ihr Programm ist das des Flügels; ihre Grundhaltungen hat sie von der Mutterpartei mitgenommen.`,
    preferences: { ideal: { ...programme.preferences.ideal }, salience: { ...programme.preferences.salience } },
    // The dispositions of the people who leave; no firewall of its own yet, and nobody has one against it.
    traits: Object.fromEntries(Object.entries(source.traits).filter(([trait]) => !trait.startsWith('cooperation_') && !trait.startsWith('coalition_'))),
    reactions: source.reactions ? { ...source.reactions } : undefined,
    redLines: [], memory: [],
  };
  world.actors[founding.id] = actor;
  // The source party's voters keep their attachment to whoever carries their cause.
  for (const segment of actorsOfKind(world, 'voter_segment')) {
    if (segment.affinity && segment.affinity[founding.from as Party] !== undefined) segment.affinity = { ...segment.affinity, [founding.id]: segment.affinity[founding.from as Party] };
  }

  const id = founding.id;
  const share = Math.min(0.95, Math.max(0.01, founding.share));
  const set = (variable: string, value: number) => { world.variables[variable] = value; };
  set(`seats.${id}`, founding.seats);
  set(`poll.${id}`, 0);
  set(`reference.poll.${id}`, Math.max(0.1, share * (world.variables[`poll.${founding.from}`] ?? 0)));
  set(`calibration.intercept.${id}`, (world.variables[`calibration.intercept.${founding.from}`] ?? 0) + Math.log(share / (1 - share)));
  set(`mobilisation.${id}`, world.variables[`mobilisation.${founding.from}`] ?? 0);
  // The voters it takes with it are those the survey fit found for the source party.
  for (const segment of actorsOfKind(world, 'voter_segment')) {
    const offset = world.variables[`calibration.segment.${segment.id}.${founding.from}`];
    if (offset !== undefined) set(`calibration.segment.${segment.id}.${id}`, offset);
  }
  if (world.variables[`court.partisan.${founding.from}`] !== undefined) set(`court.partisan.${id}`, 0);
  // A new party starts without a record of its own (its founders' old party keeps its).
  if (world.variables[`norms.${founding.from}`] !== undefined) set(`norms.${id}`, 0);
  const strength = Math.min(model(world).profileMaxStrength, model(world).profileShift.medium);
  for (const issue of issueIds(world)) {
    const ideal = actor.preferences.ideal[issue] ?? 0.5;
    // The same people, less of an apparatus: competence a little closer to the middle.
    const competence = 0.5 + 0.8 * ((world.variables[`competence.${founding.from}.${issue}`] ?? 0.5) - 0.5);
    set(`competence.${id}.${issue}`, competence);
    set(`reference.competence.${id}.${issue}`, competence);
    // A founding is a message: the programme, said loudly.
    set(`profile.${id}.${issue}`, ideal);
    set(`profileStrength.${id}.${issue}`, strength);
    set(`stance.${id}.${issue}`, ideal);
    set(`reference.stance.${id}.${issue}`, ideal);
  }
}

/** Parties founded during play, from the log (the founding's own entry). */
export const foundedParties = (world: World): string[] =>
  partyIds(world).filter(party => world.log.some(entry => entry.id === `found:${party}`));
