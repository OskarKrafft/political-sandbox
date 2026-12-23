/**
 * The squad's core rules (data model 2.10): skills in words, offices, how
 * well a person fits one, the recommended team, capacity from the ministers
 * and what talks add to a decision. No dependency on the rest of the model,
 * so that situation.ts and legislation.ts can use it.
 */

import type { PolicyCluster } from '@/lib/types/enums';
import type { ActorId, Institution, Office, PeopleState, Person, PersonDefinition, PersonId, Proposal, Skill, TalentPool, World } from '@/lib/types/world';
import { model } from './settings';
import { clamp } from './math';

export const SKILL_LABELS: Record<Skill, string> = { negotiation: 'Verhandlung', media: 'Auftritt', expertise: 'Fachkenntnis', organisation: 'Organisation' };
export const SKILLS = Object.keys(SKILL_LABELS) as Skill[];

/** A skill in words: the profile is qualitative, the number is for experts. */
export function skillLevel(value: number): 'schwach' | 'solide' | 'stark' | 'herausragend' {
  return value >= 16 ? 'herausragend' : value >= 12 ? 'stark' : value >= 8 ? 'solide' : 'schwach';
}

/** The policy fields a ministry works on (issues name their ministry; ministries without an issue of their own map here). */
const MINISTRY_FIELDS: Record<string, PolicyCluster[]> = {
  Kanzleramt: ['wirtschaft_arbeit_finanzen', 'aussen_europa_verteidigung', 'staat_gesellschaft_recht'],
  Finanzen: ['wirtschaft_arbeit_finanzen'],
  Wirtschaft: ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur'],
  'Arbeit & Soziales': ['wirtschaft_arbeit_finanzen'],
  Inneres: ['staat_gesellschaft_recht'],
  Justiz: ['staat_gesellschaft_recht'],
  Gesundheit: ['staat_gesellschaft_recht'],
  Auswärtiges: ['aussen_europa_verteidigung'],
  Verteidigung: ['aussen_europa_verteidigung'],
  Entwicklung: ['aussen_europa_verteidigung'],
  Verkehr: ['klima_umwelt_infrastruktur'],
  Umwelt: ['klima_umwelt_infrastruktur'],
  Wohnen: ['klima_umwelt_infrastruktur'],
  Landwirtschaft: ['klima_umwelt_infrastruktur'],
  Bildung: ['bildung_zukunft_innovation', 'staat_gesellschaft_recht'],
  Forschung: ['bildung_zukunft_innovation'],
  Digitales: ['bildung_zukunft_innovation'],
};

export function ministryFields(ministry: string): PolicyCluster[] {
  return MINISTRY_FIELDS[ministry] ?? [];
}

/** The offices of the player's party: the chair, its ministries, the parliamentary group and the party's headquarters. */
export function officesFor(world: { meta: Pick<World['meta'], 'player' | 'ministries' | 'round'> }): Office[] {
  const { player, ministries, round } = world.meta;
  const own = Object.entries(ministries).filter(([, party]) => party === player).map(([ministry]) => ministry);
  return [
    { id: 'party_chair', kind: 'party_chair', label: 'Parteivorsitz', holder: null, since: round, slots: 2 },
    ...own.map((ministry): Office => ({ id: `minister:${ministry}`, kind: 'minister', label: ministry, ministry, holder: null, since: round, slots: 1 })),
    { id: 'group_leader', kind: 'group_leader', label: 'Fraktionsvorsitz', holder: null, since: round, slots: 2 },
    { id: 'general_secretary', kind: 'general_secretary', label: 'Generalsekretariat', holder: null, since: round, slots: 2 },
  ];
}

// ------------------------------------------------------------------
// Office and mandate (owner, October 15): the party chair may hold a second
// office — a ministry or the parliamentary group — unless the party's own
// statute separates them. The statute is an institution of the world
// (`office_separation_<party>`), changed only by that party's conference.
// ------------------------------------------------------------------

/** The offices the party chair may hold besides the chair. */
export const SECOND_OFFICES: Office['kind'][] = ['minister', 'group_leader'];

/**
 * Who fills a party office the manager leaves vacant (December 22, 2026): the
 * conference elects the chair, the group in the Bundestag its leader, the
 * board the general secretary. A ministry stays the manager's to fill; its
 * civil servants run it meanwhile.
 */
export const SELF_FILLED: Partial<Record<Office['kind'], string>> = { party_chair: 'der Parteitag', group_leader: 'die Fraktion', general_secretary: 'der Vorstand' };

/** The round in whose step the party fills a vacant office itself; null when it is held or only the manager fills it. */
export function selfFillRound(world: { settings?: Record<string, number> }, office: Office): number | null {
  if (office.holder || !SELF_FILLED[office.kind]) return null;
  return office.since + Math.max(1, Math.round(model(world).persons.vacancyMonths));
}

/** A party's statute on office and mandate, if the world has one. */
export function separationStatute(world: Pick<World, 'institutions'>, party: string): Institution | null {
  return world.institutions?.[`office_separation_${party.toLowerCase()}`] ?? null;
}

/** Whether the party's statute bars its chair from also holding an office of this kind. */
export function separationBars(world: Pick<World, 'institutions'>, party: string, kind: Office['kind']): boolean {
  if (!SECOND_OFFICES.includes(kind)) return kind !== 'party_chair';
  const statute = separationStatute(world, party);
  if (!statute) return false;
  return (kind === 'minister' ? statute.parameters.government : statute.parameters.groupChair) >= 0.5;
}

/** What the statute separates, in words ("Parteivorsitz und Regierungsamt"). */
export function separationWords(kind: Office['kind']): string {
  return kind === 'minister' ? 'Parteivorsitz und Regierungsamt' : kind === 'group_leader' ? 'Parteivorsitz und Fraktionsvorsitz' : 'Parteivorsitz und Generalsekretariat';
}

/** Every office a person holds (the chair first). */
export function officesOf(people: PeopleState, person: PersonId): Office[] {
  return Object.values(people.offices).filter(office => office.holder === person);
}

/** The office the party chair holds besides the chair, if any. */
export function secondOffice(people: PeopleState, person: PersonId): Office | null {
  const held = officesOf(people, person);
  return held.some(office => office.kind === 'party_chair') ? held.find(office => office.kind !== 'party_chair') ?? null : null;
}

/** "Parteivorsitz und Ministerium Finanzen" */
export function officesTitle(people: PeopleState, person: PersonId): string {
  return officesOf(people, person).map(office => officeTitle(office)).join(' und ');
}

/** The chair also sits at the cabinet table. */
export function chairInCabinet(people: PeopleState | undefined, person: PersonId): boolean {
  return !!people && people.offices.party_chair?.holder === person && secondOffice(people, person)?.kind === 'minister';
}

/**
 * Whether a team (office → person) is one the party's statute allows: every
 * person in one office, except the chair, who may hold one second office of
 * a kind the statute does not bar.
 */
export function validTeam(world: Pick<World, 'meta'> & Partial<Pick<World, 'institutions'>>, team: Record<string, PersonId>, offices: Pick<Office, 'id' | 'kind'>[]): boolean {
  const chair = team.party_chair;
  const kinds = new Map(offices.map(office => [office.id, office.kind]));
  const counts = new Map<PersonId, string[]>();
  for (const [office, person] of Object.entries(team)) counts.set(person, [...(counts.get(person) ?? []), office]);
  return [...counts.entries()].every(([person, held]) => {
    if (held.length === 1) return true;
    if (held.length > 2 || person !== chair) return false;
    const kind = kinds.get(held.find(office => office !== 'party_chair') ?? '');
    return !!kind && SECOND_OFFICES.includes(kind) && !separationBars({ institutions: world.institutions ?? {} }, world.meta.player, kind);
  });
}

/**
 * The Chancellery goes to the party's chair when the party leads the
 * government: the chair is its candidate (as in every Federal Government so
 * far), as far as the statute lets the chair hold a government office. Adds
 * the chair in both offices to the team, or leaves it unchanged.
 */
export function withChancellor(world: Pick<World, 'meta'> & Partial<Pick<World, 'institutions'>>, team: Record<string, PersonId>, offices: Pick<Office, 'id' | 'kind'>[], chair: PersonId | undefined): Record<string, PersonId> {
  const chancellery = 'minister:Kanzleramt';
  if (!chair || team[chancellery] || !offices.some(office => office.id === chancellery)) return team;
  const proposed = { ...team, party_chair: chair, [chancellery]: chair };
  return validTeam(world, proposed, offices) ? proposed : team;
}

/** Whether a person knows the field an office works on. */
export function fieldMatch(person: Pick<Person, 'fields'>, office: Pick<Office, 'kind' | 'ministry'>): boolean {
  if (office.kind !== 'minister') return true;
  return ministryFields(office.ministry ?? '').some(field => person.fields.includes(field));
}

/** How well a person fits an office (1–20): the skills the office needs, and field knowledge for ministries. */
export function officeFit(person: Pick<Person, 'skills' | 'fields' | 'startOffice'>, office: Pick<Office, 'id' | 'kind' | 'ministry'>): number {
  const { negotiation, media, expertise, organisation } = person.skills;
  // Someone who already runs this office knows its people and files.
  const known = person.startOffice === office.id ? 1.5 : 0;
  if (office.kind === 'minister') return known + 0.6 * expertise * (fieldMatch(person, office) ? 1 : 0.75) + 0.2 * negotiation + 0.2 * organisation;
  if (office.kind === 'group_leader') return known + 0.5 * negotiation + 0.3 * organisation + 0.2 * media;
  if (office.kind === 'party_chair') return known + 0.4 * media + 0.35 * negotiation + 0.25 * organisation;
  return known + 0.45 * media + 0.45 * organisation + 0.1 * negotiation;
}

/** The skills an office trains month by month. */
export const OFFICE_SKILLS: Record<Office['kind'], Skill[]> = {
  party_chair: ['media', 'negotiation'],
  minister: ['expertise'],
  group_leader: ['negotiation', 'organisation'],
  general_secretary: ['media', 'organisation'],
};

/**
 * A team that fits. Incumbents keep the office they held at the start (the
 * real roster, owner decision October 2026); every other office goes to the
 * best remaining fit, strongest pairs first, so one office's pick does not
 * take someone who fits a later office much better. Someone with a public
 * role outside the party's offices — a minister-president — is left there
 * (G38): the player may still appoint them, and their Land then campaigns
 * without them.
 */
export function recommendedTeam(persons: Pick<Person, 'id' | 'skills' | 'fields' | 'startOffice' | 'popularity' | 'role'>[], offices: Pick<Office, 'id' | 'kind' | 'ministry'>[]): Record<string, PersonId> {
  const team: Record<string, PersonId> = {};
  const used = new Set<PersonId>();
  for (const office of offices) {
    const incumbent = persons.find(person => person.startOffice === office.id);
    if (incumbent) { team[office.id] = incumbent.id; used.add(incumbent.id); }
  }
  const pairs = offices.filter(office => !team[office.id]).flatMap(office => persons
    .filter(person => !used.has(person.id) && !person.role)
    .map(person => ({ office: office.id, id: person.id, fit: officeFit(person, office), popularity: person.popularity })))
    .sort((a, b) => b.fit - a.fit || b.popularity - a.popularity || a.office.localeCompare(b.office) || a.id.localeCompare(b.id));
  for (const pair of pairs) {
    if (team[pair.office] || used.has(pair.id)) continue;
    team[pair.office] = pair.id;
    used.add(pair.id);
  }
  return team;
}

/** Builds the squad: persons from their definitions, offices from the ministries, holders from the chosen team. */
export function createPeople(world: Pick<World, 'meta'> & Partial<Pick<World, 'institutions'>>, definitions: PersonDefinition[], team?: Record<string, PersonId>, talentPool?: TalentPool, figures: PersonDefinition[] = []): PeopleState | undefined {
  if (!definitions.length) return undefined;
  const offices = officesFor(world);
  const known = new Set(definitions.map(definition => definition.id));
  // The chair may also hold a ministry or the group, as far as the party's statute allows (owner, October 15).
  const valid = team && Object.values(team).every(id => known.has(id)) && validTeam(world, team, offices) ? team : {};
  const chosen = withChancellor(world, valid, offices, valid.party_chair ?? definitions.find(definition => definition.startOffice === 'party_chair')?.id);
  const fallback = recommendedTeam(definitions.filter(definition => !Object.values(chosen).includes(definition.id)), offices.filter(office => !chosen[office.id]));
  const holders = { ...fallback, ...chosen };
  const round = world.meta.round;
  const persons: Record<PersonId, Person> = {};
  for (const definition of definitions) {
    const held = offices.filter(candidate => holders[candidate.id] === definition.id);
    persons[definition.id] = {
      ...structuredClone(definition),
      initialSkills: { ...definition.skills },
      basePopularity: definition.popularity,
      satisfaction: held.length ? 65 : 55,
      monthsInOffice: 0,
      history: held.length ? [{ round, text: `${held.length > 1 ? 'Ämter' : 'Amt'} bei Regierungsbildung: ${held.map(officeTitle).join(' und ')}`, tone: 'positive' }] : [],
    };
  }
  // The other parties' leading figures act too (G29) but hold none of the player's offices.
  const others: Record<PersonId, Person> = {};
  for (const definition of figures) {
    if (definition.party === world.meta.player) continue;
    others[definition.id] = {
      ...structuredClone(definition), initialSkills: { ...definition.skills }, basePopularity: definition.popularity,
      satisfaction: 60, monthsInOffice: 0, history: [],
    };
  }
  return {
    persons,
    offices: Object.fromEntries(offices.map(office => [office.id, { ...office, holder: holders[office.id] ?? null }])),
    assignments: [],
    ...(talentPool ? { talentPool } : {}),
    ...(Object.keys(others).length ? { figures: others } : {}),
  };
}

/** "Ministerium Finanzen", "Fraktionsvorsitz" */
export function officeTitle(office: Pick<Office, 'kind' | 'label'>): string {
  if (office.kind === 'minister' && office.label === 'Kanzleramt') return 'Bundeskanzleramt';
  return office.kind === 'minister' ? `Ministerium ${office.label}` : office.label;
}

/** The office with its article: „das Ministerium Finanzen“, „der Fraktionsvorsitz“; accusative „den Fraktionsvorsitz“. */
export function theOffice(office: Pick<Office, 'kind' | 'label'>, accusative = false): string {
  const title = officeTitle(office);
  return `${/vorsitz$/i.test(title) ? (accusative ? 'den' : 'der') : 'das'} ${title}`;
}

/** The office a person holds, if any. */
export function officeOf(people: PeopleState, person: PersonId): Office | null {
  return Object.values(people.offices).find(office => office.holder === person) ?? null;
}

/** Assignments a person in office still has this month. */
export function freeSlots(world: World, office: Office): number {
  const used = (world.people?.assignments ?? []).filter(entry => entry.office === office.id && entry.round === world.meta.round).length;
  return Math.max(0, officeSlots(world, office) - used);
}

/** Assignments an office allows per month: one fewer (at least one) when its holder also holds another office — two offices, one diary. */
export function officeSlots(world: Pick<World, 'people'>, office: Office): number {
  const double = !!office.holder && !!world.people && officesOf(world.people, office.holder).length > 1;
  return double ? Math.max(1, office.slots - 1) : office.slots;
}

/** A minister's expertise as it counts in office: field knowledge and settling in. */
export function effectiveExpertise(world: World, office: Office, person: Person): number {
  const p = model(world).people;
  const settling = office.appointed && world.meta.round - office.since < p.settlingMonths ? p.settlingFactor : 1;
  // A minister who also chairs the party gives the ministry only part of the week.
  const focus = world.people?.offices.party_chair?.holder === person.id && office.kind === 'minister' ? p.doubleOfficeFocus : 1;
  return person.skills.expertise * (fieldMatch(person, office) ? 1 : 0.8) * settling * focus;
}

/**
 * How the SPD's ministers shape the government's capacity (Gestaltungskraft):
 * a factor from their average expertise in office, or null without people.
 */
export function ministersFactor(world: World): { label: string; value: number } | null {
  const people = world.people;
  if (!people) return null;
  const ministers = Object.values(people.offices).filter(office => office.kind === 'minister');
  if (!ministers.length) return null;
  const values = ministers.map(office => {
    const person = office.holder ? people.persons[office.holder] : null;
    // A vacant ministry is run by its civil servants alone.
    return person ? effectiveExpertise(world, office, person) : 6;
  });
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const value = clamp(1 + model(world).people.capacitySpread * (average - model(world).people.capacityCenter) / 8, 0.8, 1.2);
  return { label: `Fachkenntnis der eigenen Ministerinnen und Minister (Ø ${average.toLocaleString('de-DE', { maximumFractionDigits: 1 })})`, value };
}

/**
 * What the player's talks add to one decider's assessment of a bill: the
 * strongest talk counts fully, every further one a share of the one before.
 */
export function talkPressure(world: World, proposal: Pick<Proposal, 'talks'>, actor: ActorId): { value: number; reason: string } {
  const talks = (proposal.talks ?? []).filter(talk => talk.actor === actor).sort((a, b) => b.value - a.value);
  if (!talks.length) return { value: 0, reason: '' };
  const decay = model(world).people.repeatDecay;
  const value = talks.reduce((sum, talk, index) => sum + talk.value * decay ** index, 0);
  const name = world.people?.persons[talks[0].person]?.name ?? talks[0].person;
  return { value, reason: `Gespräch mit ${name}` };
}
