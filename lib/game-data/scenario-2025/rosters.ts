/**
 * The people of the CDU/CSU, the Greens, the Linke and the AfD at the start
 * of 2025, for a player who leads one of them (Level 5, owner, October 27:
 * "Yes, all Bundestag parties"). The same rules as for the SPD's people
 * (`people.ts`): roles are public record at the scenario's start (23 February
 * 2025); abilities, potential, ambition, loyalty, popularity, followers and
 * convictions are game estimates from public profiles, adjustable under
 * "Modellwerte"; a wing is set only where the closeness is publicly known.
 * The game invents no scandals or private matters about real people; what
 * they do in the game is fiction. Seats are set only where the 2025 mandate
 * is certain. Persons who later held other offices appear as they were at
 * the start, not as they became.
 *
 * The talents at the end of each roster are fictional and marked as such.
 */

import type { Party } from '@/lib/types/enums';
import type { PersonDefinition, TalentPool } from '@/lib/types/world';

type Entry = Omit<PersonDefinition, 'party' | 'real'>;

const real = (party: Party) => (person: Entry): PersonDefinition => ({ ...person, party, real: true });
const fictional = (party: Party) => (person: Entry): PersonDefinition => ({ ...person, party, real: false });

const cdu = real('CDU');
const cduTalent = fictional('CDU');

export const CDU_PEOPLE_2025: PersonDefinition[] = [
  cdu({
    id: 'cdu-merz', name: 'Friedrich Merz', background: 'Vorsitzender der CDU und der CDU/CSU-Bundestagsfraktion seit 2022; Kanzlerkandidat der Union 2025', startOffice: 'party_chair', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'aussen_europa_verteidigung'], skills: { negotiation: 13, media: 11, expertise: 14, organisation: 13 }, potential: 15, ambition: 18, loyalty: 14, popularity: 35,
  }),
  cdu({
    id: 'cdu-linnemann', name: 'Carsten Linnemann', background: 'Generalsekretär der CDU seit 2023; Bundesvorsitzender der Mittelstands- und Wirtschaftsunion 2013–2021', wing: 'wirtschaftsfluegel', startOffice: 'general_secretary', seat: true,
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 12, media: 13, expertise: 13, organisation: 14 }, potential: 15, ambition: 13, loyalty: 15, popularity: 15,
  }),
  cdu({
    id: 'cdu-spahn', name: 'Jens Spahn', background: 'Stellvertretender Vorsitzender der Unionsfraktion (Wirtschaft, Klimaschutz, Energie); Bundesminister für Gesundheit 2018–2021', seat: true, followers: 8,
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 13, media: 13, expertise: 13, organisation: 13 }, potential: 15, ambition: 16, loyalty: 12, popularity: 20,
    convictions: { migration: -0.05, budget_taxes: -0.05 },
  }),
  cdu({
    id: 'csu-dobrindt', name: 'Alexander Dobrindt', background: 'Vorsitzender der CSU-Landesgruppe im Bundestag seit 2017; Bundesminister für Verkehr 2013–2017', wing: 'csu', seat: true, followers: 20,
    fields: ['staat_gesellschaft_recht', 'klima_umwelt_infrastruktur'], skills: { negotiation: 14, media: 12, expertise: 12, organisation: 14 }, potential: 14, ambition: 13, loyalty: 14, popularity: 20,
  }),
  cdu({
    id: 'csu-soeder', name: 'Markus Söder', background: 'Vorsitzender der CSU seit 2019, Ministerpräsident von Bayern seit 2018', role: 'Ministerpräsident von Bayern', wing: 'csu', followers: 20,
    fields: ['staat_gesellschaft_recht', 'wirtschaft_arbeit_finanzen'], skills: { negotiation: 13, media: 16, expertise: 11, organisation: 14 }, potential: 15, ambition: 17, loyalty: 10, popularity: 45,
  }),
  cdu({
    id: 'cdu-frei', name: 'Thorsten Frei', background: 'Erster Parlamentarischer Geschäftsführer der Unionsfraktion seit 2021', seat: true,
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 14, media: 10, expertise: 13, organisation: 15 }, potential: 14, ambition: 11, loyalty: 16, popularity: 10,
  }),
  cdu({
    id: 'cdu-wadephul', name: 'Johann Wadephul', background: 'Stellvertretender Vorsitzender der Unionsfraktion (Außen-, Sicherheits- und Europapolitik)', seat: true,
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 13, media: 10, expertise: 15, organisation: 12 }, potential: 14, ambition: 11, loyalty: 15, popularity: 10,
  }),
  cdu({
    id: 'cdu-kloeckner', name: 'Julia Klöckner', background: 'Wirtschaftspolitische Sprecherin der Unionsfraktion; Bundesministerin für Ernährung und Landwirtschaft 2018–2021', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur'], skills: { negotiation: 12, media: 13, expertise: 11, organisation: 12 }, potential: 13, ambition: 13, loyalty: 13, popularity: 20,
  }),
  cdu({
    id: 'cdu-middelberg', name: 'Mathias Middelberg', background: 'Stellvertretender Vorsitzender der Unionsfraktion (Haushalt, Finanzen)', seat: true,
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 12, media: 9, expertise: 15, organisation: 12 }, potential: 13, ambition: 10, loyalty: 15, popularity: 5,
  }),
  cdu({
    id: 'csu-baer', name: 'Dorothee Bär', background: 'Stellvertretende Vorsitzende der CSU und der Unionsfraktion (Bildung, Forschung, Familie)', wing: 'csu', seat: true,
    fields: ['bildung_zukunft_innovation'], skills: { negotiation: 11, media: 13, expertise: 11, organisation: 12 }, potential: 13, ambition: 12, loyalty: 14, popularity: 12,
  }),
  cdu({
    id: 'cdu-prien', name: 'Karin Prien', background: 'Ministerin für Allgemeine und Berufliche Bildung in Schleswig-Holstein seit 2017; stellvertretende Vorsitzende der CDU',
    fields: ['bildung_zukunft_innovation', 'staat_gesellschaft_recht'], skills: { negotiation: 12, media: 12, expertise: 14, organisation: 12 }, potential: 14, ambition: 11, loyalty: 14, popularity: 15,
    convictions: { migration: 0.05, democracy_society: 0.05 },
  }),
  cdu({
    id: 'cdu-jung', name: 'Andreas Jung', background: 'Stellvertretender Vorsitzender der CDU; klima- und energiepolitischer Sprecher der Unionsfraktion', seat: true,
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 12, media: 10, expertise: 14, organisation: 12 }, potential: 13, ambition: 10, loyalty: 15, popularity: 5,
    convictions: { climate_energy: 0.1 },
  }),
  cdu({
    id: 'cdu-breher', name: 'Silvia Breher', background: 'Stellvertretende Vorsitzende der CDU; familienpolitische Sprecherin der Unionsfraktion', seat: true,
    fields: ['bildung_zukunft_innovation', 'staat_gesellschaft_recht'], skills: { negotiation: 11, media: 11, expertise: 12, organisation: 12 }, potential: 13, ambition: 10, loyalty: 15, popularity: 5,
  }),
  cdu({
    id: 'cdu-kiesewetter', name: 'Roderich Kiesewetter', background: 'Obmann der Unionsfraktion im Auswärtigen Ausschuss; Oberst a. D.', seat: true,
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 10, media: 13, expertise: 14, organisation: 9 }, potential: 12, ambition: 10, loyalty: 10, popularity: 15,
    convictions: { security_defence: 0.1 },
  }),
  cdu({
    id: 'cdu-connemann', name: 'Gitta Connemann', background: 'Bundesvorsitzende der Mittelstands- und Wirtschaftsunion (MIT) seit 2021', wing: 'wirtschaftsfluegel', seat: true, followers: 10,
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 12, media: 11, expertise: 12, organisation: 13 }, potential: 13, ambition: 11, loyalty: 13, popularity: 8,
  }),
  cdu({
    id: 'cdu-radtke', name: 'Dennis Radtke', background: 'Bundesvorsitzender der Christlich-Demokratischen Arbeitnehmerschaft (CDA) seit 2024; Mitglied des Europäischen Parlaments', wing: 'cda',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 11, media: 12, expertise: 11, organisation: 11 }, potential: 14, ambition: 11, loyalty: 12, popularity: 5,
  }),
  cdu({
    id: 'cdu-winkel', name: 'Johannes Winkel', background: 'Bundesvorsitzender der Jungen Union seit 2022', wing: 'junge_union',
    fields: ['wirtschaft_arbeit_finanzen', 'bildung_zukunft_innovation'], skills: { negotiation: 9, media: 12, expertise: 9, organisation: 12 }, potential: 16, ambition: 15, loyalty: 11, popularity: 6,
  }),
  cdu({
    id: 'cdu-wuest', name: 'Hendrik Wüst', background: 'Ministerpräsident von Nordrhein-Westfalen seit 2021', role: 'Ministerpräsident von Nordrhein-Westfalen',
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 14, media: 15, expertise: 12, organisation: 14 }, potential: 16, ambition: 15, loyalty: 13, popularity: 40,
  }),
  cdu({
    id: 'cdu-guenther', name: 'Daniel Günther', background: 'Ministerpräsident von Schleswig-Holstein seit 2017', role: 'Ministerpräsident von Schleswig-Holstein',
    fields: ['staat_gesellschaft_recht', 'klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 14, expertise: 12, organisation: 13 }, potential: 14, ambition: 11, loyalty: 13, popularity: 35,
    convictions: { migration: 0.1, democracy_society: 0.05 },
  }),
  cduTalent({
    id: 'talent-cdu-brandt', name: 'Lea Brandt', background: 'Kreisvorsitzende der Jungen Union (fiktiv)', wing: 'junge_union',
    fields: ['bildung_zukunft_innovation'], skills: { negotiation: 7, media: 10, expertise: 8, organisation: 9 }, potential: 17, ambition: 14, loyalty: 12, popularity: 6,
  }),
  cduTalent({
    id: 'talent-cdu-hagemann', name: 'Konstantin Hagemann', background: 'Unternehmer und Kommunalpolitiker (fiktiv)', wing: 'wirtschaftsfluegel',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 9, media: 8, expertise: 10, organisation: 9 }, potential: 16, ambition: 12, loyalty: 13, popularity: 4,
  }),
  cduTalent({
    id: 'talent-cdu-wessels', name: 'Miriam Wessels', background: 'Betriebsrätin in der Metallindustrie (fiktiv)', wing: 'cda',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 10, media: 8, expertise: 9, organisation: 10 }, potential: 16, ambition: 11, loyalty: 14, popularity: 4,
  }),
  cduTalent({
    id: 'talent-cdu-auer', name: 'Florian Auer', background: 'Landrat in Bayern (fiktiv)', wing: 'csu',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 9, media: 9, expertise: 9, organisation: 11 }, potential: 16, ambition: 13, loyalty: 13, popularity: 5,
  }),
];

const gruene = real('GRUNE');
const grueneTalent = fictional('GRUNE');

export const GRUNE_PEOPLE_2025: PersonDefinition[] = [
  gruene({
    id: 'gruene-brantner', name: 'Franziska Brantner', background: 'Bundesvorsitzende seit November 2024; zuvor Parlamentarische Staatssekretärin im Wirtschaftsministerium', wing: 'realos', startOffice: 'party_chair', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'aussen_europa_verteidigung'], skills: { negotiation: 13, media: 11, expertise: 13, organisation: 13 }, potential: 15, ambition: 13, loyalty: 14, popularity: 15,
  }),
  gruene({
    id: 'gruene-banaszak', name: 'Felix Banaszak', background: 'Bundesvorsitzender seit November 2024', wing: 'gruene_parteilinke', seat: true, followers: 6,
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 12, media: 13, expertise: 10, organisation: 12 }, potential: 15, ambition: 13, loyalty: 14, popularity: 15,
  }),
  gruene({
    id: 'gruene-habeck', name: 'Robert Habeck', background: 'Vizekanzler und Bundesminister für Wirtschaft und Klimaschutz seit 2021; Kanzlerkandidat 2025', wing: 'realos', startOffice: 'minister:Wirtschaft', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 15, expertise: 13, organisation: 11 }, potential: 16, ambition: 12, loyalty: 13, popularity: 40,
  }),
  gruene({
    id: 'gruene-baerbock', name: 'Annalena Baerbock', background: 'Bundesministerin des Auswärtigen seit 2021', wing: 'realos', startOffice: 'minister:Auswärtiges', seat: true,
    fields: ['aussen_europa_verteidigung', 'klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 13, expertise: 13, organisation: 12 }, potential: 15, ambition: 15, loyalty: 13, popularity: 35,
    convictions: { security_defence: 0.05 },
  }),
  gruene({
    id: 'gruene-oezdemir', name: 'Cem Özdemir', background: 'Bundesminister für Ernährung und Landwirtschaft seit 2021, seit November 2024 auch für Bildung und Forschung; Spitzenkandidat für die Landtagswahl 2026 in Baden-Württemberg', role: 'Spitzenkandidat für die Landtagswahl in Baden-Württemberg', wing: 'realos', startOffice: 'minister:Landwirtschaft',
    fields: ['klima_umwelt_infrastruktur', 'bildung_zukunft_innovation', 'staat_gesellschaft_recht'], skills: { negotiation: 13, media: 15, expertise: 12, organisation: 12 }, potential: 14, ambition: 13, loyalty: 12, popularity: 45,
    convictions: { migration: -0.1 },
  }),
  gruene({
    id: 'gruene-lemke', name: 'Steffi Lemke', background: 'Bundesministerin für Umwelt, Naturschutz und nukleare Sicherheit seit 2021', startOffice: 'minister:Umwelt',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 11, media: 9, expertise: 14, organisation: 12 }, potential: 13, ambition: 9, loyalty: 15, popularity: 15,
  }),
  gruene({
    id: 'gruene-droege', name: 'Katharina Dröge', background: 'Vorsitzende der Bundestagsfraktion seit 2021', wing: 'gruene_parteilinke', startOffice: 'group_leader', seat: true,
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 13, media: 12, expertise: 13, organisation: 13 }, potential: 14, ambition: 12, loyalty: 14, popularity: 15,
  }),
  gruene({
    id: 'gruene-hasselmann', name: 'Britta Haßelmann', background: 'Vorsitzende der Bundestagsfraktion seit 2021', wing: 'realos', seat: true,
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 14, media: 11, expertise: 12, organisation: 14 }, potential: 13, ambition: 11, loyalty: 15, popularity: 10,
  }),
  gruene({
    id: 'gruene-edalatian', name: 'Pegah Edalatian', background: 'Politische Bundesgeschäftsführerin seit November 2024', startOffice: 'general_secretary',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 11, media: 10, expertise: 10, organisation: 13 }, potential: 14, ambition: 11, loyalty: 14, popularity: 3,
  }),
  gruene({
    id: 'gruene-lang', name: 'Ricarda Lang', background: 'Bundesvorsitzende 2022 bis November 2024', wing: 'gruene_parteilinke', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 11, media: 13, expertise: 11, organisation: 11 }, potential: 15, ambition: 12, loyalty: 13, popularity: 15,
  }),
  gruene({
    id: 'gruene-nouripour', name: 'Omid Nouripour', background: 'Bundesvorsitzender 2022 bis November 2024', wing: 'realos', seat: true,
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 12, media: 12, expertise: 12, organisation: 11 }, potential: 13, ambition: 11, loyalty: 13, popularity: 12,
  }),
  gruene({
    id: 'gruene-hofreiter', name: 'Anton Hofreiter', background: 'Vorsitzender des Europaausschusses des Bundestages seit 2021; Fraktionsvorsitzender 2013–2021', wing: 'gruene_parteilinke', seat: true,
    fields: ['aussen_europa_verteidigung', 'klima_umwelt_infrastruktur'], skills: { negotiation: 11, media: 12, expertise: 13, organisation: 11 }, potential: 12, ambition: 11, loyalty: 11, popularity: 15,
    convictions: { security_defence: 0.3 },
  }),
  gruene({
    id: 'gruene-mihalic', name: 'Irene Mihalic', background: 'Erste Parlamentarische Geschäftsführerin der Bundestagsfraktion seit 2021; Polizeibeamtin', wing: 'realos', seat: true,
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 12, media: 11, expertise: 13, organisation: 13 }, potential: 13, ambition: 10, loyalty: 15, popularity: 4,
  }),
  gruene({
    id: 'gruene-von-notz', name: 'Konstantin von Notz', background: 'Stellvertretender Vorsitzender der Bundestagsfraktion (Innen, Recht, Digitales)', seat: true,
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 12, media: 11, expertise: 14, organisation: 11 }, potential: 13, ambition: 10, loyalty: 14, popularity: 5,
  }),
  gruene({
    id: 'gruene-kretschmann', name: 'Winfried Kretschmann', background: 'Ministerpräsident von Baden-Württemberg seit 2011; tritt 2026 nicht wieder an', role: 'Ministerpräsident von Baden-Württemberg', wing: 'realos',
    fields: ['staat_gesellschaft_recht', 'wirtschaft_arbeit_finanzen'], skills: { negotiation: 14, media: 13, expertise: 13, organisation: 13 }, potential: 13, ambition: 6, loyalty: 12, popularity: 56,
    convictions: { migration: -0.15, economy_industry: -0.05 },
  }),
  gruene({
    id: 'gruene-nietzard', name: 'Jette Nietzard', background: 'Bundessprecherin der Grünen Jugend seit Oktober 2024', wing: 'gruene_jugend',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 8, media: 11, expertise: 8, organisation: 10 }, potential: 15, ambition: 13, loyalty: 9, popularity: 4,
  }),
  grueneTalent({
    id: 'talent-gruene-lindqvist', name: 'Nora Lindqvist', background: 'Stadträtin und Klimaaktivistin (fiktiv)', wing: 'gruene_jugend',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 7, media: 11, expertise: 8, organisation: 8 }, potential: 18, ambition: 15, loyalty: 11, popularity: 7,
  }),
  grueneTalent({
    id: 'talent-gruene-albrecht', name: 'Moritz Albrecht', background: 'Energieökonom in einer Landesverwaltung (fiktiv)', wing: 'realos',
    fields: ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur'], skills: { negotiation: 8, media: 7, expertise: 12, organisation: 9 }, potential: 17, ambition: 11, loyalty: 14, popularity: 3,
  }),
  grueneTalent({
    id: 'talent-gruene-bayer', name: 'Selin Bayer', background: 'Anwältin für Asyl- und Aufenthaltsrecht (fiktiv)', wing: 'gruene_parteilinke',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 9, media: 9, expertise: 10, organisation: 8 }, potential: 16, ambition: 12, loyalty: 13, popularity: 4,
  }),
  grueneTalent({
    id: 'talent-gruene-haas', name: 'Jakob Haas', background: 'Bürgermeister einer Kleinstadt (fiktiv)',
    fields: ['bildung_zukunft_innovation'], skills: { negotiation: 10, media: 9, expertise: 8, organisation: 10 }, potential: 16, ambition: 12, loyalty: 13, popularity: 5,
  }),
];

const linke = real('LINKE');
const linkeTalent = fictional('LINKE');

export const LINKE_PEOPLE_2025: PersonDefinition[] = [
  linke({
    id: 'linke-schwerdtner', name: 'Ines Schwerdtner', background: 'Vorsitzende der Partei Die Linke seit Oktober 2024', startOffice: 'party_chair', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 12, media: 13, expertise: 11, organisation: 13 }, potential: 15, ambition: 12, loyalty: 14, popularity: 15,
  }),
  linke({
    id: 'linke-van-aken', name: 'Jan van Aken', background: 'Vorsitzender der Partei Die Linke seit Oktober 2024', seat: true,
    fields: ['aussen_europa_verteidigung', 'staat_gesellschaft_recht'], skills: { negotiation: 12, media: 14, expertise: 12, organisation: 11 }, potential: 13, ambition: 10, loyalty: 14, popularity: 20,
    convictions: { security_defence: -0.1 },
  }),
  linke({
    id: 'linke-reichinnek', name: 'Heidi Reichinnek', background: 'Vorsitzende der Gruppe Die Linke im Bundestag seit Februar 2024 (mit Sören Pellmann); Spitzenkandidatin 2025', startOffice: 'group_leader', seat: true, followers: 6,
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 12, media: 16, expertise: 11, organisation: 12 }, potential: 17, ambition: 14, loyalty: 13, popularity: 30,
  }),
  linke({
    id: 'linke-pellmann', name: 'Sören Pellmann', background: 'Vorsitzender der Gruppe Die Linke im Bundestag seit Februar 2024 (mit Heidi Reichinnek)', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 11, media: 10, expertise: 11, organisation: 12 }, potential: 12, ambition: 10, loyalty: 13, popularity: 8,
  }),
  linke({
    id: 'linke-ehling', name: 'Janis Ehling', background: 'Bundesgeschäftsführer der Partei seit 2022', startOffice: 'general_secretary',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 11, media: 9, expertise: 10, organisation: 14 }, potential: 13, ambition: 9, loyalty: 15, popularity: 2,
  }),
  linke({
    id: 'linke-gysi', name: 'Gregor Gysi', background: 'Bundestagsabgeordneter; Fraktionsvorsitzender 2005–2015', wing: 'reformer', seat: true,
    fields: ['staat_gesellschaft_recht', 'aussen_europa_verteidigung'], skills: { negotiation: 14, media: 16, expertise: 13, organisation: 10 }, potential: 14, ambition: 7, loyalty: 12, popularity: 40,
  }),
  linke({
    id: 'linke-ramelow', name: 'Bodo Ramelow', background: 'Ministerpräsident von Thüringen 2014–2024 (mit kurzer Unterbrechung 2020); 2025 in den Bundestag gewählt', wing: 'reformer', seat: true,
    fields: ['staat_gesellschaft_recht', 'wirtschaft_arbeit_finanzen'], skills: { negotiation: 14, media: 13, expertise: 13, organisation: 13 }, potential: 14, ambition: 9, loyalty: 12, popularity: 45,
  }),
  linke({
    id: 'linke-bartsch', name: 'Dietmar Bartsch', background: 'Fraktionsvorsitzender 2015–2023', wing: 'reformer',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 13, media: 12, expertise: 13, organisation: 13 }, potential: 13, ambition: 8, loyalty: 12, popularity: 20,
  }),
  linke({
    id: 'linke-wissler', name: 'Janine Wissler', background: 'Parteivorsitzende 2021–2024', wing: 'bewegungslinke',
    fields: ['klima_umwelt_infrastruktur', 'wirtschaft_arbeit_finanzen'], skills: { negotiation: 11, media: 12, expertise: 11, organisation: 11 }, potential: 12, ambition: 9, loyalty: 13, popularity: 8,
  }),
  linkeTalent({
    id: 'talent-linke-koenig', name: 'Paula König', background: 'Organizerin in einer Mieterinitiative (fiktiv)', wing: 'bewegungslinke',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 8, media: 10, expertise: 8, organisation: 11 }, potential: 18, ambition: 13, loyalty: 13, popularity: 6,
  }),
  linkeTalent({
    id: 'talent-linke-mertens', name: 'Erik Mertens', background: 'Sozialdezernent einer ostdeutschen Stadt (fiktiv)', wing: 'reformer',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 10, media: 8, expertise: 11, organisation: 10 }, potential: 16, ambition: 11, loyalty: 14, popularity: 4,
  }),
  linkeTalent({
    id: 'talent-linke-sahin', name: 'Leyla Şahin', background: 'Krankenpflegerin und Gewerkschafterin (fiktiv)',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 9, media: 10, expertise: 9, organisation: 9 }, potential: 17, ambition: 12, loyalty: 13, popularity: 5,
  }),
  linkeTalent({
    id: 'talent-linke-ruhland', name: 'Tim Ruhland', background: 'Studierendenvertreter aus der Linksjugend (fiktiv)', wing: 'linksjugend',
    fields: ['bildung_zukunft_innovation'], skills: { negotiation: 7, media: 11, expertise: 7, organisation: 9 }, potential: 17, ambition: 14, loyalty: 10, popularity: 5,
  }),
];

const afd = real('AFD');
const afdTalent = fictional('AFD');

export const AFD_PEOPLE_2025: PersonDefinition[] = [
  afd({
    id: 'afd-weidel', name: 'Alice Weidel', background: 'Bundessprecherin der AfD seit 2022, Vorsitzende der Bundestagsfraktion seit 2017; Kanzlerkandidatin 2025', startOffice: 'party_chair', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'aussen_europa_verteidigung'], skills: { negotiation: 12, media: 14, expertise: 12, organisation: 12 }, potential: 14, ambition: 16, loyalty: 13, popularity: 25,
  }),
  afd({
    id: 'afd-chrupalla', name: 'Tino Chrupalla', background: 'Bundessprecher der AfD seit 2019, Vorsitzender der Bundestagsfraktion seit 2021', startOffice: 'group_leader', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'aussen_europa_verteidigung'], skills: { negotiation: 11, media: 10, expertise: 9, organisation: 12 }, potential: 12, ambition: 12, loyalty: 13, popularity: 15,
  }),
  afd({
    id: 'afd-hoecke', name: 'Björn Höcke', background: 'Landes- und Fraktionsvorsitzender der AfD in Thüringen; führender Kopf des 2020 formal aufgelösten „Flügels“', role: 'Landes- und Fraktionsvorsitzender in Thüringen', wing: 'afd_hoecke_lager',
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 11, media: 13, expertise: 9, organisation: 13 }, potential: 13, ambition: 16, loyalty: 9, popularity: 10,
  }),
  afd({
    id: 'afd-baumann', name: 'Bernd Baumann', background: 'Erster Parlamentarischer Geschäftsführer der AfD-Bundestagsfraktion seit 2017', seat: true,
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 12, media: 11, expertise: 11, organisation: 13 }, potential: 12, ambition: 10, loyalty: 14, popularity: 3,
  }),
  afd({
    id: 'afd-brandner', name: 'Stephan Brandner', background: 'Stellvertretender Bundessprecher der AfD seit 2019', seat: true,
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 10, media: 12, expertise: 10, organisation: 11 }, potential: 11, ambition: 12, loyalty: 12, popularity: 4,
  }),
  afd({
    id: 'afd-boehringer', name: 'Peter Boehringer', background: 'Stellvertretender Bundessprecher der AfD; haushaltspolitischer Sprecher der Bundestagsfraktion', seat: true,
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 10, media: 9, expertise: 13, organisation: 11 }, potential: 11, ambition: 10, loyalty: 13, popularity: 2,
  }),
  afd({
    id: 'afd-von-storch', name: 'Beatrix von Storch', background: 'Stellvertretende Vorsitzende der AfD-Bundestagsfraktion', wing: 'afd_nationalkonservative', seat: true,
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 11, media: 12, expertise: 10, organisation: 12 }, potential: 11, ambition: 11, loyalty: 12, popularity: 5,
  }),
  afd({
    id: 'afd-frohnmaier', name: 'Markus Frohnmaier', background: 'Landesvorsitzender der AfD in Baden-Württemberg seit 2022; Bundestagsabgeordneter', seat: true,
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 11, media: 11, expertise: 10, organisation: 12 }, potential: 14, ambition: 14, loyalty: 12, popularity: 3,
  }),
  afd({
    id: 'afd-urban', name: 'Jörg Urban', background: 'Landes- und Fraktionsvorsitzender der AfD in Sachsen', role: 'Landes- und Fraktionsvorsitzender in Sachsen',
    fields: ['staat_gesellschaft_recht', 'klima_umwelt_infrastruktur'], skills: { negotiation: 10, media: 10, expertise: 10, organisation: 12 }, potential: 11, ambition: 11, loyalty: 12, popularity: 6,
  }),
  afdTalent({
    id: 'talent-afd-kessler', name: 'Daniel Keßler', background: 'Stadtrat in einer westdeutschen Großstadt (fiktiv)', wing: 'afd_nationalkonservative',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 8, media: 9, expertise: 9, organisation: 9 }, potential: 16, ambition: 13, loyalty: 12, popularity: 3,
  }),
  afdTalent({
    id: 'talent-afd-reimann', name: 'Sandra Reimann', background: 'Landtagsabgeordnete in Sachsen-Anhalt (fiktiv)', wing: 'afd_hoecke_lager',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 8, media: 10, expertise: 8, organisation: 10 }, potential: 16, ambition: 14, loyalty: 11, popularity: 4,
  }),
  afdTalent({
    id: 'talent-afd-gross', name: 'Martin Groß', background: 'Handwerksmeister und Kreisrat (fiktiv)',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 9, media: 8, expertise: 9, organisation: 10 }, potential: 15, ambition: 11, loyalty: 13, popularity: 3,
  }),
  afdTalent({
    id: 'talent-afd-lenz', name: 'Julia Lenz', background: 'Referentin der Bundestagsfraktion (fiktiv)',
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 9, media: 8, expertise: 10, organisation: 9 }, potential: 16, ambition: 12, loyalty: 13, popularity: 2,
  }),
];

const FIRST = ['Anna', 'Ben', 'Carla', 'David', 'Elif', 'Finn', 'Greta', 'Hakan', 'Ida', 'Jan', 'Katharina', 'Leon', 'Maja', 'Niklas', 'Olga', 'Paul', 'Rabea', 'Simon', 'Tara', 'Yusuf'];
const LAST = ['Albers', 'Bertram', 'Claasen', 'Dörr', 'Engel', 'Fuchs', 'Görres', 'Hoffmann', 'Ilić', 'Jansen', 'Kessler', 'Lorenz', 'Möller', 'Nowak', 'Ostermann', 'Pohl', 'Reuter', 'Sommer', 'Thiel', 'Winter'];

/** Names and backgrounds for talents who come up during the game, by party (fictional). */
export const TALENT_POOLS_2025: Partial<Record<Party, TalentPool>> = {
  CDU: { first: FIRST, last: LAST, backgrounds: ['aus der Jungen Union (fiktiv)', 'aus einem Landtag (fiktiv)', 'aus der Kommunalpolitik (fiktiv)', 'aus dem Mittelstand (fiktiv)', 'aus dem Konrad-Adenauer-Haus (fiktiv)', 'aus einer Landesregierung (fiktiv)'] },
  GRUNE: { first: FIRST, last: LAST, backgrounds: ['aus der Grünen Jugend (fiktiv)', 'aus einem Landtag (fiktiv)', 'aus der Kommunalpolitik (fiktiv)', 'aus einem Umweltverband (fiktiv)', 'aus der Bundesgeschäftsstelle (fiktiv)', 'aus einer Landesregierung (fiktiv)'] },
  LINKE: { first: FIRST, last: LAST, backgrounds: ['aus der Linksjugend (fiktiv)', 'aus einem Landtag (fiktiv)', 'aus der Kommunalpolitik (fiktiv)', 'aus der Gewerkschaft (fiktiv)', 'aus einer Mieterinitiative (fiktiv)', 'aus dem Karl-Liebknecht-Haus (fiktiv)'] },
  AFD: { first: FIRST, last: LAST, backgrounds: ['aus einem Landtag (fiktiv)', 'aus der Kommunalpolitik (fiktiv)', 'aus dem Mittelstand (fiktiv)', 'aus der Bundesgeschäftsstelle (fiktiv)', 'aus einem Kreisverband (fiktiv)', 'aus der Bundestagsfraktion (fiktiv)'] },
};
