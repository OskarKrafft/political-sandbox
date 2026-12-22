/**
 * Two parts of a coalition partner's mood (vision 4.2): the grudges between the
 * partners and the offers from outside the government. Both are levels, summed
 * over remembered acts that fade with `memoryHalfLife`, in the logit units the
 * partner's satisfaction is computed in. Only acts after the latest coalition
 * agreement count: a new agreement settles the old accounts
 * (`MemoryEntry.settled`), as the coalition's course and poll count from the
 * formation too.
 */
import type { Actor, World } from '@/lib/types/world';
import { memoryWeight, partyIds } from './model';
import { model } from './settings';
import { refusesCooperation } from './legislation';
import { electionToday } from './elections';
import { partyPronoun, subjectName, verbFor } from './party-names';

/** Two parties govern together only if neither refuses to (traits `coalition_<party>`, else the firewall `cooperation_<party>`; 0 = never). */
export function compatibleBy(actors: Record<string, Pick<Actor, 'traits'>>): (a: string, b: string) => boolean {
  const willing = (party: string, other: string) => (actors[party]?.traits[`coalition_${other}`] ?? actors[party]?.traits[`cooperation_${other}`] ?? 1) > 0;
  return (a, b) => willing(a, b) && willing(b, a);
}

/**
 * Where an offer from outside leads a coalition partner (vision 4.2: building alliances, preparing to govern): a
 * majority with the courting party, without the partner's senior. `now` in this Bundestag (a new chancellor by a
 * constructive vote of no confidence, Art. 67 GG), `polls` only after an election by today's polls, `null` nowhere.
 */
export interface Alternative {
  when: 'now' | 'polls' | null;
  /** The smallest such majority (by seats now, or by today's polls), or the largest camp the parties could form when none reaches one. */
  parties: string[];
  seats: number;
  /** Seats needed for a majority (now, or after the election by today's polls). */
  majority: number;
}

/** The parties the partner and the courting party could govern with (each compatible with every other), seats by `seatsOf`. */
function bestCamp(world: World, members: string[], seatsOf: (party: string) => number, majority: number): { parties: string[]; seats: number; reaches: boolean } {
  const compatible = compatibleBy(world.actors);
  const others = partyIds(world).filter(party => !members.includes(party) && seatsOf(party) > 0);
  let smallest: { parties: string[]; seats: number } | null = null;
  let largest = { parties: members, seats: members.every((a, i) => members.slice(i + 1).every(b => compatible(a, b))) ? members.reduce((sum, party) => sum + seatsOf(party), 0) : 0 };
  for (let mask = 0; mask < 1 << others.length; mask++) {
    const parties = [...members, ...others.filter((_, index) => mask & (1 << index))];
    if (!parties.every((a, i) => parties.slice(i + 1).every(b => compatible(a, b)))) continue;
    const seats = parties.reduce((sum, party) => sum + seatsOf(party), 0);
    if (seats >= majority && (!smallest || seats < smallest.seats)) smallest = { parties, seats };
    if (seats > largest.seats) largest = { parties, seats };
  }
  return smallest ? { ...smallest, reaches: true } : { ...largest, reaches: false };
}

/** The alternative the courting party opens the partner (see `Alternative`). */
export function alternativeFor(world: World, partner: string, courting: string, senior: string): Alternative {
  const members = [partner, courting];
  const seated = (party: string) => (party === senior ? 0 : world.variables[`seats.${party}`] ?? 0);
  const total = partyIds(world).reduce((sum, party) => sum + (world.variables[`seats.${party}`] ?? 0), 0);
  const now = bestCamp(world, members, seated, Math.floor(total / 2) + 1);
  if (now.reaches) return { when: 'now', parties: now.parties, seats: now.seats, majority: Math.floor(total / 2) + 1 };
  const election = electionToday(world);
  const majority = Math.floor(election.totalSeats / 2) + 1;
  const polled = bestCamp(world, members, party => (party === senior ? 0 : election.seats[party] ?? 0), majority);
  if (polled.reaches) return { when: 'polls', parties: polled.parties, seats: polled.seats, majority };
  return { when: null, parties: now.parties, seats: now.seats, majority: Math.floor(total / 2) + 1 };
}

/** How much an offer counts, by the alternative behind it: in full now, in part after an election, little where none exists. */
export function offerCredibility(world: World, alternative: Pick<Alternative, 'when'>): number {
  const p = model(world).parties;
  return alternative.when === 'now' ? 1 : alternative.when === 'polls' ? p.courtingPolls : p.courtingFloor;
}

/**
 * Where a partner leaves the coalition (G13, December 22, 2026): below its exit threshold (trait `exitThreshold`), lower
 * where the early election its exit would cause costs it seats by today's polls (`parties.electionFear`, at most down to
 * `parties.exitFloor` of the threshold). A partner polling below its result clings to office; one polling above it
 * keeps its usual line (an election brings seats, not office). The coalition mechanic and every text that names the
 * line read it here.
 */
export interface ExitLine {
  /** The partner's own threshold, before its fear of an election. */
  base: number;
  /** Below this coalition stability the partner leaves. */
  value: number;
  /** Its seats now and after an election today, by the polls (`electionToday`). */
  seats: number;
  seatsToday: number;
  /** The relative change of its seat share by today's polls (−0.2: a fifth fewer). */
  change: number;
}

export function exitLine(world: World, partner: string): ExitLine {
  const base = world.actors[partner]?.traits.exitThreshold ?? 20;
  const seats = world.variables[`seats.${partner}`] ?? 0;
  const total = partyIds(world).reduce((sum, party) => sum + (world.variables[`seats.${party}`] ?? 0), 0);
  const today = electionToday(world);
  const seatsToday = today.seats[partner] ?? 0;
  const change = seats > 0 && total > 0 && today.totalSeats > 0 ? (seatsToday / today.totalSeats) / (seats / total) - 1 : 0;
  const p = model(world).parties;
  const factor = Math.max(p.exitFloor, 1 + p.electionFear * Math.min(0, change));
  return { base, value: base * factor, seats, seatsToday, change };
}

/** The seats an early election would cost the partner by today's polls, if its fear lowers its line (else 0). */
export const seatsAtStake = (line: ExitLine): number => (line.value < line.base ? Math.max(0, line.seats - line.seatsToday) : 0);

/**
 * Why the partner's line sits below its own threshold, in a sentence for the player ("Die SPD hält mehr aus als sonst
 * (sonst ginge sie unter 20): Eine Neuwahl kostete sie nach heutigen Umfragen 17 ihrer 120 Sitze."); empty while its
 * fear moves the line by less than two points (a small party passing the threshold in the polls costs everyone a few
 * seats; that changes no decision and needs no sentence).
 */
export function exitFearWords(world: World, partner: string, line: ExitLine = exitLine(world, partner)): string {
  if (line.base - line.value < 2) return '';
  const name = world.actors[partner]?.displayName ?? partner;
  const pronoun = partyPronoun(name);
  const stake = seatsAtStake(line);
  const cost = stake > 0 ? `Eine Neuwahl kostete ${pronoun} nach heutigen Umfragen ${stake} ${pronoun === 'es' ? 'seiner' : 'ihrer'} ${line.seats} Sitze.`
    : `Eine Neuwahl schwächte ${pronoun} nach heutigen Umfragen.`;
  return `${subjectName(name)} ${verbFor(name, 'hält', 'halten')} mehr aus als sonst (sonst ${verbFor(name, 'ginge', 'gingen')} ${pronoun} unter ${Math.round(line.base)}): ${cost}`;
}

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
 * An offer from a party the partner refuses to work with (its firewall) opens no way out, and an offer counts by the
 * alternative behind it (`offerCredibility`, December 22, 2026): talk without a majority unsettles a partner little.
 */
export function courtingPull(world: World, partner: string, counterpart: string): number {
  const halfLife = model(world).memoryHalfLife;
  let courted = 0;
  let credible = 0;
  const credibility = new Map<string, number>();
  for (const entry of world.actors[partner]?.memory ?? []) {
    if (entry.kind !== 'cooperation' || entry.settled || entry.from === counterpart || (world.meta.governingParties as string[]).includes(entry.from)) continue;
    if (refusesCooperation(world, partner, entry.from)) continue;
    const weight = 0.25 * entry.size * memoryWeight(world.meta.round - entry.round, halfLife);
    if (!credibility.has(entry.from)) credibility.set(entry.from, offerCredibility(world, alternativeFor(world, partner, entry.from, counterpart)));
    courted += weight;
    credible += weight * credibility.get(entry.from)!;
  }
  // Offers wear out as before (saturating); the alternatives behind them, weighted by the offers, scale the pull.
  return courted > 0 ? -model(world).parties.courtingWeight * Math.tanh(courted) * (credible / courted) : 0;
}

/** "SPD, Grüne und Linke": the parties of an alternative, as people say them in a list. */
export function alternativeNames(world: World, alternative: Pick<Alternative, 'parties'>): string {
  const short = (party: string) => { const name = world.actors[party]?.displayName ?? party; return name === 'CDU/CSU' ? 'Union' : name.replace(/^Die /, ''); };
  return alternative.parties.map(short).join(', ').replace(/, ([^,]+)$/, ' und $1');
}

/** The alternative behind an offer, in a sentence for the player: who would have a majority, or how far they fall short. */
export function alternativeWords(world: World, alternative: Alternative): string {
  const names = alternativeNames(world, alternative);
  if (alternative.when === 'now') return `${names} hätten schon in diesem Bundestag eine Mehrheit (${alternative.seats} Sitze, nötig ${alternative.majority}).`;
  if (alternative.when === 'polls') return `${names} hätten nach heutigen Umfragen eine Mehrheit (${alternative.seats} Sitze, nötig ${alternative.majority}), im Bundestag noch nicht: Der Weg führt über eine Neuwahl.`;
  return `Eine andere Mehrheit gibt es nicht: ${names} kämen auf ${alternative.seats} von ${alternative.majority} nötigen Sitzen, auch nach heutigen Umfragen reicht es nicht.`;
}
