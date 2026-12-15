/**
 * The SPD's people at the start of 2025 (data model 2.10, vision pillar 5).
 *
 * Everyone here is fictional (owner's decision, December 15, 2026; vision
 * Section 12): invented names and biographies in the real party and the real
 * offices of the scenario's start. The roles, wings, networks and seat counts
 * follow the 2025 constellation so that the politics stays true; the people
 * do not stand for anyone. Abilities (1–20), potential, ambition, loyalty and
 * popularity are game values, adjustable under "Modellwerte".
 *
 * `real: true` marks the established cast that holds office at the start;
 * `real: false` the newcomers (Nachwuchs) at the end.
 */

import type { Party } from '@/lib/types/enums';
import type { PersonDefinition, TalentPool } from '@/lib/types/world';
import { AFD_PEOPLE_2025, CDU_PEOPLE_2025, GRUNE_PEOPLE_2025, LINKE_PEOPLE_2025, TALENT_POOLS_2025 } from './rosters';

/**
 * Persons as actors (G29; owner, October 2026: "Flügel + Schätzung"): who
 * holds a Bundestag seat (where known for 2025), how many members of
 * parliament would follow them when they break ranks, and where their own
 * convictions differ from their wing's (or the party's) ideal — on the
 * issue's 0–1 scale. All game estimates from public profiles, adjustable;
 * nothing private, nothing invented beyond political positions.
 */
const AGENCY: Record<string, Pick<PersonDefinition, 'seat' | 'followers' | 'convictions'>> = {
  'spd-lorenz': { seat: true },
  'spd-kessler': { seat: true, followers: 6, convictions: { budget_taxes: 0.05 } },
  'spd-weidner': { seat: true, followers: 14, convictions: { climate_energy: 0.1 } },
  'spd-becker': { convictions: { security_defence: 0.15, migration: -0.05 } },
  'spd-kroeger': { seat: true, convictions: { labour: 0.05 } },
  'spd-brauer': { seat: true, convictions: { care_health: 0.05 } },
  'spd-nowak': { seat: true, followers: 4 },
  'spd-voss': { seat: true },
  'spd-kaiser': { seat: true, convictions: { economy_industry: 0.05 } },
  'spd-aziz': { seat: true, convictions: { migration: 0.1 } },
  'spd-dietrich': { seat: true, followers: 12, convictions: { migration: -0.05 } },
  'spd-albers': { seat: true, followers: 12, convictions: { security_defence: -0.2 } },
  'spd-haddad': { followers: 8, convictions: { budget_taxes: 0.05 } },
  'talent-petersen': { seat: true },
};

const spd = (person: Omit<PersonDefinition, 'party' | 'real'>): PersonDefinition => ({ ...person, party: 'SPD', real: true, ...AGENCY[person.id] });
const talent = (person: Omit<PersonDefinition, 'party' | 'real'>): PersonDefinition => ({ ...person, party: 'SPD', real: false, ...AGENCY[person.id] });

export const PEOPLE_2025: PersonDefinition[] = [
  spd({
    id: 'spd-lorenz', name: 'Stefan Lorenz', background: 'Parteivorsitzender; nach der Wahl auch Vorsitzender der Bundestagsfraktion', wing: 'seeheimer', startOffice: 'group_leader',
    fields: ['aussen_europa_verteidigung', 'wirtschaft_arbeit_finanzen'], skills: { negotiation: 15, media: 13, expertise: 11, organisation: 15 }, potential: 17, ambition: 16, loyalty: 15, popularity: 45,
  }),
  spd({
    id: 'spd-kessler', name: 'Miriam Kessler', background: 'Parteivorsitzende (gemeinsam mit Stefan Lorenz)', wing: 'parlamentarische_linke', startOffice: 'party_chair',
    fields: ['bildung_zukunft_innovation', 'staat_gesellschaft_recht'], skills: { negotiation: 10, media: 11, expertise: 11, organisation: 12 }, potential: 13, ambition: 12, loyalty: 11, popularity: 30,
  }),
  spd({
    id: 'spd-weidner', name: 'Jonas Weidner', background: 'Generalsekretär', wing: 'parlamentarische_linke', startOffice: 'general_secretary',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 12, expertise: 14, organisation: 13 }, potential: 15, ambition: 12, loyalty: 15, popularity: 30,
  }),
  spd({
    id: 'spd-hartmann', name: 'Walter Hartmann', background: 'Bundeskanzler, bis zur Wahl eines Nachfolgers geschäftsführend',
    fields: ['wirtschaft_arbeit_finanzen', 'aussen_europa_verteidigung'], skills: { negotiation: 14, media: 8, expertise: 16, organisation: 12 }, potential: 16, ambition: 8, loyalty: 14, popularity: 30,
  }),
  spd({
    id: 'spd-becker', name: 'Torsten Becker', background: 'Bundesminister der Verteidigung', startOffice: 'minister:Verteidigung',
    fields: ['aussen_europa_verteidigung', 'staat_gesellschaft_recht'], skills: { negotiation: 13, media: 15, expertise: 15, organisation: 12 }, potential: 16, ambition: 11, loyalty: 15, popularity: 75,
  }),
  spd({
    id: 'spd-kroeger', name: 'Thomas Kröger', background: 'Bundesminister für Arbeit und Soziales', startOffice: 'minister:Arbeit & Soziales',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 14, media: 13, expertise: 15, organisation: 13 }, potential: 16, ambition: 12, loyalty: 15, popularity: 45,
  }),
  spd({
    id: 'spd-ostermann', name: 'Jens Ostermann', background: 'Bundesminister der Finanzen', startOffice: 'minister:Finanzen',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 14, media: 8, expertise: 17, organisation: 10 }, potential: 17, ambition: 9, loyalty: 14, popularity: 20,
  }),
  spd({
    id: 'spd-wendt', name: 'Claudia Wendt', background: 'Bundesministerin des Innern', startOffice: 'minister:Inneres',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 12, media: 10, expertise: 13, organisation: 12 }, potential: 14, ambition: 11, loyalty: 14, popularity: 30,
  }),
  spd({
    id: 'spd-brauer', name: 'Michael Brauer', background: 'Bundesminister für Gesundheit', startOffice: 'minister:Gesundheit',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 10, media: 14, expertise: 16, organisation: 9 }, potential: 16, ambition: 10, loyalty: 12, popularity: 40,
  }),
  spd({
    id: 'spd-moeller', name: 'Katrin Möller', background: 'Bundesministerin für wirtschaftliche Zusammenarbeit und Entwicklung', startOffice: 'minister:Entwicklung',
    fields: ['aussen_europa_verteidigung', 'klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 10, expertise: 14, organisation: 13 }, potential: 14, ambition: 10, loyalty: 15, popularity: 30,
  }),
  spd({
    id: 'spd-brandt', name: 'Hanna Vogt', background: 'Bundesministerin für Wohnen, Stadtentwicklung und Bauwesen', startOffice: 'minister:Wohnen',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 12, media: 9, expertise: 14, organisation: 12 }, potential: 14, ambition: 9, loyalty: 15, popularity: 25,
  }),
  spd({
    id: 'spd-nowak', name: 'Birgit Nowak', background: 'Präsidentin des Deutschen Bundestages',
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 13, media: 12, expertise: 13, organisation: 14 }, potential: 15, ambition: 12, loyalty: 15, popularity: 40,
  }),
  spd({
    id: 'spd-sommer', name: 'Ulrike Sommer', background: 'Ministerpräsidentin von Mecklenburg-Vorpommern', role: 'Ministerpräsidentin von Mecklenburg-Vorpommern',
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 14, media: 13, expertise: 13, organisation: 14 }, potential: 15, ambition: 12, loyalty: 13, popularity: 45,
  }),
  spd({
    id: 'spd-feld', name: 'Anja Feld', background: 'Ministerpräsidentin des Saarlandes', role: 'Ministerpräsidentin des Saarlandes',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 13, media: 12, expertise: 12, organisation: 13 }, potential: 15, ambition: 11, loyalty: 14, popularity: 35,
  }),
  spd({
    id: 'spd-hoffmann', name: 'Julia Hoffmann', background: 'Ministerin für Bildung in Rheinland-Pfalz; Juristin',
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 12, media: 10, expertise: 14, organisation: 12 }, potential: 15, ambition: 9, loyalty: 15, popularity: 20,
  }),
  spd({
    id: 'spd-voss', name: 'Martin Voss', background: 'Staatsminister und Beauftragter der Bundesregierung für Ostdeutschland',
    fields: ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 11, expertise: 12, organisation: 13 }, potential: 14, ambition: 11, loyalty: 14, popularity: 25,
  }),
  spd({
    id: 'spd-kaiser', name: 'Nina Kaiser', background: 'Bundestagsabgeordnete, zuvor Unternehmensgründerin',
    fields: ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur'], skills: { negotiation: 12, media: 12, expertise: 11, organisation: 12 }, potential: 16, ambition: 13, loyalty: 13, popularity: 15,
  }),
  spd({
    id: 'spd-aziz', name: 'Rana Aziz', background: 'Staatsministerin und Beauftragte für Migration, Flüchtlinge und Integration',
    fields: ['staat_gesellschaft_recht', 'aussen_europa_verteidigung'], skills: { negotiation: 12, media: 11, expertise: 12, organisation: 11 }, potential: 15, ambition: 11, loyalty: 14, popularity: 20,
  }),
  spd({
    id: 'spd-dietrich', name: 'Sven Dietrich', background: 'Stellvertretender Fraktionsvorsitzender; einer der Sprecher des Seeheimer Kreises', wing: 'seeheimer',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 13, media: 11, expertise: 11, organisation: 13 }, potential: 14, ambition: 12, loyalty: 13, popularity: 15,
  }),
  spd({
    id: 'spd-albers', name: 'Rainer Albers', background: 'Früher Vorsitzender der Bundestagsfraktion', wing: 'parlamentarische_linke',
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 14, media: 10, expertise: 14, organisation: 14 }, potential: 14, ambition: 8, loyalty: 14, popularity: 30,
  }),
  spd({
    id: 'spd-haddad', name: 'Amir Haddad', background: 'Bundesvorsitzender der Jusos', wing: 'jusos',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 10, media: 12, expertise: 9, organisation: 12 }, potential: 16, ambition: 14, loyalty: 10, popularity: 10,
  }),
  // Fictional talents: young, untested, with room to grow.
  talent({
    id: 'talent-hartwig', name: 'Lena Hartwig', background: 'Landtagsabgeordnete in Niedersachsen', wing: 'jusos',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 7, media: 10, expertise: 8, organisation: 8 }, potential: 18, ambition: 15, loyalty: 11, popularity: 8,
  }),
  talent({
    id: 'talent-demir', name: 'Aylin Demir', background: 'Kommunalpolitikerin aus dem Ruhrgebiet', wing: 'parlamentarische_linke',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 8, media: 8, expertise: 8, organisation: 11 }, potential: 17, ambition: 13, loyalty: 13, popularity: 6,
  }),
  talent({
    id: 'talent-petersen', name: 'Jonas Petersen', background: 'Bundestagsabgeordneter', wing: 'seeheimer',
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 9, media: 7, expertise: 9, organisation: 8 }, potential: 16, ambition: 12, loyalty: 14, popularity: 5,
  }),
  talent({
    id: 'talent-kraemer', name: 'Tobias Krämer', background: 'Staatssekretär in einem Landesministerium',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 8, media: 6, expertise: 11, organisation: 9 }, potential: 17, ambition: 10, loyalty: 15, popularity: 4,
  }),
  talent({
    id: 'talent-schulte', name: 'Mira Schulte', background: 'Bürgermeisterin einer Mittelstadt',
    fields: ['bildung_zukunft_innovation'], skills: { negotiation: 9, media: 10, expertise: 8, organisation: 10 }, potential: 17, ambition: 14, loyalty: 12, popularity: 7,
  }),
  talent({
    id: 'talent-yildiz', name: 'Deniz Yıldız', background: 'Gewerkschaftssekretär', wing: 'parlamentarische_linke',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 10, media: 8, expertise: 9, organisation: 9 }, potential: 16, ambition: 12, loyalty: 13, popularity: 5,
  }),
];

/** Names for talents that come up during the game (fictional; drawn deterministically from the seed). */
export const TALENT_NAMES_2025: TalentPool = {
  first: ['Anna', 'Ben', 'Carla', 'David', 'Elif', 'Finn', 'Greta', 'Hakan', 'Ida', 'Jan', 'Katharina', 'Leon', 'Maja', 'Niklas', 'Olga', 'Paul', 'Rabea', 'Simon', 'Tara', 'Yusuf'],
  last: ['Albers', 'Bertram', 'Claasen', 'Dörr', 'Engel', 'Fuchs', 'Görres', 'Hoffmann', 'Ilić', 'Jansen', 'Kessler', 'Lorenz', 'Möller', 'Nowak', 'Ostermann', 'Pohl', 'Reuter', 'Sommer', 'Thiel', 'Winter'],
  backgrounds: ['aus den Jusos (fiktiv)', 'aus einem Landtag (fiktiv)', 'aus der Kommunalpolitik (fiktiv)', 'aus der Gewerkschaft (fiktiv)', 'aus dem Willy-Brandt-Haus (fiktiv)', 'aus einer Landesregierung (fiktiv)'],
};

const figure = (party: string, person: Omit<PersonDefinition, 'party' | 'real' | 'fields' | 'skills' | 'potential'> & Partial<Pick<PersonDefinition, 'fields' | 'skills'>>): PersonDefinition => ({
  fields: [], skills: { negotiation: 12, media: 12, expertise: 12, organisation: 12 }, potential: 14, ...person, party, real: true,
});

/**
 * Leading figures of the other parties at the start of 2025 (owner, October
 * 2026: persons of all parties act). Roles are public record at the
 * scenario's start; ambition, loyalty, popularity, followers and convictions
 * are game estimates, adjustable. What they do in the game is fiction. The
 * FDP and the BSW, outside the Bundestag, appear with one figure each where
 * a figure clearly led the party; persons hold none of the player's offices.
 */
export const FIGURES_2025: PersonDefinition[] = [
  figure('CDU', { id: 'cdu-berger', name: 'Konrad Berger', background: 'CDU-Vorsitzender, Kanzlerkandidat der Union', role: 'Vorsitzender der CDU', leads: true, seat: true, ambition: 15, loyalty: 14, popularity: 35 }),
  figure('CDU', { id: 'csu-huber', name: 'Maximilian Huber', background: 'CSU-Vorsitzender, Ministerpräsident von Bayern', role: 'Vorsitzender der CSU', followers: 20, ambition: 16, loyalty: 11, popularity: 45, convictions: { migration: -0.1 } }),
  figure('CDU', { id: 'cdu-reuter', name: 'Tobias Reuter', background: 'Stellvertretender Vorsitzender der Unionsfraktion', role: 'Stellvertretender Fraktionsvorsitzender', seat: true, followers: 8, ambition: 15, loyalty: 12, popularity: 20, convictions: { migration: -0.05, budget_taxes: -0.05 } }),
  figure('CDU', { id: 'cdu-hesse', name: 'Lukas Hesse', background: 'Generalsekretär der CDU', role: 'Generalsekretär der CDU', seat: true, ambition: 12, loyalty: 14, popularity: 15, convictions: { labour: -0.05, budget_taxes: -0.05 } }),
  figure('CDU', { id: 'csu-gruber', name: 'Stefan Gruber', background: 'Vorsitzender der CSU-Landesgruppe im Bundestag', role: 'Chef der CSU-Landesgruppe', seat: true, followers: 20, ambition: 12, loyalty: 14, popularity: 20, convictions: { migration: -0.1 } }),
  figure('CDU', { id: 'cdu-lohmann', name: 'Benedikt Lohmann', background: 'Ministerpräsident von Nordrhein-Westfalen', role: 'Ministerpräsident von Nordrhein-Westfalen', ambition: 14, loyalty: 13, popularity: 40 }),
  figure('CDU', { id: 'cdu-jensen', name: 'Sönke Jensen', background: 'Ministerpräsident von Schleswig-Holstein', role: 'Ministerpräsident von Schleswig-Holstein', ambition: 11, loyalty: 13, popularity: 35, convictions: { migration: 0.1, democracy_society: 0.05 } }),
  figure('GRUNE', { id: 'gruene-hellwig', name: 'Katrin Hellwig', background: 'Bundesvorsitzende von Bündnis 90/Die Grünen', role: 'Bundesvorsitzende der Grünen', leads: true, seat: true, ambition: 13, loyalty: 14, popularity: 15 }),
  figure('GRUNE', { id: 'gruene-jaspers', name: 'Malte Jaspers', background: 'Bundesvorsitzender von Bündnis 90/Die Grünen', role: 'Bundesvorsitzender der Grünen', seat: true, followers: 6, ambition: 13, loyalty: 14, popularity: 15, convictions: { labour: 0.05, pensions_social: 0.05 } }),
  figure('GRUNE', { id: 'gruene-wieland', name: 'Clara Wieland', background: 'Vorsitzende der Grünen-Bundestagsfraktion', role: 'Fraktionsvorsitzende der Grünen', seat: true, ambition: 12, loyalty: 14, popularity: 15 }),
  figure('LINKE', { id: 'linke-hartung', name: 'Kerstin Hartung', background: 'Vorsitzende der Partei Die Linke', role: 'Vorsitzende der Linken', leads: true, seat: true, ambition: 12, loyalty: 14, popularity: 15 }),
  figure('LINKE', { id: 'linke-de-vries', name: 'Ole de Vries', background: 'Vorsitzender der Partei Die Linke', role: 'Vorsitzender der Linken', seat: true, ambition: 11, loyalty: 14, popularity: 20, convictions: { security_defence: -0.1 } }),
  figure('LINKE', { id: 'linke-lehmann', name: 'Jana Lehmann', background: 'Spitzenkandidatin der Linken', role: 'Spitzenkandidatin der Linken', seat: true, followers: 6, ambition: 14, loyalty: 13, popularity: 30 }),
  figure('AFD', { id: 'afd-brenner', name: 'Sabine Brenner', background: 'Bundessprecherin der AfD, Kanzlerkandidatin', role: 'Bundessprecherin der AfD', leads: true, seat: true, ambition: 15, loyalty: 13, popularity: 25 }),
  figure('AFD', { id: 'afd-schreiber', name: 'Ronny Schreiber', background: 'Bundessprecher der AfD', role: 'Bundessprecher der AfD', seat: true, ambition: 12, loyalty: 13, popularity: 15 }),
  figure('BSW', { id: 'bsw-wendland', name: 'Katja Wendland', background: 'Gründerin und Vorsitzende des BSW', role: 'Vorsitzende des BSW', leads: true, ambition: 15, loyalty: 13, popularity: 30 }),
];

/**
 * The SPD's leading people as figures when the player leads another party
 * (Level 5): their roles at the start, the same estimates as in the SPD's
 * roster, without a wing (the SPD's wings are actors only when it is the
 * player's party).
 */
const SPD_ROLES: Record<string, Pick<PersonDefinition, 'role' | 'leads'>> = {
  'spd-lorenz': { role: 'Vorsitzender der SPD und der SPD-Bundestagsfraktion', leads: true },
  'spd-kessler': { role: 'Vorsitzende der SPD' },
  'spd-hartmann': { role: 'Bundeskanzler (geschäftsführend)' },
  'spd-becker': { role: 'Bundesminister der Verteidigung' },
  'spd-weidner': { role: 'Generalsekretär der SPD' },
  'spd-sommer': {},
  'spd-feld': {},
};

export const SPD_FIGURES_2025: PersonDefinition[] = PEOPLE_2025
  .filter(person => SPD_ROLES[person.id])
  .map(({ wing: _wing, startOffice: _office, ...person }) => {
    void _wing; void _office;
    return { ...person, ...SPD_ROLES[person.id] };
  });

const ROSTERS: Partial<Record<Party, PersonDefinition[]>> = {
  SPD: PEOPLE_2025, CDU: CDU_PEOPLE_2025, GRUNE: GRUNE_PEOPLE_2025, LINKE: LINKE_PEOPLE_2025, AFD: AFD_PEOPLE_2025,
};

/** The player's party's people at the start. */
export function peopleFor(player: Party): PersonDefinition[] {
  return ROSTERS[player] ?? [];
}

/** The other parties' leading figures, for a player of this party (the SPD's own when someone else plays). */
export function figuresFor(player: Party): PersonDefinition[] {
  return player === 'SPD' ? FIGURES_2025 : [...FIGURES_2025.filter(person => person.party !== player), ...SPD_FIGURES_2025];
}

/** Names for the fictional talents of the player's party. */
export function talentPoolFor(player: Party): TalentPool {
  return player === 'SPD' ? TALENT_NAMES_2025 : TALENT_POOLS_2025[player] ?? TALENT_NAMES_2025;
}
