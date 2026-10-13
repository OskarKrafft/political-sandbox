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

import type { PersonDefinition, TalentPool } from '@/lib/types/world';

const spd = (person: Omit<PersonDefinition, 'party' | 'real'>): PersonDefinition => ({ ...person, party: 'SPD', real: true });
const talent = (person: Omit<PersonDefinition, 'party' | 'real'>): PersonDefinition => ({ ...person, party: 'SPD', real: false });

export const PEOPLE_2025: PersonDefinition[] = [
  spd({
    id: 'spd-klingbeil', name: 'Lars Klingbeil', background: 'Parteivorsitzender seit 2021; nach der Wahl auch Vorsitzender der Bundestagsfraktion', wing: 'seeheimer', startOffice: 'group_leader',
    fields: ['aussen_europa_verteidigung', 'wirtschaft_arbeit_finanzen'], skills: { negotiation: 15, media: 13, expertise: 11, organisation: 15 }, potential: 17, ambition: 16, loyalty: 15, popularity: 45,
  }),
  spd({
    id: 'spd-esken', name: 'Saskia Esken', background: 'Parteivorsitzende seit 2019', wing: 'parlamentarische_linke',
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
    id: 'spd-schwesig', name: 'Manuela Schwesig', background: 'Ministerpräsidentin von Mecklenburg-Vorpommern seit 2017',
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 14, media: 13, expertise: 13, organisation: 14 }, potential: 15, ambition: 12, loyalty: 13, popularity: 45,
  }),
  spd({
    id: 'spd-rehlinger', name: 'Anke Rehlinger', background: 'Ministerpräsidentin des Saarlandes seit 2022',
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
