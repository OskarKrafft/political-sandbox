import type { Party } from '@/lib/types/enums';
import type { Actor, LandHead, Procedure } from '@/lib/types/world';

/*
 * The legislative order of the 2025 scenario: seats in the 21st Bundestag,
 * the Länder governments that cast the Bundesrat's votes, the procedures of
 * the Basic Law, and which procedure each institution of the scenario needs.
 */

/** 21st Bundestag after the election of 23 February 2025 (630 seats; CDU 164 + CSU 44). Source: Bundeswahlleiterin, bpb. */
export const BUNDESTAG_SEATS_2025: Record<Party, number> = {
  CDU: 208, AFD: 152, SPD: 120, GRUNE: 85, LINKE: 64, SSW: 1, FDP: 0, BSW: 0,
};

interface LandSpec { id: string; name: string; votes: number; government: Party[]; head: LandHead; note?: string }

/**
 * Länder governments at the scenario start (spring 2025) with their Bundesrat
 * votes (69 in total; Art. 51 GG). Source: Bundesrat composition, February 2025.
 *
 * Heads of government (G38, October 27) as they were in February 2025, with
 * their approval in the Land — a game estimate, adjustable. Where Infratest
 * dimap's LänderTREND gave a figure near the start, it is used: Kretschmann
 * 56 % (October 2024), Schwesig 51 % (late 2024), Haseloff 59 % (2025),
 * Wegner below 30 % in 2025 (taken as 33 at the start); the others are
 * estimates. Kretschmann had said he would not run again, and Can Arslan
 * declared his candidacy on 25 October 2024 (in May 2025, 39 % would have
 * elected him directly, 18 % his CDU rival). Decisions taken after the start
 * — Haseloff's withdrawal in August 2025, Weil's resignation in May 2025 — are
 * not in the world.
 */
export const LAENDER_2025: LandSpec[] = [
  { id: 'bw', name: 'Baden-Württemberg', votes: 6, government: ['GRUNE', 'CDU'], head: { name: 'Gottfried Reinhold', party: 'GRUNE', standing: 56, retiring: true, successor: { name: 'Can Arslan', standing: 55 } } },
  { id: 'by', name: 'Bayern', votes: 6, government: ['CDU'], head: { name: 'Maximilian Huber', party: 'CDU', standing: 50, person: 'csu-huber' }, note: 'CSU mit den Freien Wählern; die Freien Wähler folgen hier der CSU.' },
  { id: 'be', name: 'Berlin', votes: 4, government: ['CDU', 'SPD'], head: { name: 'Tim Hollmann', party: 'CDU', standing: 33 } },
  { id: 'bb', name: 'Brandenburg', votes: 4, government: ['SPD', 'BSW'], head: { name: 'Dieter Krause', party: 'SPD', standing: 50 } },
  { id: 'hb', name: 'Bremen', votes: 3, government: ['SPD', 'GRUNE', 'LINKE'], head: { name: 'Lars Meinke', party: 'SPD', standing: 60 } },
  { id: 'hh', name: 'Hamburg', votes: 3, government: ['SPD', 'GRUNE'], head: { name: 'Holger Brix', party: 'SPD', standing: 60 } },
  { id: 'he', name: 'Hessen', votes: 5, government: ['CDU', 'SPD'], head: { name: 'Christian Laufer', party: 'CDU', standing: 55 } },
  { id: 'mv', name: 'Mecklenburg-Vorpommern', votes: 3, government: ['SPD', 'LINKE'], head: { name: 'Ulrike Sommer', party: 'SPD', standing: 51, person: 'spd-sommer' } },
  { id: 'ni', name: 'Niedersachsen', votes: 6, government: ['SPD', 'GRUNE'], head: { name: 'Bernd Eilers', party: 'SPD', standing: 55 } },
  { id: 'nw', name: 'Nordrhein-Westfalen', votes: 6, government: ['CDU', 'GRUNE'], head: { name: 'Benedikt Lohmann', party: 'CDU', standing: 60, person: 'cdu-lohmann' } },
  { id: 'rp', name: 'Rheinland-Pfalz', votes: 4, government: ['SPD', 'GRUNE', 'FDP'], head: { name: 'Michael Hauck', party: 'SPD', standing: 45 } },
  { id: 'sl', name: 'Saarland', votes: 3, government: ['SPD'], head: { name: 'Anja Feld', party: 'SPD', standing: 60, person: 'spd-feld' } },
  { id: 'sn', name: 'Sachsen', votes: 4, government: ['CDU', 'SPD'], head: { name: 'Frank Rothe', party: 'CDU', standing: 55 } },
  { id: 'st', name: 'Sachsen-Anhalt', votes: 4, government: ['CDU', 'SPD', 'FDP'], head: { name: 'Werner Böttcher', party: 'CDU', standing: 59 } },
  { id: 'sh', name: 'Schleswig-Holstein', votes: 4, government: ['CDU', 'GRUNE'], head: { name: 'Sönke Jensen', party: 'CDU', standing: 65, person: 'cdu-jensen' } },
  { id: 'th', name: 'Thüringen', votes: 4, government: ['CDU', 'BSW', 'SPD'], head: { name: 'Sven Kluge', party: 'CDU', standing: 40 } },
];

/** Länder governments as actors: their votes are their weight; their parties decide them. */
export function landActors(): Actor[] {
  return LAENDER_2025.map(land => ({
    id: `land.${land.id}`, kind: 'land_government', displayName: land.name,
    identity: `Landesregierung ${land.name} (${land.government.join(', ')}).${land.note ? ` ${land.note}` : ''} Stimmt im Bundesrat einheitlich ab; uneinige Koalitionen enthalten sich.`,
    weight: land.votes, government: [...land.government], head: structuredClone(land.head),
    preferences: { ideal: {}, salience: {} }, traits: {}, memory: [],
  }));
}

/**
 * Procedures of the Basic Law used by the scenario. Durations are typical
 * months per stage (authored estimates; urgent bills can be faster).
 */
export const PROCEDURES_2025: Procedure[] = [
  {
    id: 'federal_law', label: 'Einspruchsgesetz', legalBasis: 'Art. 76–78 GG',
    stages: [
      { kind: 'coalition', label: 'Koalitionsausschuss', rule: 'unanimity', months: 1 },
      { kind: 'cabinet', label: 'Kabinett', rule: 'formal', months: 1 },
      { kind: 'bundestag', label: 'Bundestag', rule: 'majority_cast', months: 2 },
      { kind: 'bundesrat', label: 'Bundesrat (Einspruch)', rule: 'objection', months: 1 },
    ],
  },
  {
    id: 'consent_law', label: 'Zustimmungsgesetz', addendum: 'Zustimmung des Bundesrates', legalBasis: 'Art. 77, 78 GG; Zustimmungspflicht z. B. nach Art. 105 Abs. 3 GG',
    stages: [
      { kind: 'coalition', label: 'Koalitionsausschuss', rule: 'unanimity', months: 1 },
      { kind: 'cabinet', label: 'Kabinett', rule: 'formal', months: 1 },
      { kind: 'bundestag', label: 'Bundestag', rule: 'majority_cast', months: 2 },
      { kind: 'bundesrat', label: 'Bundesrat (Zustimmung)', rule: 'consent', months: 1 },
    ],
  },
  {
    id: 'constitutional_amendment', label: 'Grundgesetzänderung', addendum: 'Grundgesetzänderung', legalBasis: 'Art. 79 Abs. 2 GG',
    stages: [
      { kind: 'coalition', label: 'Koalitionsausschuss', rule: 'unanimity', months: 1 },
      { kind: 'cabinet', label: 'Kabinett', rule: 'formal', months: 1 },
      { kind: 'bundestag', label: 'Bundestag (Zweidrittelmehrheit)', rule: 'two_thirds_members', months: 2 },
      { kind: 'bundesrat', label: 'Bundesrat (Zweidrittelmehrheit)', rule: 'two_thirds_votes', months: 1 },
    ],
  },
  {
    id: 'budget_law', label: 'Haushaltsgesetz', legalBasis: 'Art. 110 GG',
    stages: [
      { kind: 'coalition', label: 'Koalitionsausschuss', rule: 'unanimity', months: 1 },
      { kind: 'cabinet', label: 'Kabinett', rule: 'formal', months: 1 },
      { kind: 'bundestag', label: 'Bundestag', rule: 'majority_cast', months: 3 },
      { kind: 'bundesrat', label: 'Bundesrat (Einspruch)', rule: 'objection', months: 1 },
    ],
  },
  {
    // A supplementary budget with an emergency can pass within weeks: in 2023 the cabinet adopted the
    // Nachtragshaushalt on 27 November and Bundestag and Bundesrat passed it on 15 December.
    id: 'emergency_budget', label: 'Nachtragshaushalt mit Notlagenbeschluss (Eilverfahren)', addendum: 'Notlagenbeschluss',
    legalBasis: 'Art. 110 und Art. 115 Abs. 2 Satz 6–8 GG',
    stages: [
      { kind: 'coalition', label: 'Koalitionsausschuss', rule: 'unanimity', months: 1 },
      { kind: 'cabinet', label: 'Kabinett', rule: 'formal', months: 0 },
      { kind: 'bundestag', label: 'Bundestag (Mehrheit der Mitglieder)', rule: 'absolute_majority', months: 1 },
      { kind: 'bundesrat', label: 'Bundesrat (Einspruch)', rule: 'objection', months: 0 },
    ],
  },
  {
    // A treaty of all sixteen Länder (Medienstaatsvertrag): signed by the minister-presidents, ratified by every Landtag.
    // The Land governments decide; a Landtag that breaks with its government is not modelled (Sachsen-Anhalt 2020).
    id: 'state_treaty', label: 'Staatsvertrag der Länder', legalBasis: 'Art. 30, 70 GG (Sache der Länder, z. B. Rundfunk, Schulen, Polizei): alle 16 Länder unterzeichnen, die Landtage ratifizieren; etwa der Medienstaatsvertrag',
    stages: [{ kind: 'bundesrat', label: 'Ministerpräsidentenkonferenz und Landtage', rule: 'unanimity', months: 9 }],
  },
  {
    id: 'executive', label: 'Regierungshandeln', legalBasis: 'Art. 80 GG (Verordnung) bzw. Haushaltsvollzug',
    stages: [
      { kind: 'coalition', label: 'Koalitionsausschuss', rule: 'unanimity', months: 1 },
      { kind: 'cabinet', label: 'Kabinett', rule: 'formal', months: 1 },
    ],
  },
  {
    id: 'abstract_review', label: 'Abstrakte Normenkontrolle', legalBasis: 'Art. 93 Abs. 1 Nr. 2 GG (Antrag eines Viertels des Bundestages, der Bundesregierung oder einer Landesregierung)',
    stages: [{ kind: 'court', label: 'Bundesverfassungsgericht', rule: 'judicial_review', months: 9 }],
  },
  {
    id: 'concrete_review', label: 'Konkrete Normenkontrolle', legalBasis: 'Art. 100 Abs. 1 GG (Vorlage eines Gerichts im Verfahren Betroffener)',
    stages: [{ kind: 'court', label: 'Bundesverfassungsgericht', rule: 'judicial_review', months: 18 }],
  },
  {
    id: 'party_statute', label: 'Satzungsänderung', addendum: 'Satzungsänderung auf dem Parteitag', legalBasis: 'Parteiengesetz, Parteisatzung',
    stages: [
      { kind: 'party_conference', label: 'Parteitag', rule: 'majority_cast', months: 2 },
    ],
  },
];

/** Default procedure by legal level; institutions can name their own. */
export const DEFAULT_AMENDMENT: Record<string, string> = {
  statute: 'federal_law', constitution: 'constitutional_amendment', regulation: 'executive', party_statute: 'party_statute', eu_treaty: 'eu_treaty',
};

/**
 * Institutions whose change needs a procedure other than their legal level's
 * default, with the legal reason (authored reading of the Basic Law).
 */
export const AMENDMENT_OVERRIDES: Record<string, { procedure: string; basis: string }> = {
  wealth_tax: { procedure: 'consent_law', basis: 'Das Aufkommen steht den Ländern zu (Art. 106 Abs. 2 GG); Zustimmung nach Art. 105 Abs. 3 GG.' },
  top_income_tax: { procedure: 'consent_law', basis: 'Gemeinschaftsteuer von Bund, Ländern und Gemeinden (Art. 106 Abs. 3 GG); Zustimmung nach Art. 105 Abs. 3 GG.' },
  corporate_tax: { procedure: 'consent_law', basis: 'Gemeinschaftsteuer (Art. 106 Abs. 3 GG); Zustimmung nach Art. 105 Abs. 3 GG.' },
  basic_income_support: { procedure: 'consent_law', basis: 'Regelt die Verwaltung der Jobcenter durch Länder und Kommunen (Art. 84 Abs. 1, Art. 91e GG).' },
  education_programme: { procedure: 'consent_law', basis: 'Finanzhilfen an die Länder (Art. 104c GG).' },
  public_housing: { procedure: 'consent_law', basis: 'Finanzhilfen für den sozialen Wohnungsbau der Länder (Art. 104d GG).' },
  public_home_trade: { procedure: 'consent_law', basis: 'Finanzhilfen für den sozialen Wohnungsbau der Länder (Art. 104d GG). Verkäufe kann der Bund nur an Hilfen knüpfen, wie im Altschuldenhilfe-Gesetz von 1993 (§ 5: 15 % des Bestands).' },
  tenant_councils: { procedure: 'federal_law', basis: 'Mietrecht ist bürgerliches Recht und Sache des Bundes (Art. 74 Abs. 1 Nr. 1 GG); ein Einspruchsgesetz.' },
  works_councils: { procedure: 'federal_law', basis: 'Betriebsverfassungsrecht (Art. 74 Abs. 1 Nr. 12 GG); ein Einspruchsgesetz.' },
  infrastructure_fund: { procedure: 'federal_law', basis: 'Das Sondervermögen besteht seit der Grundgesetzänderung vom März 2025 (Art. 143h GG); die jährlichen Mittel legt ein einfaches Gesetz fest.' },
  care_staffing: { procedure: 'executive', basis: 'Personalbemessung per Rechtsverordnung des Gesundheitsministeriums.' },
  vat: { procedure: 'consent_law', basis: 'Gemeinschaftsteuer von Bund, Ländern und Gemeinden (Art. 106 Abs. 3 GG); Zustimmung nach Art. 105 Abs. 3 GG.' },
  solidarity_surcharge: { procedure: 'federal_law', basis: 'Das Aufkommen steht allein dem Bund zu (Art. 106 Abs. 1 Nr. 6 GG); ein Einspruchsgesetz.' },
  debt_brake: { procedure: 'constitutional_amendment', basis: 'Art. 109 Abs. 3 und Art. 115 Abs. 2 GG; Änderung mit Zweidrittelmehrheit in Bundestag und Bundesrat (Art. 79 Abs. 2 GG).' },
  emergency_borrowing: { procedure: 'emergency_budget', basis: 'Der Bundestag stellt die Notsituation mit der Mehrheit seiner Mitglieder fest und beschließt einen Tilgungsplan (Art. 115 Abs. 2 Satz 6–8 GG).' },
  budget_law: { procedure: 'budget_law', basis: 'Der Haushaltsplan wird durch das Haushaltsgesetz festgestellt (Art. 110 Abs. 2 GG).' },
  constitutional_court: { procedure: 'federal_law', basis: 'Die Zweidrittelmehrheit steht in §§ 6, 7 BVerfGG, nicht im Grundgesetz (Art. 94 GG i. d. F. vom 20. Dezember 2024): ein Einspruchsgesetz, das der Bundestag mit seiner Mehrheit beschließt.' },
  public_broadcasting: { procedure: 'state_treaty', basis: 'Rundfunk ist Ländersache (Art. 30, 70 GG): ARD, ZDF und Deutschlandradio beruhen auf dem Medienstaatsvertrag und dem Rundfunkfinanzierungsstaatsvertrag; alle 16 Länder müssen zustimmen, ihre Landtage ratifizieren. Die Bundespartei kann nur über ihre Landesregierungen handeln.' },
  eu_defence_escape: { procedure: 'eu_council_decision', basis: 'Auf Antrag der Bundesregierung empfiehlt die Kommission die Aktivierung, der Rat beschließt mit qualifizierter Mehrheit (Art. 26 der Verordnung (EU) 2024/1263).' },
  baltic_presence: { procedure: 'executive', basis: 'Dauerhafte Stationierung im Bündnisgebiet auf Einladung des Aufnahmestaates, ohne bewaffneten Einsatz im Sinne des Parlamentsbeteiligungsgesetzes; entschieden von der Bundesregierung.' },
  gaza_relief: { procedure: 'executive', basis: 'Im Szenario entscheidet die Bundesregierung über humanitäre Hilfe im Haushaltsvollzug.' },
  gaza_mediation: { procedure: 'executive', basis: 'Das Kabinett entscheidet über die deutsche Verhandlungsposition. Im Sicherheitsrat stimmen dessen Mitglieder ab.' },
  compute_access: { procedure: 'federal_law', basis: 'Bundesprogramm für Recheninfrastruktur und Zugangsregeln im Modell.' },
  shared_revenue: { procedure: 'consent_law', basis: 'Aufteilung der gemeinsamen Steuereinnahmen im Modell. Der Bundesrat muss zustimmen.' },
  ukraine_civil_aid: { procedure: 'executive', basis: 'Über zivile Hilfe entscheidet die Bundesregierung im Rahmen der Einzelpläne 05 (Auswärtiges) und 23 (Entwicklung) des Bundeshaushalts.' },
  ukraine_aid: { procedure: 'executive', basis: 'Waffenlieferungen genehmigt die Bundesregierung (Art. 26 Abs. 2 GG, Kriegswaffenkontrollgesetz; vorbereitet im Bundessicherheitsrat); die Mittel stehen im Einzelplan 60 des Haushalts (Ertüchtigungsinitiative).' },
  eu_countertariffs: { procedure: 'eu_council_decision', basis: 'Handelspolitik ist ausschließliche Zuständigkeit der EU (Art. 3 Abs. 1 lit. e, Art. 207 AEUV): Die Kommission erlässt Gegenmaßnahmen nach der Durchsetzungsverordnung (EU) Nr. 654/2014; die Mitgliedstaaten im Ausschuss können sie mit qualifizierter Mehrheit aufhalten.' },
  eu_china_tariffs: { procedure: 'eu_council_decision', basis: 'Antidumping- und Ausgleichszölle der Kommission (Art. 207 AEUV, Verordnungen (EU) 2016/1036 und 2016/1037); die Mitgliedstaaten können sie mit qualifizierter Mehrheit aufhalten.' },
  eu_fiscal_rules: { procedure: 'eu_treaty', basis: 'Der Referenzwert steht im Protokoll Nr. 12 zu den Verträgen (Art. 126 Abs. 2 AEUV): Änderung nach Art. 48 EUV mit Einstimmigkeit und Ratifikation in allen Mitgliedstaaten.' },
  ecb_mandate: { procedure: 'eu_treaty', basis: 'Unabhängigkeit und Mandat stehen in den Verträgen (Art. 127, 130 AEUV): Änderung nach Art. 48 EUV mit Einstimmigkeit und Ratifikation in allen Mitgliedstaaten; in Deutschland zudem Änderung von Art. 88 GG mit Zweidrittelmehrheiten.' },
};

/**
 * The electorate as the body that decides a referendum (Level 5): it takes
 * part only where a rule in force adds a Volksentscheid. Its hundred seats
 * stand for the voter segments by their weight; each segment decides by what
 * the change does to its ideals (an estimate: no campaign, no turnout, no
 * quorum yet; gap register G40).
 */
export function electorateActor(): Actor {
  return {
    id: 'electorate', kind: 'assembly', displayName: 'Die Wählerinnen und Wähler',
    identity: 'Alle Wahlberechtigten, abgebildet durch die Bevölkerungsgruppen nach ihrem Anteil. Sie stimmen nur ab, wenn eine Regel einen Volksentscheid vorsieht.',
    weight: 100, preferences: { ideal: {}, salience: {} }, traits: {}, redLines: [], memory: [],
    assembly: { members: 'lot', size: 100 },
  };
}

/** The Federal Constitutional Court: it decides cases by the review rules institutions carry. */
export function courtActors(): Actor[] {
  return [{
    id: 'bverfg', kind: 'court', displayName: 'Bundesverfassungsgericht',
    identity: 'Hüter der Verfassung in Karlsruhe. Entscheidet nur auf Antrag oder Vorlage, nach seiner Rechtsprechung, nicht nach Politik.',
    weight: 1, preferences: { ideal: {}, salience: {} }, traits: {}, memory: [],
  }];
}
