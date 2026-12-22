/**
 * Forming a government after an election (several legislative terms, vision
 * Section 8; opposition as a full role, Section 4.2; data model 9.3: "Roles
 * derive from institutions and offices").
 *
 * The strongest party that can lead a majority explores the coalitions the
 * seats allow — two or three parties (four only where no two or three make a
 * majority), none superfluous, none that a member refuses (the parties'
 * firewalls, traits `cooperation_<party>`) — and ranks
 * them by what it gains: a course near its own ideals (the seat-weighted mix
 * of the members' ideals) and a share of the offices (Gamson's law). A
 * partner joins if governing in that coalition beats what it could expect
 * from the government that would form without it. If the player's party is
 * in the coalition the formateur proposes, it is invited; if it is the
 * strongest party, the player chooses the partner. Declining means
 * opposition, and the others form what they can without the SPD.
 *
 * Pure and deterministic. A stepping stone (gap register, G12): exploratory
 * talks are not played out, nobody bargains over the formateur's role, a
 * minority government arises only when no majority is possible, and
 * coalitions of AI parties take their ministries by d'Hondt and their
 * priorities by weight, without talks of their own.
 */

import type { Ministry, Party, PolicyCluster } from '../types/enums';
import type { Actor, GovernmentSetup, PersonId, World } from '../types/world';
import type { NegotiationScenario } from './negotiation/model';
import { CLUSTERS } from './negotiation/model';
import { memberVoteFor, NEGOTIATION_2025, OFFICES } from '../game-data/scenario-2025/negotiation';
import { issueIds, partyIds, wingsOf } from './world/model';
import { applyFormation, type FormationEntry } from './world/formation';
import { governsWith } from './world/laender';

/** Weight of a full share of the offices against policy in a party's utility (policy losses are squared distances, about 0.01–0.1). */
export const OFFICE_VALUE = 0.08;
const DEFAULT_OFFICE_SEEKING = 0.45;
/**
 * Four parties are explored only where no two or three make a majority
 * (December 22, 2026). The Federal Republic has had one such coalition
 * (Adenauer's second cabinet, 1953: Union, FDP, DP and GB/BHE) and no minority
 * government straight after an election; with seven parties in the Bundestag
 * four can be the only majority the firewalls leave (self-play, 2029: Union,
 * SPD and Greens a few seats short, the FDP and the BSW in). Five or more are
 * not explored.
 */
const MAX_PARTNERS = 4;

export interface CoalitionMember {
  party: Party;
  /** What governing in this coalition is worth to the party (policy and offices). */
  utility: number;
  /** What it would expect from the government that would form without it; null if none would. */
  outside: number | null;
  joins: boolean;
}

export interface CoalitionOption {
  parties: Party[];
  /** The party with the most seats: it leads and holds the Chancellery. */
  leader: Party;
  seats: number;
  members: CoalitionMember[];
  /** The formateur's utility of this coalition (its ranking). */
  score: number;
  /** No majority: the formateur governs alone (only when no majority is possible). */
  minority?: boolean;
}

export interface FormationPlan {
  round: number;
  totalSeats: number;
  majority: number;
  formateur: Party;
  /** Coalitions with a majority and no firewall, the formateur's own first (by its preference), then the rest. */
  options: CoalitionOption[];
  /** Majorities by seats that a firewall rules out. */
  ruledOut: { parties: Party[]; seats: number }[];
  /** What the formateur proposes. */
  chosen: CoalitionOption;
  /** What forms if the player's party stays out. */
  without: CoalitionOption;
  /** The player's party: invited by the formateur, or itself the formateur choosing its partners. */
  player: { invited: boolean; leads: boolean; choices: CoalitionOption[] };
}

const seatsOf = (world: World, party: Party) => world.variables[`seats.${party}`] ?? 0;
const willing = (world: World, party: Party, other: Party) => governsWith(world, party, other);
const compatible = (world: World, parties: Party[]) => parties.every((a, index) => parties.slice(index + 1).every(b => willing(world, a, b) && willing(world, b, a)));

/** Issues a federal coalition decides (not those set at EU level). */
const nationalIssues = (world: World) => issueIds(world).filter(issue => world.issues[issue]?.level !== 'eu');

/** The course a coalition would steer: its members' ideals, weighted by seats. */
export function expectedCourse(world: World, parties: Party[]): Record<string, number> {
  const total = parties.reduce((sum, party) => sum + seatsOf(world, party), 0) || 1;
  return Object.fromEntries(nationalIssues(world).map(issue => [issue, parties.reduce((sum, party) => sum + seatsOf(world, party) / total * (world.actors[party]?.preferences.ideal[issue] ?? 0.5), 0)]));
}

/** How well a course suits an actor: minus the salience-weighted squared distance to its ideals. */
export function policyUtility(world: World, actor: Pick<Actor, 'preferences'>, course: Record<string, number>): number {
  const issues = Object.keys(course);
  const total = issues.reduce((sum, issue) => sum + (actor.preferences.salience[issue] ?? 0), 0) || 1;
  return -issues.reduce((sum, issue) => sum + (actor.preferences.salience[issue] ?? 0) / total * ((actor.preferences.ideal[issue] ?? 0.5) - course[issue]) ** 2, 0);
}

const officeSeeking = (party: Party) => NEGOTIATION_2025.officeSeeking[party] ?? DEFAULT_OFFICE_SEEKING;

/** What governing in a coalition is worth to a party: its course and its share of the offices. */
export function coalitionUtility(world: World, party: Party, parties: Party[]): number {
  const total = parties.reduce((sum, member) => sum + seatsOf(world, member), 0) || 1;
  return policyUtility(world, world.actors[party], expectedCourse(world, parties)) + OFFICE_VALUE * officeSeeking(party) * seatsOf(world, party) / total;
}

/**
 * Majorities of two or three parties with no member superfluous; split into those the parties would form and those a
 * firewall rules out. Where none of two or three would form, majorities of four that would (none ruled out by a firewall
 * is listed: the arithmetic a viewer tries stays with two and three).
 */
function majorities(world: World, parties: Party[], majority: number): { possible: Party[][]; ruledOut: Party[][] } {
  const seated = parties.filter(party => seatsOf(world, party) > 0).sort((a, b) => seatsOf(world, b) - seatsOf(world, a) || a.localeCompare(b));
  const possible: Party[][] = [];
  const ruledOut: Party[][] = [];
  const consider = (combo: Party[]) => {
    const total = combo.reduce((sum, party) => sum + seatsOf(world, party), 0);
    if (total < majority || combo.some(party => total - seatsOf(world, party) >= majority)) return;
    (compatible(world, combo) ? possible : ruledOut).push(combo);
  };
  for (let i = 0; i < seated.length; i++) {
    for (let j = i + 1; j < seated.length; j++) {
      consider([seated[i], seated[j]]);
      if (MAX_PARTNERS >= 3) for (let k = j + 1; k < seated.length; k++) consider([seated[i], seated[j], seated[k]]);
    }
  }
  if (MAX_PARTNERS >= 4 && !possible.length) {
    for (let i = 0; i < seated.length; i++) for (let j = i + 1; j < seated.length; j++) for (let k = j + 1; k < seated.length; k++) for (let l = k + 1; l < seated.length; l++) {
      const combo = [seated[i], seated[j], seated[k], seated[l]];
      const sum = combo.reduce((all, party) => all + seatsOf(world, party), 0);
      if (sum >= majority && !combo.some(party => sum - seatsOf(world, party) >= majority) && compatible(world, combo)) possible.push(combo);
    }
  }
  return { possible, ruledOut };
}

const leaderOf = (world: World, parties: Party[]) => [...parties].sort((a, b) => seatsOf(world, b) - seatsOf(world, a) || a.localeCompare(b))[0];
const total = (world: World, parties: Party[]) => parties.reduce((sum, party) => sum + seatsOf(world, party), 0);

/** The formateur's ranking of its coalitions, with each member's verdict. The player's party decides for itself (`exempt`). */
function ranked(world: World, formateur: Party, coalitions: Party[][], exempt: Party | null): CoalitionOption[] {
  const own = coalitions.filter(parties => parties.includes(formateur))
    .map(parties => ({ parties, score: coalitionUtility(world, formateur, parties) }))
    .sort((a, b) => b.score - a.score || total(world, b.parties) - total(world, a.parties) || a.parties.join().localeCompare(b.parties.join()));
  return own.map(({ parties, score }) => {
    const members = parties.map(party => {
      const utility = coalitionUtility(world, party, parties);
      // Its outside option: the formateur's best coalition without it.
      const alternative = own.find(entry => !entry.parties.includes(party));
      const outside = alternative ? policyUtility(world, world.actors[party], expectedCourse(world, alternative.parties)) : null;
      const joins = party === formateur || party === exempt || outside === null || utility >= outside - 1e-9;
      return { party, utility, outside, joins };
    });
    return { parties, leader: leaderOf(world, parties), seats: total(world, parties), members, score };
  });
}

/** Who forms what among `parties`: the strongest party that can lead a majority, and the coalition it proposes. */
function explore(world: World, parties: Party[], majority: number, exempt: Party | null): { formateur: Party; options: CoalitionOption[]; chosen: CoalitionOption } {
  const { possible } = majorities(world, parties, majority);
  const bySeats = [...parties].filter(party => seatsOf(world, party) > 0).sort((a, b) => seatsOf(world, b) - seatsOf(world, a) || a.localeCompare(b));
  const formateur = bySeats.find(party => possible.some(combo => combo.includes(party)));
  if (!formateur) {
    // No majority is possible: in the third ballot the candidate with the most votes becomes chancellor (Art. 63 Abs. 4 GG) —
    // the largest bloc of parties that work together, which then governs as a minority.
    const blocs: Party[][] = [];
    for (let i = 0; i < bySeats.length; i++) {
      blocs.push([bySeats[i]]);
      for (let j = i + 1; j < bySeats.length; j++) {
        if (compatible(world, [bySeats[i], bySeats[j]])) blocs.push([bySeats[i], bySeats[j]]);
        for (let k = j + 1; k < bySeats.length; k++) if (compatible(world, [bySeats[i], bySeats[j], bySeats[k]])) blocs.push([bySeats[i], bySeats[j], bySeats[k]]);
      }
    }
    const bloc = blocs.sort((a, b) => total(world, b) - total(world, a) || a.length - b.length || a.join().localeCompare(b.join()))[0] ?? [bySeats[0]];
    const leader = leaderOf(world, bloc);
    const option: CoalitionOption = {
      parties: bloc, leader, seats: total(world, bloc), score: coalitionUtility(world, leader, bloc), minority: true,
      members: bloc.map(party => ({ party, utility: coalitionUtility(world, party, bloc), outside: null, joins: true })),
    };
    return { formateur: leader, options: [], chosen: option };
  }
  const options = ranked(world, formateur, possible, exempt);
  const chosen = options.find(option => option.members.every(member => member.joins)) ?? options[0];
  return { formateur, options, chosen };
}

/** The formation after the election that was just held (or as it would go today). */
export function formationPlan(world: World): FormationPlan {
  const player = world.meta.player;
  const parties = partyIds(world);
  const totalSeats = parties.reduce((sum, party) => sum + seatsOf(world, party), 0);
  const majority = Math.floor(totalSeats / 2) + 1;
  const { ruledOut } = majorities(world, parties, majority);
  const main = explore(world, parties, majority, player);
  const others = explore(world, parties.filter(party => party !== player), majority, null);
  const leads = main.formateur === player;
  return {
    round: world.meta.round, totalSeats, majority, formateur: main.formateur,
    options: main.options,
    ruledOut: ruledOut.map(combo => ({ parties: combo, seats: total(world, combo) })),
    chosen: main.chosen,
    without: others.chosen,
    // Leading without any majority, the SPD can still form the minority government of its bloc.
    player: { invited: !leads && main.chosen.parties.includes(player), leads, choices: leads ? (main.options.length ? main.options : [main.chosen]) : main.chosen.parties.includes(player) ? [main.chosen] : [] },
  };
}

// ------------------------------------------------------------------
// A government of other parties: ministries and priorities without talks
// ------------------------------------------------------------------

/** How much a party wants a ministry: its 2025 interests, or the salience of the issues the ministry runs. */
function interest(world: World, party: Party, ministry: Ministry): number {
  const known = NEGOTIATION_2025.officeInterest[party]?.[ministry];
  if (known !== undefined) return known;
  const actor = world.actors[party];
  const issues = nationalIssues(world);
  const sum = issues.reduce((all, issue) => all + (actor?.preferences.salience[issue] ?? 0), 0) || 1;
  return 1 + 3 * issues.filter(issue => world.issues[issue]?.ministry === ministry).reduce((all, issue) => all + (actor?.preferences.salience[issue] ?? 0) / sum, 0);
}

/** Ministries by d'Hondt over the seats: each turn the party with the highest quotient takes the ministry it values most. */
export function allocateMinistries(world: World, parties: Party[], leader: Party): Partial<Record<Ministry, Party>> {
  const allocation: Partial<Record<Ministry, Party>> = { Kanzleramt: leader };
  const remaining = [...OFFICES];
  const taken: Record<string, number> = Object.fromEntries(parties.map(party => [party, 0]));
  while (remaining.length) {
    const party = [...parties].sort((a, b) => seatsOf(world, b) / (taken[b] + 1) - seatsOf(world, a) / (taken[a] + 1) || seatsOf(world, b) - seatsOf(world, a) || a.localeCompare(b))[0];
    const best = [...remaining].sort((a, b) => b.weight * interest(world, party, b.ministry) - a.weight * interest(world, party, a.ministry) || a.ministry.localeCompare(b.ministry))[0];
    allocation[best.ministry] = party;
    taken[party]++;
    remaining.splice(remaining.indexOf(best), 1);
  }
  return allocation;
}

/** A coalition agreement without talks: each policy field goes to the member that weighs it most (by seats and salience). */
export function agreementFor(world: World, parties: Party[]): Partial<Record<PolicyCluster, { level: 'high' | 'medium' | 'low'; owningParty: Party }>> {
  const priorities: Partial<Record<PolicyCluster, { level: 'high' | 'medium' | 'low'; owningParty: Party }>> = {};
  for (const cluster of CLUSTERS) {
    const issues = nationalIssues(world).filter(issue => world.issues[issue]?.cluster === cluster);
    const weight = (party: Party) => seatsOf(world, party) * issues.reduce((sum, issue) => sum + (world.actors[party]?.preferences.salience[issue] ?? 0), 0);
    const owner = [...parties].sort((a, b) => weight(b) - weight(a) || a.localeCompare(b))[0];
    if (owner) priorities[cluster] = { level: 'medium', owningParty: owner };
  }
  return priorities;
}

/** The setup of a government of the given parties, with ministries and priorities as above. */
export function governmentOf(world: World, option: Pick<CoalitionOption, 'parties' | 'leader'>): { government: GovernmentSetup; agreement: { policyPriorities: ReturnType<typeof agreementFor> } } {
  return {
    government: { partners: option.parties, leadingParty: option.leader, ministryAllocation: allocateMinistries(world, option.parties, option.leader) },
    agreement: { policyPriorities: agreementFor(world, option.parties) },
  };
}

/** The input that forms a government: logged and applied (live and on replay). */
export function formationEntry(world: World, government: GovernmentSetup, agreement: FormationEntry['agreement'], targets?: FormationEntry['targets'], team?: Record<string, PersonId>): FormationEntry {
  return {
    id: `formation:${world.meta.round}:${world.log.length}`, round: world.meta.round, kind: 'formation', government, agreement,
    ...(targets ? { targets } : {}), ...(team && Object.keys(team).length ? { team } : {}),
  };
}

/** The SPD goes into opposition: the others form what they can without it. */
export function formWithoutPlayer(world: World): World {
  if (!world.meta.formationPending) return world;
  const { without } = formationPlan(world);
  const { government, agreement } = governmentOf(world, without);
  return applyFormation(world, formationEntry(world, government, agreement));
}

/**
 * The coalition talks for a new term (the negotiation engine on today's
 * world): today's course as the status quo, today's seats, today's party and
 * wing preferences and red lines, the partner the formation brought.
 */
export function negotiationScenarioFor(world: World, partner: Party): NegotiationScenario {
  const player = world.meta.player;
  const issues = Object.values(world.issues).filter(issue => issue.level !== 'eu');
  return {
    issues,
    basePolicy: Object.fromEntries(issues.map(issue => [issue.id, world.variables[`policy.${issue.id}`] ?? 0.5])),
    offices: OFFICES,
    params: { ...NEGOTIATION_2025, seats: { [player]: seatsOf(world, player), [partner]: seatsOf(world, partner) }, memberVote: memberVoteFor(player) },
    actors: [...partyIds(world).map(party => world.actors[party]), ...wingsOf(world, player)].filter(Boolean),
    player,
    partner,
  };
}

/** What the player's talks for a coalition look like: whom it negotiates with, and what the further members take beforehand. */
export interface TalksSetup {
  /** The party the player negotiates with: the strongest other member. */
  partner: Party;
  /** The further members (a third, in a coalition of four also a fourth): each takes its share of the ministries by seats (d'Hondt) before the talks. */
  others: { party: Party; ministries: Ministry[] }[];
  /** Who holds the Chancellery: the strongest member. */
  leader: Party;
  scenario: NegotiationScenario;
}

/**
 * The talks for a coalition with the player (a stepping stone for talks of
 * three and four, G12): the player bargains with the strongest other member
 * over the ministries and priorities the further members have not taken;
 * theirs come from the coalition's d'Hondt allocation.
 */
export function talksFor(world: World, option: Pick<CoalitionOption, 'parties' | 'leader'>): TalksSetup {
  const player = world.meta.player;
  const [partner, ...rest] = option.parties.filter(party => party !== player).sort((a, b) => seatsOf(world, b) - seatsOf(world, a) || a.localeCompare(b));
  const allocation = rest.length ? allocateMinistries(world, option.parties, option.leader) : {};
  const others = rest.map(party => ({ party, ministries: Object.entries(allocation).filter(([ministry, holder]) => holder === party && ministry !== 'Kanzleramt').map(([ministry]) => ministry as Ministry) }));
  const taken = new Set(others.flatMap(other => other.ministries));
  const scenario = negotiationScenarioFor(world, partner);
  return { partner, others, leader: option.leader, scenario: taken.size ? { ...scenario, offices: scenario.offices.filter(office => !taken.has(office.ministry)) } : scenario };
}

/** The government a negotiated agreement sets up: the talks' ministries, the further members', the Chancellery for the leader. */
export function governmentFromTalks(world: World, option: Pick<CoalitionOption, 'parties' | 'leader'>, talks: TalksSetup, ministryAllocation: Partial<Record<Ministry, Party>>): GovernmentSetup {
  const beforehand = talks.others.flatMap(other => other.ministries.map(ministry => [ministry, other.party] as const));
  return { partners: option.parties, leadingParty: option.leader, ministryAllocation: { ...ministryAllocation, ...Object.fromEntries(beforehand), Kanzleramt: option.leader } };
}

/** Whether the player sets new goals for the term: none yet, or all from before the last election. */
export function needsGoals(world: World): boolean {
  if (world.meta.formationPending) return false;
  if (!world.goals?.length) return true;
  const elected = world.meta.elections?.at(-1)?.round;
  return elected !== undefined && world.goals.every(goal => goal.createdRound < elected);
}
