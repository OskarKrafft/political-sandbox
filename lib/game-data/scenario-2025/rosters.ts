/**
 * The people of the CDU/CSU, the Greens, the Linke, the AfD and the BSW at the
 * start of 2025, for a player who leads one of them (Level 5, owner, October
 * 27: "Yes, all Bundestag parties"). The same rules as for the SPD's people
 * (`people.ts`): everyone is fictional (owner, December 15, 2026), with the
 * offices, wings and networks of the scenario's start (23 February 2025);
 * all abilities and convictions are game values, adjustable under
 * "Modellwerte".
 *
 * `real: true` marks the established cast; the newcomers at the end of each
 * roster are `real: false`.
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
    id: 'cdu-berger', name: 'Konrad Berger', background: 'Vorsitzender der CDU und der CDU/CSU-Bundestagsfraktion; Kanzlerkandidat der Union', startOffice: 'party_chair', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'aussen_europa_verteidigung'], skills: { negotiation: 13, media: 11, expertise: 14, organisation: 13 }, potential: 15, ambition: 18, loyalty: 14, popularity: 35,
  }),
  cdu({
    id: 'cdu-hesse', name: 'Lukas Hesse', background: 'Generalsekretär der CDU; zuvor Bundesvorsitzender der Mittelstands- und Wirtschaftsunion', wing: 'wirtschaftsfluegel', startOffice: 'general_secretary', seat: true,
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 12, media: 13, expertise: 13, organisation: 14 }, potential: 15, ambition: 13, loyalty: 15, popularity: 15,
  }),
  cdu({
    id: 'cdu-reuter', name: 'Tobias Reuter', background: 'Stellvertretender Vorsitzender der Unionsfraktion (Wirtschaft, Klimaschutz, Energie); zuvor Bundesminister für Gesundheit', seat: true, followers: 8,
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 13, media: 13, expertise: 13, organisation: 13 }, potential: 15, ambition: 16, loyalty: 12, popularity: 20,
    convictions: { migration: -0.05, budget_taxes: -0.05 },
  }),
  cdu({
    id: 'csu-gruber', name: 'Stefan Gruber', background: 'Vorsitzender der CSU-Landesgruppe im Bundestag; zuvor Bundesminister für Verkehr', wing: 'csu', seat: true, followers: 20,
    fields: ['staat_gesellschaft_recht', 'klima_umwelt_infrastruktur'], skills: { negotiation: 14, media: 12, expertise: 12, organisation: 14 }, potential: 14, ambition: 13, loyalty: 14, popularity: 20,
  }),
  cdu({
    id: 'csu-huber', name: 'Maximilian Huber', background: 'Vorsitzender der CSU, Ministerpräsident von Bayern', role: 'Ministerpräsident von Bayern', wing: 'csu', followers: 20,
    fields: ['staat_gesellschaft_recht', 'wirtschaft_arbeit_finanzen'], skills: { negotiation: 13, media: 16, expertise: 11, organisation: 14 }, potential: 15, ambition: 17, loyalty: 10, popularity: 45,
  }),
  cdu({
    id: 'cdu-kraus', name: 'Thomas Kraus', background: 'Erster Parlamentarischer Geschäftsführer der Unionsfraktion', seat: true,
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 14, media: 10, expertise: 13, organisation: 15 }, potential: 14, ambition: 11, loyalty: 16, popularity: 10,
  }),
  cdu({
    id: 'cdu-brandes', name: 'Ulrich Brandes', background: 'Stellvertretender Vorsitzender der Unionsfraktion (Außen-, Sicherheits- und Europapolitik)', seat: true,
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 13, media: 10, expertise: 15, organisation: 12 }, potential: 14, ambition: 11, loyalty: 15, popularity: 10,
  }),
  cdu({
    id: 'cdu-winter', name: 'Petra Winter', background: 'Wirtschaftspolitische Sprecherin der Unionsfraktion; zuvor Bundesministerin für Ernährung und Landwirtschaft', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur'], skills: { negotiation: 12, media: 13, expertise: 11, organisation: 12 }, potential: 13, ambition: 13, loyalty: 13, popularity: 20,
  }),
  cdu({
    id: 'cdu-sander', name: 'Rolf Sander', background: 'Stellvertretender Vorsitzender der Unionsfraktion (Haushalt, Finanzen)', seat: true,
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 12, media: 9, expertise: 15, organisation: 12 }, potential: 13, ambition: 10, loyalty: 15, popularity: 5,
  }),
  cdu({
    id: 'csu-hoelzl', name: 'Monika Hölzl', background: 'Stellvertretende Vorsitzende der CSU und der Unionsfraktion (Bildung, Forschung, Familie)', wing: 'csu', seat: true,
    fields: ['bildung_zukunft_innovation'], skills: { negotiation: 11, media: 13, expertise: 11, organisation: 12 }, potential: 13, ambition: 12, loyalty: 14, popularity: 12,
  }),
  cdu({
    id: 'cdu-dahl', name: 'Kirsten Dahl', background: 'Ministerin für Allgemeine und Berufliche Bildung in Schleswig-Holstein; stellvertretende Vorsitzende der CDU',
    fields: ['bildung_zukunft_innovation', 'staat_gesellschaft_recht'], skills: { negotiation: 12, media: 12, expertise: 14, organisation: 12 }, potential: 14, ambition: 11, loyalty: 14, popularity: 15,
    convictions: { migration: 0.05, democracy_society: 0.05 },
  }),
  cdu({
    id: 'cdu-ebert', name: 'Simon Ebert', background: 'Stellvertretender Vorsitzender der CDU; klima- und energiepolitischer Sprecher der Unionsfraktion', seat: true,
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 12, media: 10, expertise: 14, organisation: 12 }, potential: 13, ambition: 10, loyalty: 15, popularity: 5,
    convictions: { climate_energy: 0.1 },
  }),
  cdu({
    id: 'cdu-thiel', name: 'Anna Thiel', background: 'Stellvertretende Vorsitzende der CDU; familienpolitische Sprecherin der Unionsfraktion', seat: true,
    fields: ['bildung_zukunft_innovation', 'staat_gesellschaft_recht'], skills: { negotiation: 11, media: 11, expertise: 12, organisation: 12 }, potential: 13, ambition: 10, loyalty: 15, popularity: 5,
  }),
  cdu({
    id: 'cdu-ahrens', name: 'Gerd Ahrens', background: 'Obmann der Unionsfraktion im Auswärtigen Ausschuss; Oberst a. D.', seat: true,
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 10, media: 13, expertise: 14, organisation: 9 }, potential: 12, ambition: 10, loyalty: 10, popularity: 15,
    convictions: { security_defence: 0.1 },
  }),
  cdu({
    id: 'cdu-boehm', name: 'Ingrid Böhm', background: 'Bundesvorsitzende der Mittelstands- und Wirtschaftsunion (MIT)', wing: 'wirtschaftsfluegel', seat: true, followers: 10,
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 12, media: 11, expertise: 12, organisation: 13 }, potential: 13, ambition: 11, loyalty: 13, popularity: 8,
  }),
  cdu({
    id: 'cdu-pohl', name: 'Marco Pohl', background: 'Bundesvorsitzender der Christlich-Demokratischen Arbeitnehmerschaft (CDA); Mitglied des Europäischen Parlaments', wing: 'cda',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 11, media: 12, expertise: 11, organisation: 11 }, potential: 14, ambition: 11, loyalty: 12, popularity: 5,
  }),
  cdu({
    id: 'cdu-sauer', name: 'Felix Sauer', background: 'Bundesvorsitzender der Jungen Union', wing: 'junge_union',
    fields: ['wirtschaft_arbeit_finanzen', 'bildung_zukunft_innovation'], skills: { negotiation: 9, media: 12, expertise: 9, organisation: 12 }, potential: 16, ambition: 15, loyalty: 11, popularity: 6,
  }),
  cdu({
    id: 'cdu-lohmann', name: 'Benedikt Lohmann', background: 'Ministerpräsident von Nordrhein-Westfalen', role: 'Ministerpräsident von Nordrhein-Westfalen',
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 14, media: 15, expertise: 12, organisation: 14 }, potential: 16, ambition: 15, loyalty: 13, popularity: 40,
  }),
  cdu({
    id: 'cdu-jensen', name: 'Sönke Jensen', background: 'Ministerpräsident von Schleswig-Holstein', role: 'Ministerpräsident von Schleswig-Holstein',
    fields: ['staat_gesellschaft_recht', 'klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 14, expertise: 12, organisation: 13 }, potential: 14, ambition: 11, loyalty: 13, popularity: 35,
    convictions: { migration: 0.1, democracy_society: 0.05 },
  }),
  cduTalent({
    id: 'talent-cdu-vogt', name: 'Hanna Vogt', background: 'Kreisvorsitzende der Jungen Union', wing: 'junge_union',
    fields: ['bildung_zukunft_innovation'], skills: { negotiation: 7, media: 10, expertise: 8, organisation: 9 }, potential: 17, ambition: 14, loyalty: 12, popularity: 6,
  }),
  cduTalent({
    id: 'talent-cdu-hagemann', name: 'Konstantin Hagemann', background: 'Unternehmer und Kommunalpolitiker', wing: 'wirtschaftsfluegel',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 9, media: 8, expertise: 10, organisation: 9 }, potential: 16, ambition: 12, loyalty: 13, popularity: 4,
  }),
  cduTalent({
    id: 'talent-cdu-wessels', name: 'Miriam Wessels', background: 'Betriebsrätin in der Metallindustrie', wing: 'cda',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 10, media: 8, expertise: 9, organisation: 10 }, potential: 16, ambition: 11, loyalty: 14, popularity: 4,
  }),
  cduTalent({
    id: 'talent-cdu-auer', name: 'Florian Auer', background: 'Landrat in Bayern', wing: 'csu',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 9, media: 9, expertise: 9, organisation: 11 }, potential: 16, ambition: 13, loyalty: 13, popularity: 5,
  }),
];

const gruene = real('GRUNE');
const grueneTalent = fictional('GRUNE');

export const GRUNE_PEOPLE_2025: PersonDefinition[] = [
  gruene({
    id: 'gruene-hellwig', name: 'Katrin Hellwig', background: 'Bundesvorsitzende; zuvor Parlamentarische Staatssekretärin im Wirtschaftsministerium', wing: 'realos', startOffice: 'party_chair', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'aussen_europa_verteidigung'], skills: { negotiation: 13, media: 11, expertise: 13, organisation: 13 }, potential: 15, ambition: 13, loyalty: 14, popularity: 15,
  }),
  gruene({
    id: 'gruene-jaspers', name: 'Malte Jaspers', background: 'Bundesvorsitzender', wing: 'gruene_parteilinke', seat: true, followers: 6,
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 12, media: 13, expertise: 10, organisation: 12 }, potential: 15, ambition: 13, loyalty: 14, popularity: 15,
  }),
  gruene({
    id: 'gruene-lindemann', name: 'Henrik Lindemann', background: 'Vizekanzler und Bundesminister für Wirtschaft und Klimaschutz; Kanzlerkandidat', wing: 'realos', startOffice: 'minister:Wirtschaft', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 15, expertise: 13, organisation: 11 }, potential: 16, ambition: 12, loyalty: 13, popularity: 40,
  }),
  gruene({
    id: 'gruene-kuehn', name: 'Johanna Kühn', background: 'Bundesministerin des Auswärtigen', wing: 'realos', startOffice: 'minister:Auswärtiges', seat: true,
    fields: ['aussen_europa_verteidigung', 'klima_umwelt_infrastruktur'], skills: { negotiation: 13, media: 13, expertise: 13, organisation: 12 }, potential: 15, ambition: 15, loyalty: 13, popularity: 35,
    convictions: { security_defence: 0.05 },
  }),
  gruene({
    id: 'gruene-arslan', name: 'Can Arslan', background: 'Bundesminister für Ernährung und Landwirtschaft, auch für Bildung und Forschung; Spitzenkandidat für die Landtagswahl in Baden-Württemberg', role: 'Spitzenkandidat für die Landtagswahl in Baden-Württemberg', wing: 'realos', startOffice: 'minister:Landwirtschaft',
    fields: ['klima_umwelt_infrastruktur', 'bildung_zukunft_innovation', 'staat_gesellschaft_recht'], skills: { negotiation: 13, media: 15, expertise: 12, organisation: 12 }, potential: 14, ambition: 13, loyalty: 12, popularity: 45,
    convictions: { migration: -0.1 },
  }),
  gruene({
    id: 'gruene-ott', name: 'Birte Ott', background: 'Bundesministerin für Umwelt, Naturschutz und nukleare Sicherheit', startOffice: 'minister:Umwelt',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 11, media: 9, expertise: 14, organisation: 12 }, potential: 13, ambition: 9, loyalty: 15, popularity: 15,
  }),
  gruene({
    id: 'gruene-wieland', name: 'Clara Wieland', background: 'Vorsitzende der Bundestagsfraktion', wing: 'gruene_parteilinke', startOffice: 'group_leader', seat: true,
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 13, media: 12, expertise: 13, organisation: 13 }, potential: 14, ambition: 12, loyalty: 14, popularity: 15,
  }),
  gruene({
    id: 'gruene-frank', name: 'Silke Frank', background: 'Vorsitzende der Bundestagsfraktion', wing: 'realos', seat: true,
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 14, media: 11, expertise: 12, organisation: 14 }, potential: 13, ambition: 11, loyalty: 15, popularity: 10,
  }),
  gruene({
    id: 'gruene-rahimi', name: 'Nasrin Rahimi', background: 'Politische Bundesgeschäftsführerin', startOffice: 'general_secretary',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 11, media: 10, expertise: 10, organisation: 13 }, potential: 14, ambition: 11, loyalty: 14, popularity: 3,
  }),
  gruene({
    id: 'gruene-busch', name: 'Lina Busch', background: 'Früher Bundesvorsitzende', wing: 'gruene_parteilinke', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 11, media: 13, expertise: 11, organisation: 11 }, potential: 15, ambition: 12, loyalty: 13, popularity: 15,
  }),
  gruene({
    id: 'gruene-sadeghi', name: 'Arash Sadeghi', background: 'Früher Bundesvorsitzender', wing: 'realos', seat: true,
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 12, media: 12, expertise: 12, organisation: 11 }, potential: 13, ambition: 11, loyalty: 13, popularity: 12,
  }),
  gruene({
    id: 'gruene-moser', name: 'Korbinian Moser', background: 'Vorsitzender des Europaausschusses des Bundestages; zuvor Fraktionsvorsitzender', wing: 'gruene_parteilinke', seat: true,
    fields: ['aussen_europa_verteidigung', 'klima_umwelt_infrastruktur'], skills: { negotiation: 11, media: 12, expertise: 13, organisation: 11 }, potential: 12, ambition: 11, loyalty: 11, popularity: 15,
    convictions: { security_defence: 0.3 },
  }),
  gruene({
    id: 'gruene-petrovic', name: 'Dana Petrović', background: 'Erste Parlamentarische Geschäftsführerin der Bundestagsfraktion; Polizeibeamtin', wing: 'realos', seat: true,
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 12, media: 11, expertise: 13, organisation: 13 }, potential: 13, ambition: 10, loyalty: 15, popularity: 4,
  }),
  gruene({
    id: 'gruene-behrendt', name: 'Philipp Behrendt', background: 'Stellvertretender Vorsitzender der Bundestagsfraktion (Innen, Recht, Digitales)', seat: true,
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 12, media: 11, expertise: 14, organisation: 11 }, potential: 13, ambition: 10, loyalty: 14, popularity: 5,
  }),
  gruene({
    id: 'gruene-reinhold', name: 'Gottfried Reinhold', background: 'Ministerpräsident von Baden-Württemberg; tritt nicht wieder an', role: 'Ministerpräsident von Baden-Württemberg', wing: 'realos',
    fields: ['staat_gesellschaft_recht', 'wirtschaft_arbeit_finanzen'], skills: { negotiation: 14, media: 13, expertise: 13, organisation: 13 }, potential: 13, ambition: 6, loyalty: 12, popularity: 56,
    convictions: { migration: -0.15, economy_industry: -0.05 },
  }),
  gruene({
    id: 'gruene-seidel', name: 'Mia Seidel', background: 'Bundessprecherin der Grünen Jugend', wing: 'gruene_jugend',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 8, media: 11, expertise: 8, organisation: 10 }, potential: 15, ambition: 13, loyalty: 9, popularity: 4,
  }),
  grueneTalent({
    id: 'talent-gruene-lindqvist', name: 'Nora Lindqvist', background: 'Stadträtin und Klimaaktivistin', wing: 'gruene_jugend',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 7, media: 11, expertise: 8, organisation: 8 }, potential: 18, ambition: 15, loyalty: 11, popularity: 7,
  }),
  grueneTalent({
    id: 'talent-gruene-albrecht', name: 'Moritz Albrecht', background: 'Energieökonom in einer Landesverwaltung', wing: 'realos',
    fields: ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur'], skills: { negotiation: 8, media: 7, expertise: 12, organisation: 9 }, potential: 17, ambition: 11, loyalty: 14, popularity: 3,
  }),
  grueneTalent({
    id: 'talent-gruene-bayer', name: 'Selin Bayer', background: 'Anwältin für Asyl- und Aufenthaltsrecht', wing: 'gruene_parteilinke',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 9, media: 9, expertise: 10, organisation: 8 }, potential: 16, ambition: 12, loyalty: 13, popularity: 4,
  }),
  grueneTalent({
    id: 'talent-gruene-haas', name: 'Jakob Haas', background: 'Bürgermeister einer Kleinstadt',
    fields: ['bildung_zukunft_innovation'], skills: { negotiation: 10, media: 9, expertise: 8, organisation: 10 }, potential: 16, ambition: 12, loyalty: 13, popularity: 5,
  }),
];

const linke = real('LINKE');
const linkeTalent = fictional('LINKE');

export const LINKE_PEOPLE_2025: PersonDefinition[] = [
  linke({
    id: 'linke-hartung', name: 'Kerstin Hartung', background: 'Vorsitzende der Partei Die Linke', startOffice: 'party_chair', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 12, media: 13, expertise: 11, organisation: 13 }, potential: 15, ambition: 12, loyalty: 14, popularity: 15,
  }),
  linke({
    id: 'linke-de-vries', name: 'Ole de Vries', background: 'Vorsitzender der Partei Die Linke', seat: true,
    fields: ['aussen_europa_verteidigung', 'staat_gesellschaft_recht'], skills: { negotiation: 12, media: 14, expertise: 12, organisation: 11 }, potential: 13, ambition: 10, loyalty: 14, popularity: 20,
    convictions: { security_defence: -0.1 },
  }),
  linke({
    id: 'linke-lehmann', name: 'Jana Lehmann', background: 'Vorsitzende der Gruppe Die Linke im Bundestag (mit Rico Kunze); Spitzenkandidatin', startOffice: 'group_leader', seat: true, followers: 6,
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 12, media: 16, expertise: 11, organisation: 12 }, potential: 17, ambition: 14, loyalty: 13, popularity: 30,
  }),
  linke({
    id: 'linke-kunze', name: 'Rico Kunze', background: 'Vorsitzender der Gruppe Die Linke im Bundestag (mit Jana Lehmann)', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'staat_gesellschaft_recht'], skills: { negotiation: 11, media: 10, expertise: 11, organisation: 12 }, potential: 12, ambition: 10, loyalty: 13, popularity: 8,
  }),
  linke({
    id: 'linke-paulsen', name: 'Timo Paulsen', background: 'Bundesgeschäftsführer der Partei', startOffice: 'general_secretary',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 11, media: 9, expertise: 10, organisation: 14 }, potential: 13, ambition: 9, loyalty: 15, popularity: 2,
  }),
  linke({
    id: 'linke-adler', name: 'Harald Adler', background: 'Bundestagsabgeordneter; zuvor Fraktionsvorsitzender', wing: 'reformer', seat: true,
    fields: ['staat_gesellschaft_recht', 'aussen_europa_verteidigung'], skills: { negotiation: 14, media: 16, expertise: 13, organisation: 10 }, potential: 14, ambition: 7, loyalty: 12, popularity: 40,
  }),
  linke({
    id: 'linke-fiedler', name: 'Klaus Fiedler', background: 'Früher Ministerpräsident von Thüringen; jetzt im Bundestag', wing: 'reformer', seat: true,
    fields: ['staat_gesellschaft_recht', 'wirtschaft_arbeit_finanzen'], skills: { negotiation: 14, media: 13, expertise: 13, organisation: 13 }, potential: 14, ambition: 9, loyalty: 12, popularity: 45,
  }),
  linke({
    id: 'linke-ludwig', name: 'Uwe Ludwig', background: 'Früher Fraktionsvorsitzender', wing: 'reformer',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 13, media: 12, expertise: 13, organisation: 13 }, potential: 13, ambition: 8, loyalty: 12, popularity: 20,
  }),
  linke({
    id: 'linke-kern', name: 'Sarah Kern', background: 'Früher Parteivorsitzende', wing: 'bewegungslinke',
    fields: ['klima_umwelt_infrastruktur', 'wirtschaft_arbeit_finanzen'], skills: { negotiation: 11, media: 12, expertise: 11, organisation: 11 }, potential: 12, ambition: 9, loyalty: 13, popularity: 8,
  }),
  linkeTalent({
    id: 'talent-linke-koenig', name: 'Paula König', background: 'Organizerin in einer Mieterinitiative', wing: 'bewegungslinke',
    fields: ['klima_umwelt_infrastruktur'], skills: { negotiation: 8, media: 10, expertise: 8, organisation: 11 }, potential: 18, ambition: 13, loyalty: 13, popularity: 6,
  }),
  linkeTalent({
    id: 'talent-linke-mertens', name: 'Erik Mertens', background: 'Sozialdezernent einer ostdeutschen Stadt', wing: 'reformer',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 10, media: 8, expertise: 11, organisation: 10 }, potential: 16, ambition: 11, loyalty: 14, popularity: 4,
  }),
  linkeTalent({
    id: 'talent-linke-sahin', name: 'Leyla Şahin', background: 'Krankenpflegerin und Gewerkschafterin',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 9, media: 10, expertise: 9, organisation: 9 }, potential: 17, ambition: 12, loyalty: 13, popularity: 5,
  }),
  linkeTalent({
    id: 'talent-linke-ruhland', name: 'Tim Ruhland', background: 'Studierendenvertreter aus der Linksjugend', wing: 'linksjugend',
    fields: ['bildung_zukunft_innovation'], skills: { negotiation: 7, media: 11, expertise: 7, organisation: 9 }, potential: 17, ambition: 14, loyalty: 10, popularity: 5,
  }),
];

const afd = real('AFD');
const afdTalent = fictional('AFD');

export const AFD_PEOPLE_2025: PersonDefinition[] = [
  afd({
    id: 'afd-brenner', name: 'Sabine Brenner', background: 'Bundessprecherin der AfD, Vorsitzende der Bundestagsfraktion; Kanzlerkandidatin', startOffice: 'party_chair', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'aussen_europa_verteidigung'], skills: { negotiation: 12, media: 14, expertise: 12, organisation: 12 }, potential: 14, ambition: 16, loyalty: 13, popularity: 25,
  }),
  afd({
    id: 'afd-schreiber', name: 'Ronny Schreiber', background: 'Bundessprecher der AfD, Vorsitzender der Bundestagsfraktion', startOffice: 'group_leader', seat: true,
    fields: ['wirtschaft_arbeit_finanzen', 'aussen_europa_verteidigung'], skills: { negotiation: 11, media: 10, expertise: 9, organisation: 12 }, potential: 12, ambition: 12, loyalty: 13, popularity: 15,
  }),
  afd({
    id: 'afd-pfeiffer', name: 'Holger Pfeiffer', background: 'Landes- und Fraktionsvorsitzender der AfD in Thüringen; führender Kopf des völkischen Lagers', role: 'Landes- und Fraktionsvorsitzender in Thüringen', wing: 'afd_voelkisch',
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 11, media: 13, expertise: 9, organisation: 13 }, potential: 13, ambition: 16, loyalty: 9, popularity: 10,
  }),
  afd({
    id: 'afd-krueger', name: 'Detlef Krüger', background: 'Erster Parlamentarischer Geschäftsführer der AfD-Bundestagsfraktion', seat: true,
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 12, media: 11, expertise: 11, organisation: 13 }, potential: 12, ambition: 10, loyalty: 14, popularity: 3,
  }),
  afd({
    id: 'afd-hahn', name: 'Ralf Hahn', background: 'Stellvertretender Bundessprecher der AfD', seat: true,
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 10, media: 12, expertise: 10, organisation: 11 }, potential: 11, ambition: 12, loyalty: 12, popularity: 4,
  }),
  afd({
    id: 'afd-seifert', name: 'Norbert Seifert', background: 'Stellvertretender Bundessprecher der AfD; haushaltspolitischer Sprecher der Bundestagsfraktion', seat: true,
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 10, media: 9, expertise: 13, organisation: 11 }, potential: 11, ambition: 10, loyalty: 13, popularity: 2,
  }),
  afd({
    id: 'afd-von-haller', name: 'Cornelia von Haller', background: 'Stellvertretende Vorsitzende der AfD-Bundestagsfraktion', wing: 'afd_nationalkonservative', seat: true,
    fields: ['staat_gesellschaft_recht', 'bildung_zukunft_innovation'], skills: { negotiation: 11, media: 12, expertise: 10, organisation: 12 }, potential: 11, ambition: 11, loyalty: 12, popularity: 5,
  }),
  afd({
    id: 'afd-ziegler', name: 'Marcel Ziegler', background: 'Landesvorsitzender der AfD in Baden-Württemberg; Bundestagsabgeordneter', seat: true,
    fields: ['aussen_europa_verteidigung'], skills: { negotiation: 11, media: 11, expertise: 10, organisation: 12 }, potential: 14, ambition: 14, loyalty: 12, popularity: 3,
  }),
  afd({
    id: 'afd-richter', name: 'Steffen Richter', background: 'Landes- und Fraktionsvorsitzender der AfD in Sachsen', role: 'Landes- und Fraktionsvorsitzender in Sachsen',
    fields: ['staat_gesellschaft_recht', 'klima_umwelt_infrastruktur'], skills: { negotiation: 10, media: 10, expertise: 10, organisation: 12 }, potential: 11, ambition: 11, loyalty: 12, popularity: 6,
  }),
  afdTalent({
    id: 'talent-afd-rieger', name: 'Daniel Rieger', background: 'Stadtrat in einer westdeutschen Großstadt', wing: 'afd_nationalkonservative',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 8, media: 9, expertise: 9, organisation: 9 }, potential: 16, ambition: 13, loyalty: 12, popularity: 3,
  }),
  afdTalent({
    id: 'talent-afd-reimann', name: 'Sandra Reimann', background: 'Landtagsabgeordnete in Sachsen-Anhalt', wing: 'afd_voelkisch',
    fields: ['staat_gesellschaft_recht'], skills: { negotiation: 8, media: 10, expertise: 8, organisation: 10 }, potential: 16, ambition: 14, loyalty: 11, popularity: 4,
  }),
  afdTalent({
    id: 'talent-afd-gross', name: 'Martin Groß', background: 'Handwerksmeister und Kreisrat',
    fields: ['wirtschaft_arbeit_finanzen'], skills: { negotiation: 9, media: 8, expertise: 9, organisation: 10 }, potential: 15, ambition: 11, loyalty: 13, popularity: 3,
  }),
  afdTalent({
    id: 'talent-afd-lenz', name: 'Julia Lenz', background: 'Referentin der Bundestagsfraktion',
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
