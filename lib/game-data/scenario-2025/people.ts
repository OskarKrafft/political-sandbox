/**
 * The SPD's people at the start of 2025 (data model 2.10, vision pillar 5).
 *
 * Real politicians appear with the office they held when the scenario starts
 * (public record). Everything else about them is a game estimate, not a
 * judgement: abilities (1–20), potential, ambition, loyalty, popularity and
 * the wing they stand close to (set only where that closeness is publicly
 * known). Every value can be adjusted under "Modellwerte". The game invents no
 * scandals or private matters about real people (owner, October 2026); what
 * they do in the game is fiction.
 *
 * The talents at the end are fictional and marked as such.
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
  'spd-klingbeil': { seat: true },
  'spd-esken': { seat: true, followers: 6, convictions: { budget_taxes: 0.05 } },
  'spd-miersch': { seat: true, followers: 14, convictions: { climate_energy: 0.1 } },
  'spd-pistorius': { convictions: { security_defence: 0.15, migration: -0.05 } },
  'spd-heil': { seat: true, convictions: { labour: 0.05 } },
  'spd-karl-lauterbach': { seat: true, convictions: { care_health: 0.05 } },
  'spd-bas': { seat: true, followers: 4 },
  'spd-schneider': { seat: true },
  'spd-hubertz': { seat: true, convictions: { economy_industry: 0.05 } },
  'spd-alabali-radovan': { seat: true, convictions: { migration: 0.1 } },
  'spd-wiese': { seat: true, followers: 12, convictions: { migration: -0.05 } },
  'spd-muetzenich': { seat: true, followers: 12, convictions: { security_defence: -0.2 } },
  'spd-tuermer': { followers: 8, convictions: { budget_taxes: 0.05 } },
  'talent-petersen': { seat: true },
};

const spd = (person: Omit<PersonDefinition, 'party' | 'real'>): PersonDefinition => ({ ...person, party: 'SPD', real: true, ...AGENCY[person.id] });
const talent = (person: Omit<PersonDefinition, 'party' | 'real'>): PersonDefinition => ({ ...person, party: 'SPD', real: false, ...AGENCY[person.id] });

export const PEOPLE_2025: PersonDefinition[] = [
  spd({
    id: 'spd-klingbeil', name: 'Lars Klingbeil', background: 'Parteivorsitzender seit 2021; nach der Wahl auch Vorsitzender der Bundestagsfraktion', wing: 'seeheimer', startOffice: 'group_leader',
    fields: ['aussen_europa_verteidigung', 'wirtschaft_arbeit_finanzen'], skills: { negotiation: 15, media: 13, expertise: 11, organisation: 15 }, potential: 17, ambition: 16, loyalty: 15, popularity: 45,
  }),
  spd({
    id: 'spd-esken', name: 'Saskia Esken', background: 'Parteivorsitzende seit 2019 (gemeinsam mit Lars Klingbeil)', wing: 'parlamentarische_linke', startOffice: 'party_chair',
    fields: ['bildung_zukunft_innovation', 'staat_gesellschaft_recht'], skills: { negotiation: 10, media: 11, expertise: 11, organisation: 12 }, potential: 13, ambition: 12, loyalty: 11, popularity: 30,
  }),
  spd({
    id: 'spd-miersch', name: 'Matthias Miersch', background: 'Generalsekretär seit Oktober 2024', wing: 'parlamentarische_linke', startOffice: 'general_secretary',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 12, expertise: 14, organisation: 13 }, potential: 15, ambition: 12, loyalty: 15, popularity: 30,
  }),
  spd({
    id: 'spd-scholz', name: 'Olaf Scholz', background: 'Bundeskanzler seit 2021, bis zur Wahl eines Nachfolgers geschäftsführend',
    fields: ['wirtschaft_arbeit_finanzen', 'aussen_europa_verteidigung'], skills: { negotiation: 14, media: 8, expertise: 16, organisation: 12 }, potential: 16, ambition: 8, loyalty: 14, popularity: 30,
  }),
  spd({
    id: 'spd-pistorius', name: 'Boris Pistorius', background: 'Bundesminister der Verteidigung seit 2023', startOffice: 'minister:Verteidigung',
    fields: ['aussen_europa_verteidigung', 'staat_gesellschaft_recht'], skills: { negotiation: 13, media: 15, expertise: 15, organisation: 12 }, potential: 16, ambition: 11, loyalty: 15, popularity: 75,
  }),
  spd({
    id: 'spd-heil', name: 'Hubertus Heil', background: 'Bundesminister für Arbeit und Soziales seit 2018', startOffice: 'minister:Arbeit & Soziales',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 14, media: 13, expertise: 15, organisation: 13 }, potential: 16, ambition: 12, loyalty: 15, popularity: 45,
  }),
  spd({
    id: 'spd-kukies', name: 'Jörg Kukies', background: 'Bundesminister der Finanzen seit November 2024', startOffice: 'minister:Finanzen',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 14, media: 8, expertise: 17, organisation: 10 }, potential: 17, ambition: 9, loyalty: 14, popularity: 20,
  }),
  spd({
    id: 'spd-faeser', name: 'Nancy Faeser', background: 'Bundesministerin des Innern seit 2021', startOffice: 'minister:Inneres',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 12, media: 10, expertise: 13, organisation: 12 }, potential: 14, ambition: 11, loyalty: 14, popularity: 30,
  }),
  spd({
    id: 'spd-karl-lauterbach', name: 'Karl Lauterbach', background: 'Bundesminister für Gesundheit seit 2021', startOffice: 'minister:Gesundheit',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 10, media: 14, expertise: 16, organisation: 9 }, potential: 16, ambition: 10, loyalty: 12, popularity: 40,
  }),
  spd({
    id: 'spd-schulze', name: 'Svenja Schulze', background: 'Bundesministerin für wirtschaftliche Zusammenarbeit und Entwicklung seit 2021', startOffice: 'minister:Entwicklung',
    fields: ['aussen_europa_verteidigung', 'klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 10, expertise: 14, organisation: 13 }, potential: 14, ambition: 10, loyalty: 15, popularity: 30,
  }),
  spd({
    id: 'spd-geywitz', name: 'Klara Geywitz', background: 'Bundesministerin für Wohnen, Stadtentwicklung und Bauwesen seit 2021', startOffice: 'minister:Wohnen',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 12, media: 9, expertise: 14, organisation: 12 }, potential: 14, ambition: 9, loyalty: 15, popularity: 25,
  }),
  spd({
    id: 'spd-bas', name: 'Bärbel Bas', background: 'Präsidentin des Deutschen Bundestages seit 2021',
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 13, media: 12, expertise: 13, organisation: 14 }, potential: 15, ambition: 12, loyalty: 15, popularity: 40,
  }),
  spd({
    id: 'spd-schwesig', name: 'Manuela Schwesig', background: 'Ministerpräsidentin von Mecklenburg-Vorpommern seit 2017', role: 'Ministerpräsidentin von Mecklenburg-Vorpommern',
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 14, media: 13, expertise: 13, organisation: 14 }, potential: 15, ambition: 12, loyalty: 13, popularity: 45,
  }),
  spd({
    id: 'spd-rehlinger', name: 'Anke Rehlinger', background: 'Ministerpräsidentin des Saarlandes seit 2022', role: 'Ministerpräsidentin des Saarlandes',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 13, media: 12, expertise: 12, organisation: 13 }, potential: 15, ambition: 11, loyalty: 14, popularity: 35,
  }),
  spd({
    id: 'spd-hubig', name: 'Stefanie Hubig', background: 'Ministerin für Bildung in Rheinland-Pfalz seit 2016; Juristin',
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 12, media: 10, expertise: 14, organisation: 12 }, potential: 15, ambition: 9, loyalty: 15, popularity: 20,
  }),
  spd({
    id: 'spd-schneider', name: 'Carsten Schneider', background: 'Staatsminister und Beauftragter der Bundesregierung für Ostdeutschland seit 2021',
    fields: ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 11, expertise: 12, organisation: 13 }, potential: 14, ambition: 11, loyalty: 14, popularity: 25,
  }),
  spd({
    id: 'spd-hubertz', name: 'Verena Hubertz', background: 'Bundestagsabgeordnete seit 2021, zuvor Unternehmensgründerin',
    fields: ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur'], skills: { negotiation: 12, media: 12, expertise: 11, organisation: 12 }, potential: 16, ambition: 13, loyalty: 13, popularity: 15,
  }),
  spd({
    id: 'spd-alabali-radovan', name: 'Reem Alabali-Radovan', background: 'Staatsministerin und Beauftragte für Migration, Flüchtlinge und Integration seit 2021',
    fields: ['staat_gesellschaft_recht', 'aussen_europa_verteidigung'], skills: { negotiation: 12, media: 11, expertise: 12, organisation: 11 }, potential: 15, ambition: 11, loyalty: 14, popularity: 20,
  }),
  spd({
    id: 'spd-wiese', name: 'Dirk Wiese', background: 'Stellvertretender Fraktionsvorsitzender; einer der Sprecher des Seeheimer Kreises', wing: 'seeheimer',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 13, media: 11, expertise: 11, organisation: 13 }, potential: 14, ambition: 12, loyalty: 13, popularity: 15,
  }),
  spd({
    id: 'spd-muetzenich', name: 'Rolf Mützenich', background: 'Vorsitzender der Bundestagsfraktion 2019 bis Februar 2025', wing: 'parlamentarische_linke',
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 14, media: 10, expertise: 14, organisation: 14 }, potential: 14, ambition: 8, loyalty: 14, popularity: 30,
  }),
  spd({
    id: 'spd-tuermer', name: 'Philipp Türmer', background: 'Bundesvorsitzender der Jusos seit 2023', wing: 'jusos',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 10, media: 12, expertise: 9, organisation: 12 }, potential: 16, ambition: 14, loyalty: 10, popularity: 10,
  }),
  // Fictional talents: young, untested, with room to grow.
  talent({
    id: 'talent-hartwig', name: 'Lena Hartwig', background: 'Landtagsabgeordnete in Niedersachsen (fiktiv)', wing: 'jusos',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 7, media: 10, expertise: 8, organisation: 8 }, potential: 18, ambition: 15, loyalty: 11, popularity: 8,
  }),
  talent({
    id: 'talent-demir', name: 'Aylin Demir', background: 'Kommunalpolitikerin aus dem Ruhrgebiet (fiktiv)', wing: 'parlamentarische_linke',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 8, media: 8, expertise: 8, organisation: 11 }, potential: 17, ambition: 13, loyalty: 13, popularity: 6,
  }),
  talent({
    id: 'talent-petersen', name: 'Jonas Petersen', background: 'Bundestagsabgeordneter seit 2025 (fiktiv)', wing: 'seeheimer',
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 9, media: 7, expertise: 9, organisation: 8 }, potential: 16, ambition: 12, loyalty: 14, popularity: 5,
  }),
  talent({
    id: 'talent-kraemer', name: 'Tobias Krämer', background: 'Staatssekretär in einem Landesministerium (fiktiv)',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 8, media: 6, expertise: 11, organisation: 9 }, potential: 17, ambition: 10, loyalty: 15, popularity: 4,
  }),
  talent({
    id: 'talent-schulte', name: 'Mira Schulte', background: 'Bürgermeisterin einer Mittelstadt (fiktiv)',
    fields: ['bildung_zukunft_innovation'], skills: { negotiation: 9, media: 10, expertise: 8, organisation: 10 }, potential: 17, ambition: 14, loyalty: 12, popularity: 7,
  }),
  talent({
    id: 'talent-yildiz', name: 'Deniz Yıldız', background: 'Gewerkschaftssekretär (fiktiv)', wing: 'parlamentarische_linke',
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
  figure('CDU', { id: 'cdu-merz', name: 'Friedrich Merz', background: 'CDU-Vorsitzender seit 2022, Kanzlerkandidat der Union 2025', role: 'Vorsitzender der CDU', leads: true, seat: true, ambition: 15, loyalty: 14, popularity: 35 }),
  figure('CDU', { id: 'csu-soeder', name: 'Markus Söder', background: 'CSU-Vorsitzender seit 2019, Ministerpräsident von Bayern seit 2018', role: 'Vorsitzender der CSU', followers: 20, ambition: 16, loyalty: 11, popularity: 45, convictions: { migration: -0.1 } }),
  figure('CDU', { id: 'cdu-spahn', name: 'Jens Spahn', background: 'Stellvertretender Vorsitzender der Unionsfraktion', role: 'Stellvertretender Fraktionsvorsitzender', seat: true, followers: 8, ambition: 15, loyalty: 12, popularity: 20, convictions: { migration: -0.05, budget_taxes: -0.05 } }),
  figure('CDU', { id: 'cdu-linnemann', name: 'Carsten Linnemann', background: 'Generalsekretär der CDU seit 2023', role: 'Generalsekretär der CDU', seat: true, ambition: 12, loyalty: 14, popularity: 15, convictions: { labour: -0.05, budget_taxes: -0.05 } }),
  figure('CDU', { id: 'csu-dobrindt', name: 'Alexander Dobrindt', background: 'Vorsitzender der CSU-Landesgruppe im Bundestag', role: 'Chef der CSU-Landesgruppe', seat: true, followers: 20, ambition: 12, loyalty: 14, popularity: 20, convictions: { migration: -0.1 } }),
  figure('CDU', { id: 'cdu-wuest', name: 'Hendrik Wüst', background: 'Ministerpräsident von Nordrhein-Westfalen seit 2021', role: 'Ministerpräsident von Nordrhein-Westfalen', ambition: 14, loyalty: 13, popularity: 40 }),
  figure('CDU', { id: 'cdu-guenther', name: 'Daniel Günther', background: 'Ministerpräsident von Schleswig-Holstein seit 2017', role: 'Ministerpräsident von Schleswig-Holstein', ambition: 11, loyalty: 13, popularity: 35, convictions: { migration: 0.1, democracy_society: 0.05 } }),
  figure('GRUNE', { id: 'gruene-brantner', name: 'Franziska Brantner', background: 'Bundesvorsitzende von Bündnis 90/Die Grünen seit 2024', role: 'Bundesvorsitzende der Grünen', leads: true, seat: true, ambition: 13, loyalty: 14, popularity: 15 }),
  figure('GRUNE', { id: 'gruene-banaszak', name: 'Felix Banaszak', background: 'Bundesvorsitzender von Bündnis 90/Die Grünen seit 2024', role: 'Bundesvorsitzender der Grünen', seat: true, followers: 6, ambition: 13, loyalty: 14, popularity: 15, convictions: { labour: 0.05, pensions_social: 0.05 } }),
  figure('GRUNE', { id: 'gruene-droege', name: 'Katharina Dröge', background: 'Vorsitzende der Grünen-Bundestagsfraktion seit 2021', role: 'Fraktionsvorsitzende der Grünen', seat: true, ambition: 12, loyalty: 14, popularity: 15 }),
  figure('LINKE', { id: 'linke-schwerdtner', name: 'Ines Schwerdtner', background: 'Vorsitzende der Partei Die Linke seit 2024', role: 'Vorsitzende der Linken', leads: true, seat: true, ambition: 12, loyalty: 14, popularity: 15 }),
  figure('LINKE', { id: 'linke-van-aken', name: 'Jan van Aken', background: 'Vorsitzender der Partei Die Linke seit 2024', role: 'Vorsitzender der Linken', seat: true, ambition: 11, loyalty: 14, popularity: 20, convictions: { security_defence: -0.1 } }),
  figure('LINKE', { id: 'linke-reichinnek', name: 'Heidi Reichinnek', background: 'Spitzenkandidatin der Linken 2025', role: 'Spitzenkandidatin der Linken', seat: true, followers: 6, ambition: 14, loyalty: 13, popularity: 30 }),
  figure('AFD', { id: 'afd-weidel', name: 'Alice Weidel', background: 'Bundessprecherin der AfD seit 2022, Kanzlerkandidatin 2025', role: 'Bundessprecherin der AfD', leads: true, seat: true, ambition: 15, loyalty: 13, popularity: 25 }),
  figure('AFD', { id: 'afd-chrupalla', name: 'Tino Chrupalla', background: 'Bundessprecher der AfD seit 2019', role: 'Bundessprecher der AfD', seat: true, ambition: 12, loyalty: 13, popularity: 15 }),
  figure('BSW', { id: 'bsw-wagenknecht', name: 'Sahra Wagenknecht', background: 'Gründerin und Vorsitzende des BSW seit 2024', role: 'Vorsitzende des BSW', leads: true, ambition: 15, loyalty: 13, popularity: 30 }),
];

/**
 * The SPD's leading people as figures when the player leads another party
 * (Level 5): their roles at the start, the same estimates as in the SPD's
 * roster, without a wing (the SPD's wings are actors only when it is the
 * player's party).
 */
const SPD_ROLES: Record<string, Pick<PersonDefinition, 'role' | 'leads'>> = {
  'spd-klingbeil': { role: 'Vorsitzender der SPD und der SPD-Bundestagsfraktion', leads: true },
  'spd-esken': { role: 'Vorsitzende der SPD' },
  'spd-scholz': { role: 'Bundeskanzler (geschäftsführend)' },
  'spd-pistorius': { role: 'Bundesminister der Verteidigung' },
  'spd-miersch': { role: 'Generalsekretär der SPD' },
  'spd-schwesig': {},
  'spd-rehlinger': {},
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
