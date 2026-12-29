/**
 * The team screen as the player reads it (concept art, round 5: "Wer trägt
 * was?"). A projection, read-only: who sits where (top, cabinet, reserve),
 * how the wings weigh, who stands how to whom and why, where the party sits
 * from the Bund down to the Kommunen, and who comes next. Nothing here
 * decides anything; every number comes from the world.
 *
 * Links between people come from three grounded sources, never authored:
 * - history: relations grown in play (`relations.ts`: dismissals, contests,
 *   public criticism, an Aussprache);
 * - a bill: two people whose convictions pull in opposite directions on a
 *   pending bill of the player's party (`personGain`) — a tension about
 *   substance, not a personal grudge;
 * - a wing: two people of the same wing, both in office.
 */

import type { Actor, Office, Person, PersonId, Proposal, World } from '@/lib/types/world';
import { wingsOf } from './world/model';
import { model } from './world/settings';
import { changeImpact } from './world/legislation';
import { personGain, selfFillWords } from './world/persons';
import { officeFit, officeOf, officesOf, officeTitle, freeSlots, officeSlots } from './world/people-core';
import { relation, relationsOf } from './world/relations';
import { appoint, appointmentBlockReason, reconcileBlockReason } from './world/people';
import { landsView, bundesratPreview, type LandView } from './laender-view';
import { playerGoverns } from './Campaign';

export type Tier = 'top' | 'cabinet' | 'reserve';

export interface TeamTile {
  person: Person | null;
  office: Office | null;
  /** The office's title, or the person's role without office. */
  title: string;
  tier: Tier;
  /** Assignments still free this month (office holders only). */
  free: number;
  slots: number;
  /** A vacant party office: when and whom the party elects itself („der Parteitag im März 2026 selbst, wohl …“). */
  selfFill?: string;
}

const LEADERSHIP: Office['kind'][] = ['party_chair', 'group_leader', 'general_secretary'];

/** The squad in three rows: the party's top, the cabinet (when governing), the people without office. */
export function teamTiers(world: World): { top: TeamTile[]; cabinet: TeamTile[]; reserve: TeamTile[] } {
  const people = world.people;
  if (!people) return { top: [], cabinet: [], reserve: [] };
  const tile = (office: Office, tier: Tier): TeamTile => {
    const person = office.holder ? people.persons[office.holder] ?? null : null;
    const selfFill = person ? null : selfFillWords(world, office);
    return { person, office, title: officeTitle(office), tier, free: person ? freeSlots(world, office) : 0, slots: officeSlots(world, office), ...(selfFill ? { selfFill } : {}) };
  };
  const offices = Object.values(people.offices);
  const order = (office: Office) => LEADERSHIP.indexOf(office.kind);
  const top = offices.filter(office => LEADERSHIP.includes(office.kind)).sort((a, b) => order(a) - order(b)).map(office => tile(office, 'top'));
  const cabinet = offices.filter(office => office.kind === 'minister').map(office => tile(office, 'cabinet'));
  const reserve = Object.values(people.persons)
    .filter(person => !officeOf(people, person.id) && !person.left)
    .sort((a, b) => b.popularity - a.popularity || a.name.localeCompare(b.name))
    .map(person => ({ person, office: null, title: person.role ?? person.background, tier: 'reserve' as const, free: 0, slots: 0 }));
  return { top, cabinet, reserve };
}

export interface WingWeight {
  id: string;
  name: string;
  /** Share of the members (the wing's weight), 0–1. */
  share: number;
  /** The wing's mood towards the leadership (0–100). */
  mood: number;
  /** Office holders close to the wing. */
  inOffice: Person[];
  /** The wing's share of the offices, 0–1. */
  officeShare: number;
  identity: string;
  /** The issues the wing cares most about, by label. */
  cares: string[];
}

/** The player's wings: their weight in the party, mood and how many offices they hold. */
export function wingWeights(world: World): WingWeight[] {
  const people = world.people;
  const wings = wingsOf(world, world.meta.player);
  const holders = people ? [...new Set(Object.values(people.offices).map(office => office.holder).filter((id): id is PersonId => !!id))].map(id => people.persons[id]).filter(Boolean) : [];
  return wings.map(wing => {
    const inOffice = holders.filter(person => person.wing === wing.id);
    const cares = Object.entries(wing.preferences.salience).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([issue]) => world.issues[issue]?.label ?? issue);
    return {
      id: wing.id, name: wing.displayName, share: wing.weight, mood: world.variables[`wing.${wing.id}`] ?? 50, inOffice,
      officeShare: holders.length ? inOffice.length / holders.length : 0, identity: wing.identity ?? '', cares,
    };
  }).sort((a, b) => b.share - a.share);
}

export type LinkKind = 'trust' | 'tension' | 'rivalry' | 'affinity';

export interface PersonLink {
  other: Person;
  kind: LinkKind;
  /** In words, short: "Vertrauen", "Streit um „Mietpreisbremse“", "gleicher Flügel". */
  label: string;
  /** Where the link comes from, for the player: grown in play, a bill, a wing. */
  source: 'history' | 'bill' | 'wing';
  /** The longer reason. */
  detail: string;
  /** For a tension about a bill: the proposal. */
  proposal?: string;
}

const KIND_ORDER: Record<LinkKind, number> = { rivalry: 0, tension: 1, trust: 2, affinity: 3 };

/** The player's own bills still in their procedure. */
export function ownPending(world: World): Proposal[] {
  return (world.proposals ?? []).filter(proposal => proposal.status === 'pending' && proposal.author === world.meta.player);
}

/** A bill's title, short enough for a pill on a line. */
export const shortTitle = (title: string, max = 28): string => (title.length <= max ? title : `${title.slice(0, max - 1).trimEnd()}…`);

/** Tensions over the player's pending bills: two people whose convictions pull in opposite directions. */
function billTensions(world: World, person: Person, others: Person[]): PersonLink[] {
  const threshold = model(world).legislation.policyWeight * 0.002;
  const links: PersonLink[] = [];
  for (const proposal of ownPending(world)) {
    const impact = changeImpact(world, proposal.changes);
    const own = personGain(world, person, impact);
    for (const other of others) {
      const theirs = personGain(world, other, impact);
      if (own * theirs >= 0 || Math.abs(own - theirs) < threshold) continue;
      const forIt = own > 0 ? person : other;
      const against = own > 0 ? other : person;
      links.push({
        other, kind: 'tension', source: 'bill', proposal: proposal.id,
        label: `Streit um „${shortTitle(proposal.title)}“`,
        detail: `${forIt.name} will „${proposal.title}“, ${against.name} geht es gegen die Überzeugung. Ein Streit in der Sache, kein persönlicher.`,
      });
    }
  }
  return links;
}

/** How a person stands to the rest of the squad: the strongest links first, at most `limit`. */
export function personLinks(world: World, id: PersonId, limit = 5): PersonLink[] {
  const people = world.people;
  const person = people?.persons[id];
  if (!people || !person) return [];
  const squad = Object.values(people.persons).filter(other => other.id !== id && !other.left);
  const byOther = new Map<PersonId, PersonLink>();
  const keep = (link: PersonLink) => {
    const current = byOther.get(link.other.id);
    if (!current || KIND_ORDER[link.kind] < KIND_ORDER[current.kind]) byOther.set(link.other.id, link);
  };
  for (const view of relationsOf(world, id)) {
    const other = people.persons[view.id];
    if (!other || other.left) continue;
    const kind: LinkKind = view.label === 'Rivalität' ? 'rivalry' : view.label === 'Spannungen' ? 'tension' : 'trust';
    const label = view.label === 'enge Verbündete' ? 'eng verbündet' : view.label;
    const detail = kind === 'trust'
      ? `${person.name} und ${other.name} haben im Spiel Vertrauen aufgebaut.`
      : `Zwischen ${person.name} und ${other.name} ist im Spiel etwas vorgefallen${view.toward < view.from ? `; vor allem ${person.name} trägt es nach` : view.from < view.toward ? `; vor allem ${other.name} trägt es nach` : ''}.`;
    keep({ other, kind, label, source: 'history', detail });
  }
  const holders = squad.filter(other => officeOf(people, other.id));
  for (const link of billTensions(world, person, officeOf(people, id) ? holders : squad.filter(other => byOther.has(other.id) || officeOf(people, other.id)))) keep(link);
  if (person.wing && officeOf(people, id)) {
    for (const other of holders) {
      if (other.wing !== person.wing) continue;
      const name = world.actors[person.wing]?.displayName ?? person.wing;
      keep({ other, kind: 'affinity', label: 'gleicher Flügel', source: 'wing', detail: `Beide stehen der ${name} nahe.` });
    }
  }
  const strength = (link: PersonLink) => Math.abs(relation(people, id, link.other.id)) + Math.abs(relation(people, link.other.id, id));
  return [...byOther.values()]
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || strength(b) - strength(a) || a.other.name.localeCompare(b.other.name))
    .slice(0, limit);
}

/** Every notable pair in the squad once, rivalries and tensions first (the "Beziehungen" view). */
export function squadLinks(world: World): (PersonLink & { person: Person })[] {
  const people = world.people;
  if (!people) return [];
  const seen = new Set<string>();
  const result: (PersonLink & { person: Person })[] = [];
  const persons = Object.values(people.persons).filter(person => !person.left);
  for (const person of persons) {
    for (const link of personLinks(world, person.id, 8)) {
      if (link.kind === 'affinity') continue;
      const key = [person.id, link.other.id].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({ ...link, person });
    }
  }
  return result.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.person.name.localeCompare(b.person.name));
}

/** Who can call an Aussprache between two people now: the chair, else the general secretary; with the reason when nobody can. */
export function reconcileHost(world: World, a: PersonId, b: PersonId): { host: Person | null; reason: string | null } {
  const people = world.people;
  if (!people) return { host: null, reason: 'In diesem älteren Spielstand nicht verfügbar.' };
  const hosts = Object.values(people.offices)
    .filter(office => office.holder && (office.kind === 'party_chair' || office.kind === 'general_secretary'))
    .sort((x, y) => (x.kind === 'party_chair' ? 0 : 1) - (y.kind === 'party_chair' ? 0 : 1))
    .map(office => people.persons[office.holder!]);
  let reason: string | null = hosts.length ? null : 'Weder Parteivorsitz noch Generalsekretariat sind besetzt.';
  for (const host of hosts) {
    const blocked = reconcileBlockReason(world, host.id, a, b) ?? (officesOf(people, host.id).some(office => freeSlots(world, office) > 0) ? null : `${host.name} hat diesen Monat keine freien Aufträge mehr.`);
    if (!blocked) return { host, reason: null };
    reason = reason ?? blocked;
  }
  return { host: null, reason };
}

/** What a person wants, in one or two plain sentences, from their state (mood, ambition, office). */
export function personWants(world: World, person: Person): string {
  const people = world.people!;
  const office = officeOf(people, person.id);
  const ambitious = person.ambition > 10 && (person.ambition >= 14 || !officeOf(world.people!, person.id));
  const unhappy = person.satisfaction < 40;
  const loyal = person.loyalty >= 14;
  if (!office) {
    if (unhappy) return `Fühlt sich übergangen und will zurück in ein Amt${loyal ? '; bleibt dabei loyal' : '. Bleibt das aus, sucht sich die Unruhe eine Bühne'}.`;
    if (ambitious) return `Will ein Amt. Wer so ehrgeizig ist und übergangen wird, wird unruhig${loyal ? ', bleibt aber loyal' : ' und sucht sich eine Bühne'}.`;
    return 'Hat kein Amt und drängt auch nicht danach. Bereit, wenn du ruft.';
  }
  const fields = office.kind === 'minister' ? 'Gewicht für das eigene Ressort' : 'Einfluss auf den Kurs der Partei';
  if (unhappy) return `Fühlt sich übergangen. Will ${fields} und Gehör${loyal ? '' : '; bleibt das aus, wird es laut'}.`;
  if (ambitious) return `Will ${fields} und mehr. Ein Kandidat für höhere Ämter.`;
  return `Will ${fields}. Zufrieden genug, um mitzuziehen.`;
}

export interface ReadyFor { office: Office; title: string; fit: number; holderFit: number }

/** The office a person fits best now, compared with its holder (for the Nachwuchs view), or null. */
export function readyFor(world: World, person: Person): ReadyFor | null {
  const people = world.people;
  if (!people) return null;
  let best: ReadyFor | null = null;
  // The chair is elected by the party conference, not appointed: the next generation grows into the other offices.
  for (const office of Object.values(people.offices)) {
    if (office.holder === person.id || office.kind === 'party_chair') continue;
    const fit = officeFit(person, office);
    const holder = office.holder ? people.persons[office.holder] : null;
    const holderFit = holder ? officeFit(holder, office) : 0;
    if (!best || fit > best.fit + 0.01 || (Math.abs(fit - best.fit) <= 0.01 && fit - holderFit > best.fit - best.holderFit)) best = { office, title: officeTitle(office), fit, holderFit };
  }
  return best;
}

export interface AppointmentTrial {
  /** The world with the reshuffle made: who then sits where, how the wings are represented. */
  world: World;
  /** Who takes it well or badly: their satisfaction, or a grudge against the appointee. */
  moods: Record<PersonId, 'up' | 'down'>;
}

/** A reshuffle tried on a copy of the world, for the board: the engine's own `appoint`, nothing kept. Null where it is barred. */
export function tryAppointment(world: World, officeId: string, personId: PersonId): AppointmentTrial | null {
  if (!world.people || appointmentBlockReason(world, officeId, personId)) return null;
  const next = appoint(world, officeId, personId);
  const moods: AppointmentTrial['moods'] = {};
  for (const [id, before] of Object.entries(world.people.persons)) {
    const change = next.people!.persons[id].satisfaction - before.satisfaction;
    const grudge = id !== personId && relation(next.people!, id, personId) < relation(world.people, id, personId);
    if (change < 0 || grudge) moods[id] = 'down';
    else if (change > 0) moods[id] = 'up';
  }
  return { world: next, moods };
}

export interface Talent {
  person: Person;
  ready: ReadyFor | null;
  /** How far the person has grown towards their potential (0–1). */
  growth: number;
}

/** The next generation: people without office, fictional talents and the young first, by how much room they have to grow. */
export function nextGeneration(world: World): Talent[] {
  const people = world.people;
  if (!people) return [];
  const average = (person: Person) => Object.values(person.skills).reduce((sum, value) => sum + value, 0) / 4;
  return Object.values(people.persons)
    .filter(person => !person.left && !officeOf(people, person.id))
    .map(person => ({ person, ready: readyFor(world, person), growth: Math.min(1, average(person) / Math.max(1, person.potential)) }))
    .sort((a, b) => Number(a.person.real) - Number(b.person.real) || (b.person.potential - average(b.person)) - (a.person.potential - average(a.person)) || a.person.name.localeCompare(b.person.name));
}

// ——— Structure: the party from the Bund down to the Kommunen ———

export type Level = 'bund' | 'laender' | 'kommunen';
export type Column = 'government' | 'group' | 'party' | 'youth';

export interface StructureCell {
  level: Level;
  column: Column;
  title: string;
  lines: string[];
  people: Person[];
  /** Wing shares of the people in the cell (or the party's, marked `fromParty`). */
  wings: { id: string; share: number }[];
  fromParty?: boolean;
  /** Not modelled as its own level yet (gap G57): shown honestly, not invented. */
  unmodelled?: boolean;
  /** A detail view exists for this cell. */
  detail?: 'laender';
}

const LEVEL_NAMES: Record<Level, string> = { bund: 'Bund', laender: 'Länder', kommunen: 'Kommunen' };
export const levelName = (level: Level) => LEVEL_NAMES[level];

/** The youth wing of the player's party, if the party has one as an actor (Jusos, Grüne Jugend, Linksjugend). */
export function youthWing(world: World): Actor | null {
  return wingsOf(world, world.meta.player).find(wing => /jusos|jugend/i.test(wing.id) || /jusos|jugend/i.test(wing.displayName)) ?? null;
}

function wingMix(world: World, persons: Person[]): { wings: { id: string; share: number }[]; fromParty?: boolean } {
  const wings = wingsOf(world, world.meta.player);
  const withWing = persons.filter(person => person.wing && wings.some(wing => wing.id === person.wing));
  if (!withWing.length) return { wings: wings.map(wing => ({ id: wing.id, share: wing.weight })), fromParty: true };
  return { wings: wings.map(wing => ({ id: wing.id, share: withWing.filter(person => person.wing === wing.id).length / withWing.length })) };
}

/** Länder in which the player's party governs, with the lead and how each would vote on the party's pending Bundesrat bill. */
export function governedLaender(world: World): { lands: LandView[]; leads: number; proposal: Proposal | null } {
  const player = world.meta.player;
  const proposal = ownPending(world).find(entry => world.procedures?.[entry.procedure]?.stages.some(stage => stage.kind === 'bundesrat')) ?? null;
  const record = proposal ? bundesratPreview(world, proposal.changes) : null;
  const lands = landsView(world, record).filter(land => land.government.includes(player))
    .sort((a, b) => Number(b.lead === player) - Number(a.lead === player) || b.votes - a.votes || a.name.localeCompare(b.name));
  return { lands, leads: lands.filter(land => land.lead === player).length, proposal };
}

/** The structure matrix: rows Bund, Länder, Kommunen; columns government, parliamentary group, party, youth. */
export function partyStructure(world: World): StructureCell[] {
  const people = world.people;
  const player = world.meta.player;
  const persons = people ? Object.values(people.persons).filter(person => !person.left) : [];
  const holderOf = (kind: Office['kind']) => people ? Object.values(people.offices).filter(office => office.kind === kind && office.holder).map(office => people.persons[office.holder!]).filter(Boolean) : [];
  const ministers = holderOf('minister');
  const governs = playerGoverns(world);
  const chancellor = world.meta.chancellorParty === player;
  const seats = Math.round(world.variables[`seats.${player}`] ?? 0);
  const { lands, leads } = governedLaender(world);
  const premiers = persons.filter(person => /ministerpräsident|regierende bürgermeister/i.test(`${person.role ?? ''} ${person.background}`));
  const local = persons.filter(person => /bürgermeister|kommunal|landrat|stadtrat|oberbürgermeister/i.test(person.background) && !/regierende/i.test(person.background));
  const landPeople = persons.filter(person => /landtag|landesminister|landesministerium|landesregierung/i.test(person.background));
  const youth = youthWing(world);
  const youthPeople = youth ? persons.filter(person => person.wing === youth.id) : [];
  const party = world.actors[player]?.displayName ?? player;
  const cell = (level: Level, column: Column, title: string, lines: string[], cellPeople: Person[], extra: Partial<StructureCell> = {}): StructureCell =>
    ({ level, column, title, lines, people: cellPeople, ...wingMix(world, cellPeople), ...extra });
  const top = [...holderOf('party_chair'), ...holderOf('general_secretary')];
  return [
    cell('bund', 'government', governs ? 'Bundeskabinett' : 'Opposition im Bund',
      governs ? [`${ministers.length} ${ministers.length === 1 ? 'Ministerium' : 'Ministerien'}${chancellor ? ', stellt die Kanzlerschaft' : ''}`] : ['Keine Ministerien: Eure Arbeit läuft über das Parlament.'], ministers),
    cell('bund', 'group', 'Bundestagsfraktion', [`${seats} Abgeordnete`], holderOf('group_leader')),
    cell('bund', 'party', 'Parteivorstand', ['Vorsitz, Generalsekretariat, Parteitag'], top),
    cell('bund', 'youth', youth ? youth.displayName : `Jugend der ${party}`, youth ? [`Anteil an den Mitgliedern: ${Math.round(youth.weight * 100)} %`, `Stimmung ${Math.round(world.variables[`wing.${youth.id}`] ?? 50)}`] : ['Im Spiel ohne eigenen Flügel'], youthPeople, youth ? {} : { unmodelled: true }),
    cell('laender', 'government', 'Landesregierungen', [`${lands.length} mit ${party}`, `${leads} ${leads === 1 ? 'Regierungschef' : 'Regierungschefs'}`], premiers, { detail: 'laender' }),
    cell('laender', 'group', 'Landtagsfraktionen', ['In den Landtagen; im Spiel über die Landesregierungen und Landtagswahlen'], landPeople),
    cell('laender', 'party', 'Landesverbände', ['Stellen Listen auf, schicken Delegierte'], [], { unmodelled: true }),
    cell('laender', 'youth', youth ? `${youth.displayName} in den Ländern` : 'Jugend in den Ländern', ['Landesverbände der Jugendorganisation'], [], { unmodelled: true }),
    cell('kommunen', 'government', 'Rathäuser und Kreise', ['Bürgermeister, Landrätinnen'], local, { unmodelled: true }),
    cell('kommunen', 'group', 'Räte und Kreistage', ['Fraktionen vor Ort'], [], { unmodelled: true }),
    cell('kommunen', 'party', 'Ortsvereine', ['Die Basis: im Spiel die Mitglieder, die du mobilisierst'], [], { unmodelled: true }),
    cell('kommunen', 'youth', 'Gruppen vor Ort', ['Unterbezirke, Hochschulgruppen'], [], { unmodelled: true }),
  ];
}
