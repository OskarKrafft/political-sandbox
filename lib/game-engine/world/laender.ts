/**
 * Landtag elections (gap register G32; vision pillars 6 and 7: the Länder act
 * as checks, and the Bundesrat's arithmetic is not fixed).
 *
 * Each Land carries its party strength as variables (`landPoll.<land>.<party>`):
 * its second-vote result of February 2025, swung each month with the national
 * polls (a party at twice its national start polls twice its Land start).
 * When a Land's election comes (`landElection.<land>`), the Land's own
 * politics add to it (G38): the head of government's personal vote and, when
 * a party all others refuse leads, a rally behind the head's party
 * (`campaignEffects`); seats follow by Sainte-Laguë
 * above five percent (the SSW exempt), and the strongest party that can lead
 * a majority forms the coalition it prefers — two or three parties, none
 * superfluous, none a member refuses to govern with (`coalition_<party>`, else
 * the firewall `cooperation_<party>`); without a majority the largest bloc
 * that works together governs as a minority. The new government decides the
 * Land's votes in the Bundesrat from then on.
 *
 * A head's approval moves with their record (October 27): their party's
 * national fortunes, years in office, cuts the Länder must make
 * (`standingTarget`). A stepping stone (G38): between elections a Land's
 * strength is the Bundestag result swung; challengers bring no personal vote, and Land issues and the federal
 * government's standing at midterm are not in it; coalitions form by the
 * leader's preference without talks; early dissolutions do not happen.
 */

import type { Actor, LandHead, Narrative, World } from '@/lib/types/world';
import type { Party } from '@/lib/types/enums';
import type { MechanicDefinition } from './context';
import type { Getter } from './model';
import { actorsOfKind, issueIds, partyIds } from './model';
import { coverageTone } from './media-norm';
import { model } from './settings';
import { allocateSeats, normaliseShares } from './elections';
import { monthLabel } from './fiscal';
import { officesOf } from './people-core';
import { landPartyName, subjectName, verbFor, withArticle } from './party-names';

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

/** Who leads the head's party into a Landtag election: the head, their declared successor, or someone nobody knows yet. */
export interface Campaigner { name?: string; party: Party; standing: number; role: 'incumbent' | 'successor' | 'new' }

/**
 * The head of government who campaigns (G38): the incumbent; their declared
 * successor if they retire; a new face (`laender.newHeadStanding`) if they
 * retire without one, or if the person has left the Land — for a federal
 * office in the player's team, or another party. Worlds from before heads
 * campaign with a new face of the leading party.
 */
export function campaigner(world: World, land: string): Campaigner | null {
  const actor = world.actors[land];
  const head = actor?.head;
  const fresh = model(world).laender.newHeadStanding;
  const party = head?.party ?? actor?.government?.[0];
  if (!party) return null;
  if (!head) return { party, standing: fresh, role: 'new' };
  const person = head.person ? world.people?.persons[head.person] ?? world.people?.figures?.[head.person] : undefined;
  const gone = !!person && (!!person.left || person.party !== head.party || (!!world.people && officesOf(world.people, person.id).length > 0));
  if (head.retiring || gone) return head.successor ? { name: head.successor.name, party, standing: head.successor.standing, role: 'successor' } : { party, standing: fresh, role: 'new' };
  return { name: head.name, party, standing: head.standing, role: 'incumbent' };
}

/** A party every other party in the Land refuses to govern with (a cordon; at or above the threshold). */
function isolated(world: World, party: string, shares: Record<string, number>): boolean {
  const others = Object.keys(shares).filter(other => other !== party && shares[other] >= THRESHOLD);
  return others.length > 0 && others.every(other => !governsWith(world, other, party));
}

export interface CampaignEffects {
  shares: Record<string, number>;
  campaigner: Campaigner | null;
  /** Points the head's personal vote brought their party, drawn from all others in proportion. */
  personal: number;
  /** Points voters of other parties brought the head's party to stop a front-runner all others refuse. */
  rally: { points: number; against: string } | null;
}

/**
 * What a Land's own politics adds on election day (G38) to its party strength:
 * the head of government's personal vote, rising with their approval above
 * `standingFloor`; and, when a party every other refuses leads the Land, a
 * rally of other parties' voters behind an incumbent head's party — the
 * stronger the closer the race, none beyond `rallyReach` points behind
 * (Brandenburg 2024, where the SPD overtook the AfD; not Thuringia 2024,
 * where the Linke was too far behind). The front-runner's voters do not move.
 */
export function campaignEffects(world: World, land: string, base: Record<string, number>): CampaignEffects {
  const c = model(world).laender;
  const head = campaigner(world, land);
  const shares = { ...base };
  if (!head || shares[head.party] === undefined) return { shares, campaigner: head, personal: 0, rally: null };
  const party = head.party;
  const personal = c.personalVote * Math.max(0, head.standing - c.standingFloor) / Math.max(1, 100 - c.standingFloor);
  const others = Object.keys(shares).filter(other => other !== party);
  const rest = others.reduce((sum, other) => sum + shares[other], 0);
  const drawn = Math.min(personal, rest);
  if (rest > 0) for (const other of others) shares[other] -= drawn * shares[other] / rest;
  shares[party] += drawn;
  const front = Object.keys(shares).sort((a, b) => shares[b] - shares[a] || a.localeCompare(b))[0];
  let rally: CampaignEffects['rally'] = null;
  // Voters rally behind a head they know: an incumbent, not a successor or a new face.
  if (head.role === 'incumbent' && front !== party && isolated(world, front, shares) && !governsWith(world, party, front)) {
    const strength = c.rally * Math.max(0, 1 - (shares[front] - shares[party]) / Math.max(1e-9, c.rallyReach));
    if (strength > 0) {
      let points = 0;
      for (const other of others) {
        if (other === front) continue;
        const moved = strength * shares[other];
        shares[other] -= moved;
        points += moved;
      }
      shares[party] += points;
      rally = { points, against: front };
    }
  }
  return { shares, campaigner: head, personal: drawn, rally };
}

/** The Landtag election as it would end today: the Land's party strength with what its own politics adds, the seats, the government. */
export function landElectionToday(world: World, land: string, get: Getter = direct(world)): { shares: Record<string, number>; seats: Record<string, number>; government: LandCoalition; campaign: CampaignEffects } {
  const incumbent = world.actors[land]?.government ?? [];
  const campaign = campaignEffects(world, land, landShares(world, land, get));
  const shares = normaliseShares(campaign.shares);
  const seats = allocateSeats(shares, LAND_SEATS, THRESHOLD, EXEMPT);
  return { shares, seats, government: landCoalition(world, seats, incumbent), campaign };
}

/** Who heads the Land after its election: the campaigner if their party leads the new government (a re-elected incumbent stays who they were), else a new face of the party that does. */
function nextHead(world: World, land: string, result: { government: LandCoalition; campaign: CampaignEffects }): LandHead {
  const head = result.campaign.campaigner;
  if (head && head.party === result.government.leader) {
    const previous = world.actors[land]?.head;
    if (head.role === 'incumbent' && previous) return { ...previous, retiring: false };
    return { ...(head.name ? { name: head.name } : {}), party: head.party, standing: head.standing };
  }
  return { party: result.government.leader, standing: model(world).laender.newHeadStanding };
}

const pct = (value: number) => `${value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const points = (value: number) => `${value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Punkte`;
/** A party as the Land names it (the CDU, in Bavaria the CSU). */
const landName = (world: World, party: string, land: string) => landPartyName(world.actors[party]?.displayName ?? party, land);
const names = (world: World, parties: string[], land: string) => parties.map(party => landName(world, party, land)).join(', ').replace(/, ([^,]+)$/, ' und $1');

/**
 * A Landtag election as national news (owner, October 27: "Landtag results feed
 * back into federal moods"): the strongest party's success — as each outlet
 * sees the party (its agreement on the party's most salient issue) — and, where
 * the head of government's party loses the Land, its defeat; both weigh with
 * the Land's votes in the Bundesrat. Through the media they reach the national
 * polls, the wings and the members like any other story.
 */
export function electionStories(world: World, land: Actor, before: string[], shares: Record<string, number>, leader: string, round: number): Narrative[] {
  const outlets = actorsOfKind(world, 'media_outlet');
  const top = Object.keys(shares).sort((a, b) => shares[b] - shares[a] || a.localeCompare(b))[0];
  const weight = 0.25 * land.weight / 6;
  const stories: Narrative[] = [];
  const name = (party: string) => landName(world, party, land.id);
  const winner = world.actors[top];
  if (winner) {
    const salience = winner.preferences.salience;
    const issue = Object.keys(salience).sort((a, b) => (salience[b] ?? 0) - (salience[a] ?? 0))[0] ?? null;
    // The papers see the winner on its most salient issue, and keep their distance to a party all others exclude (`coverageTone`).
    const base = { issue, stance: issue ? winner.preferences.ideal[issue] ?? null : null, frame: 'achievement' as const, subject: top };
    stories.push({
      id: `landtag-story:${land.id}:${round}:${top}`, round, title: `${subjectName(name(top))} ${before[0] === top ? verbFor(name(top), 'verteidigt', 'verteidigen') : verbFor(name(top), 'gewinnt', 'gewinnen')} ${land.displayName}`, issue, subject: top, frame: 'achievement',
      stance: base.stance, channel: 'tv', intensity: weight, tones: Object.fromEntries(outlets.map(outlet => [outlet.id, coverageTone(world, outlet, base)])),
    });
  }
  const lost = before[0];
  if (lost && lost !== leader && world.actors[lost]) {
    stories.push({
      id: `landtag-story:${land.id}:${round}:${lost}:lost`, round, title: `${subjectName(name(lost))} ${verbFor(name(lost), 'verliert', 'verlieren')} die Regierung in ${land.displayName}`, issue: null, subject: lost, frame: 'accountability',
      stance: null, channel: 'tv', intensity: weight, tones: Object.fromEntries(outlets.map(outlet => [outlet.id, -Math.min(1, 0.2 + 0.2 * (outlet.traits.candour ?? 0))])),
    });
  }
  return stories;
}

/** What the Land's own politics did, in a sentence or two ending with a space (empty when nothing). */
export function campaignSentence(world: World, campaign: CampaignEffects, land: string): string {
  const head = campaign.campaigner;
  if (!head) return '';
  const party = landName(world, head.party, land);
  const who = head.name ?? `Ein neues Gesicht (${party})`;
  const parts: string[] = [];
  if (campaign.personal >= 0.05) parts.push(`${who} (Zustimmung ${Math.round(head.standing)} %${head.role === 'successor' ? ', Nachfolge' : ''}) brachte ${withArticle(party, 'dative')} ${points(campaign.personal)}.`);
  if (campaign.rally && campaign.rally.points >= 0.05) parts.push(`Wähler anderer Parteien sammelten sich hinter ${withArticle(party, 'dative')}, um ${withArticle(landName(world, campaign.rally.against, land), 'accusative')} zu verhindern: ${points(campaign.rally.points)}.`);
  return parts.length ? `${parts.join(' ')} ` : '';
}

/** Where a head's approval is heading: from where the world first saw them, with their party's national fortunes, the years in office and the Länder's cuts. */
export function standingTarget(world: World, head: LandHead, get: Getter): number {
  const c = model(world).laender;
  const base = head.baseStanding ?? head.standing;
  const years = Math.max(0, world.meta.round - (head.since ?? world.meta.round)) / 12;
  const party = world.variables[`poll.${head.party}`] !== undefined && world.variables[`reference.poll.${head.party}`] !== undefined ? get(`poll.${head.party}`) - get(`reference.poll.${head.party}`) : 0;
  const cuts = world.variables['laender.cuts'] !== undefined && world.variables['laender.spending'] !== undefined
    ? 100 * get('laender.cuts') / Math.max(1, get('laender.spending') + get('laender.cuts')) : 0;
  return Math.max(5, Math.min(90, base + c.standingMood * party - c.standingWear * years - c.standingCuts * cuts));
}

/**
 * The Länder (phase 86, after the month's opinion and the federal election):
 * every Land's party strength follows the national polls; a Land whose
 * election has come votes and gets the government its parliament forms.
 */
export const laenderMechanic: MechanicDefinition = {
  id: 'laender', label: 'Länder und Landtagswahlen', phase: 86,
  reads: ['poll.*', 'reference.*', 'landPoll.*', 'landElection.*', 'landTerm.*', 'laender.cuts', 'laender.spending'], writes: ['landPoll.*', 'landElection.*'], assumptions: [],
  capabilities: ['actors', 'log', 'narratives'],
  run(ctx) {
    const world = ctx.world;
    const lands = electingLands(world);
    if (!lands.length) return;
    const get: Getter = id => ctx.get(id);
    const round = world.meta.round;
    for (const land of lands) {
      // The head's standing follows their record, month by month (not for one who is leaving).
      const head = land.head;
      if (head && !head.retiring) {
        const since = head.since ?? round;
        const base = head.baseStanding ?? head.standing;
        const target = standingTarget(world, { ...head, since, baseStanding: base }, get);
        ctx.setLandGovernment(land.id, land.government ?? [], { ...head, since, baseStanding: base, standing: head.standing + (target - head.standing) / Math.max(1, model(world).laender.standingMonths) });
      }
      const shares = swungShares(world, land.id, get);
      for (const party of Object.keys(shares)) {
        if (world.variables[`landPoll.${land.id}.${party}`] !== undefined) ctx.set(`landPoll.${land.id}.${party}`, shares[party]);
      }
      if (get(`landElection.${land.id}`) !== round) continue;
      const before = [...(land.government ?? [])];
      const result = landElectionToday(world, land.id, get);
      ctx.setLandGovernment(land.id, result.government.parties, nextHead(world, land.id, result));
      ctx.set(`landElection.${land.id}`, round + Math.max(12, get(`landTerm.${land.id}`)));
      const order = Object.keys(result.shares).filter(party => result.shares[party] >= 0.5).sort((a, b) => result.shares[b] - result.shares[a]);
      const changed = before.length !== result.government.parties.length || before.some(party => !result.government.parties.includes(party));
      const title = `Landtagswahl in ${land.displayName}: ${order.slice(0, 3).map(party => `${landName(world, party, land.id)} ${pct(result.shares[party])}`).join(', ')}`;
      const government = `${changed ? 'Regierungswechsel' : 'Die Regierung bleibt'}: ${names(world, result.government.parties, land.id)}${result.government.minority ? ' (ohne eigene Mehrheit)' : ''}, ${result.government.seats} von 100 Sitzen; Regierungschef${result.government.leader === before[0] ? ' bleibt bei' : ' kommt von'} ${withArticle(landName(world, result.government.leader, land.id), 'dative')}`;
      ctx.appendLog({
        id: `landtag:${land.id}:${round}`, round, kind: 'decision', actor: 'electorate', title,
        description: `${order.map(party => `${landName(world, party, land.id)} ${pct(result.shares[party])}`).join(' · ')}. ${campaignSentence(world, result.campaign, land.id)}${government}. Bisher: ${names(world, before, land.id)}. Im Bundesrat stimmt ${land.displayName} (${land.weight} Stimmen) künftig nach dieser Regierung. Die nächste Landtagswahl: ${monthLabel(world, get(`landElection.${land.id}`))}.`,
        tone: 'neutral', shares: { ...result.shares },
      });
      const stories = electionStories(world, land, before, result.shares, result.government.leader, round);
      if (stories.length) ctx.setNarratives([...ctx.world.narratives, ...stories]);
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
