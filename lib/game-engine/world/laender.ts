/**
 * Landtag elections (gap register G32; vision pillars 6 and 7: the Länder act
 * as checks, and the Bundesrat's arithmetic is not fixed).
 *
 * Each Land carries its party strength as variables (`landPoll.<land>.<party>`):
 * its second-vote result of February 2025, swung each month with the national
 * polls (a party at twice its national start polls twice its Land start).
 * When a Land's election comes (`landElection.<land>`), the minister-
 * president's party adds the incumbent's bonus, seats follow by Sainte-Laguë
 * above five percent (the SSW exempt), and the strongest party that can lead
 * a majority forms the coalition it prefers — two or three parties, none
 * superfluous, none a member refuses to govern with (`coalition_<party>`, else
 * the firewall `cooperation_<party>`); without a majority the largest bloc
 * that works together governs as a minority. The new government decides the
 * Land's votes in the Bundesrat from then on.
 *
 * A stepping stone (G38): a Landtag election is the Bundestag result swung,
 * not a Land's own politics (candidates, Land issues, the federal government's
 * standing at midterm); coalitions form by the leader's preference without
 * talks; early dissolutions do not happen.
 */

import type { Actor, World } from '@/lib/types/world';
import type { Party } from '@/lib/types/enums';
import type { MechanicDefinition } from './context';
import type { Getter } from './model';
import { actorsOfKind, issueIds, partyIds } from './model';
import { model } from './settings';
import { allocateSeats, normaliseShares } from './elections';
import { monthLabel } from './fiscal';

const direct = (world: World): Getter => id => world.variables[id] ?? 0;
const LAND_SEATS = 100;
const THRESHOLD = 5;
const EXEMPT = ['SSW'];

/** Whether a party would govern with another: its coalition stance, else its firewall. */
export function governsWith(world: Pick<World, 'actors'>, party: string, other: string): boolean {
  const traits = world.actors[party]?.traits ?? {};
  return (traits[`coalition_${other}`] ?? traits[`cooperation_${other}`] ?? 1) > 0;
}
const compatible = (world: World, parties: string[]) => parties.every((a, i) => parties.slice(i + 1).every(b => governsWith(world, a, b) && governsWith(world, b, a)));

/** The Lands whose elections the world keeps (worlds from before Landtag elections have none). */
export const electingLands = (world: World): Actor[] =>
  actorsOfKind(world, 'land_government').filter(land => world.variables[`landElection.${land.id}`] !== undefined);

/** A Land's party strength today (%, summing to 100 over the parties the world models). */
export function landShares(world: World, land: string, get: Getter = direct(world)): Record<string, number> {
  return Object.fromEntries(partyIds(world).map(party => [party, world.variables[`landPoll.${land}.${party}`] === undefined ? 0 : get(`landPoll.${land}.${party}`)]));
}

/** The swing: the Land's 2025 result × the party's national polls against its national start; a party founded since takes its national polls. */
function swungShares(world: World, land: string, get: Getter): Record<string, number> {
  const start: Record<string, number> = world.meta.start?.targets.polls ?? {};
  const raw: Record<string, number> = {};
  for (const party of partyIds(world)) {
    const base = world.variables[`reference.landPoll.${land}.${party}`];
    const poll = get(`poll.${party}`);
    const national = start[party];
    raw[party] = base === undefined ? poll : national && national > 0.1 ? base * poll / national : base;
  }
  return normaliseShares(raw);
}

export interface LandCoalition {
  parties: Party[];
  /** The minister-president's party. */
  leader: Party;
  seats: number;
  minority: boolean;
}

/** What governing in a Land coalition is worth to its leader: a course near its ideals (seat-weighted) and the share of offices. */
function leaderUtility(world: World, leader: string, parties: string[], seats: Record<string, number>): number {
  const actor = world.actors[leader];
  if (!actor) return 0;
  const total = parties.reduce((sum, party) => sum + (seats[party] ?? 0), 0) || 1;
  const issues = issueIds(world).filter(issue => world.issues[issue]?.level !== 'eu');
  const salience = issues.reduce((sum, issue) => sum + (actor.preferences.salience[issue] ?? 0), 0) || 1;
  let policy = 0;
  for (const issue of issues) {
    const course = parties.reduce((sum, party) => sum + (seats[party] ?? 0) / total * (world.actors[party]?.preferences.ideal[issue] ?? 0.5), 0);
    policy -= (actor.preferences.salience[issue] ?? 0) / salience * ((actor.preferences.ideal[issue] ?? 0.5) - course) ** 2;
  }
  return policy + model(world).laender.officeValue * (seats[leader] ?? 0) / total;
}

/** Who governs a Land after its election: the coalition the strongest party able to lead a majority prefers, or the largest bloc as a minority. */
export function landCoalition(world: World, seats: Record<string, number>, incumbent: string[] = []): LandCoalition {
  const total = Object.values(seats).reduce((sum, value) => sum + value, 0);
  const majority = Math.floor(total / 2) + 1;
  const seated = Object.keys(seats).filter(party => seats[party] > 0).sort((a, b) => seats[b] - seats[a] || a.localeCompare(b));
  const sum = (parties: string[]) => parties.reduce((all, party) => all + seats[party], 0);
  const combos: string[][] = [];
  for (let i = 0; i < seated.length; i++) {
    if (seats[seated[i]] >= majority) combos.push([seated[i]]);
    for (let j = i + 1; j < seated.length; j++) {
      combos.push([seated[i], seated[j]]);
      for (let k = j + 1; k < seated.length; k++) combos.push([seated[i], seated[j], seated[k]]);
    }
  }
  const possible = combos.filter(combo => sum(combo) >= majority && !combo.some(party => sum(combo) - seats[party] >= majority) && compatible(world, combo));
  const leaderOf = (parties: string[]) => [...parties].sort((a, b) => seats[b] - seats[a] || a.localeCompare(b))[0] as Party;
  const formateur = seated.find(party => possible.some(combo => combo.includes(party)));
  if (formateur) {
    const continuity = (combo: string[]) => (incumbent.length && combo.length === incumbent.length && combo.every(party => incumbent.includes(party)) ? model(world).laender.continuity : 0);
    const best = possible.filter(combo => combo.includes(formateur))
      .map(combo => ({ combo, score: leaderUtility(world, formateur, combo, seats) + continuity(combo) }))
      .sort((a, b) => b.score - a.score || sum(b.combo) - sum(a.combo) || a.combo.join().localeCompare(b.combo.join()))[0].combo;
    const ordered = [formateur, ...best.filter(party => party !== formateur).sort((a, b) => seats[b] - seats[a] || a.localeCompare(b))] as Party[];
    return { parties: ordered, leader: formateur as Party, seats: sum(best), minority: false };
  }
  // No majority: in the decisive ballot the candidate with the most votes becomes head of government. Every party votes for the
  // candidate it accepts who could gather the widest support (the seats of all parties that accept that candidate), the
  // stronger one on a tie — as the Linke elected the Union's candidate in Thuringia in 2024. The winner's largest bloc governs.
  const blocs = combos.filter(combo => compatible(world, combo)).concat(seated.map(party => [party]));
  const accepts = (voter: string, candidate: string) => voter === candidate || governsWith(world, voter, candidate);
  const reach = Object.fromEntries(seated.map(candidate => [candidate, seated.filter(voter => accepts(voter, candidate)).reduce((all, voter) => all + seats[voter], 0)]));
  const votes: Record<string, number> = {};
  for (const voter of seated) {
    const candidate = seated.filter(party => accepts(voter, party)).sort((a, b) => reach[b] - reach[a] || seats[b] - seats[a] || a.localeCompare(b))[0];
    if (candidate) votes[candidate] = (votes[candidate] ?? 0) + seats[voter];
  }
  const head = Object.keys(votes).sort((a, b) => votes[b] - votes[a] || seats[b] - seats[a] || a.localeCompare(b))[0] ?? seated[0];
  const bloc = blocs.filter(combo => combo.includes(head) && leaderOf(combo) === head)
    .sort((a, b) => sum(b) - sum(a) || a.length - b.length || a.join().localeCompare(b.join()))[0] ?? [head];
  const leader = head as Party;
  return { parties: [leader, ...bloc.filter(party => party !== leader)] as Party[], leader, seats: sum(bloc), minority: true };
}

/** The Landtag election as it would end today: shares with the minister-president's bonus, the seats, the government. */
export function landElectionToday(world: World, land: string, get: Getter = direct(world)): { shares: Record<string, number>; seats: Record<string, number>; government: LandCoalition } {
  const actor = world.actors[land];
  const incumbent = actor?.government ?? [];
  const bonus = 1 + model(world).laender.incumbency;
  const raw = landShares(world, land, get);
  if (incumbent[0] && raw[incumbent[0]] !== undefined) raw[incumbent[0]] *= bonus;
  const shares = normaliseShares(raw);
  const seats = allocateSeats(shares, LAND_SEATS, THRESHOLD, EXEMPT);
  return { shares, seats, government: landCoalition(world, seats, incumbent) };
}

const pct = (value: number) => `${value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const names = (world: World, parties: string[]) => parties.map(party => world.actors[party]?.displayName ?? party).join(', ').replace(/, ([^,]+)$/, ' und $1');

/**
 * The Länder (phase 86, after the month's opinion and the federal election):
 * every Land's party strength follows the national polls; a Land whose
 * election has come votes and gets the government its parliament forms.
 */
export const laenderMechanic: MechanicDefinition = {
  id: 'laender', label: 'Länder und Landtagswahlen', phase: 86,
  reads: ['poll.*', 'reference.*', 'landPoll.*', 'landElection.*', 'landTerm.*'], writes: ['landPoll.*', 'landElection.*'], assumptions: [],
  capabilities: ['actors', 'log', 'narratives'],
  run(ctx) {
    const world = ctx.world;
    const lands = electingLands(world);
    if (!lands.length) return;
    const get: Getter = id => ctx.get(id);
    const round = world.meta.round;
    for (const land of lands) {
      const shares = swungShares(world, land.id, get);
      for (const party of Object.keys(shares)) {
        if (world.variables[`landPoll.${land.id}.${party}`] !== undefined) ctx.set(`landPoll.${land.id}.${party}`, shares[party]);
      }
      if (get(`landElection.${land.id}`) !== round) continue;
      const before = [...(land.government ?? [])];
      const result = landElectionToday(world, land.id, get);
      ctx.setLandGovernment(land.id, result.government.parties);
      ctx.set(`landElection.${land.id}`, round + Math.max(12, get(`landTerm.${land.id}`)));
      const order = Object.keys(result.shares).filter(party => result.shares[party] >= 0.5).sort((a, b) => result.shares[b] - result.shares[a]);
      const changed = before.length !== result.government.parties.length || before.some(party => !result.government.parties.includes(party));
      const title = `Landtagswahl in ${land.displayName}: ${order.slice(0, 3).map(party => `${world.actors[party]?.displayName ?? party} ${pct(result.shares[party])}`).join(', ')}`;
      const government = `${changed ? 'Regierungswechsel' : 'Die Regierung bleibt'}: ${names(world, result.government.parties)}${result.government.minority ? ' (ohne eigene Mehrheit)' : ''}, ${result.government.seats} von 100 Sitzen; Regierungschef${result.government.leader === before[0] ? ' bleibt bei' : ' kommt von'} ${world.actors[result.government.leader]?.displayName ?? result.government.leader}`;
      ctx.appendLog({
        id: `landtag:${land.id}:${round}`, round, kind: 'decision', actor: 'electorate', title,
        description: `${order.map(party => `${world.actors[party]?.displayName ?? party} ${pct(result.shares[party])}`).join(' · ')}. ${government}. Bisher: ${names(world, before)}. Im Bundesrat stimmt ${land.displayName} (${land.weight} Stimmen) künftig nach dieser Regierung. Die nächste Landtagswahl: ${monthLabel(world, get(`landElection.${land.id}`))}.`,
        tone: 'neutral', shares: { ...result.shares },
      });
    }
  },
};

/** The Landtag elections still to come, soonest first (for the briefing and the map). */
export function upcomingLandElections(world: World): { land: string; name: string; round: number; votes: number }[] {
  return electingLands(world)
    .map(land => ({ land: land.id, name: land.displayName, round: world.variables[`landElection.${land.id}`], votes: land.weight }))
    .filter(entry => entry.round >= world.meta.round)
    .sort((a, b) => a.round - b.round || a.name.localeCompare(b.name));
}

/** The last Landtag election of a Land, from the log (null before the first). */
export function lastLandElection(world: World, land: string): { round: number; title: string } | null {
  const entry = [...world.log].reverse().find(item => item.id.startsWith(`landtag:${land}:`));
  return entry ? { round: entry.round, title: entry.kind === 'decision' ? entry.title : '' } : null;
}
