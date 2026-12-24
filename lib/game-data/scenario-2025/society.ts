import type { Actor, Organisation } from '@/lib/types/world';
import { balancedRecruitmentCost } from '@/lib/game-engine/world/organisations';
import type { Party } from '@/lib/types/enums';
import { byIssue } from './issues';

/*
 * Voter segments, party wings and media outlets of the 2025 scenario.
 * Authored estimates, not survey data. Issue order: labour, pensions_social,
 * housing, climate_energy, economy_industry, budget_taxes, infrastructure,
 * migration, security_defence, education, care_health, democracy_society, money.
 */

interface SegmentSpec {
  id: string; name: string; identity: string; weight: number;
  ideal: number[]; salience: number[];
  affinity: Record<string, number>;
  diet: Record<string, number>;
  /**
   * How much the segment punishes norm-breaking itself (0–1; L7, October 26):
   * rising with age (Frederiksen 2024) and with trust in institutions.
   * Authored estimates, to be calibrated (G14).
   */
  commitment: number;
}

const SEGMENTS: SegmentSpec[] = [
  {
    id: 'industrial_workers', name: 'Industriebeschäftigte & Gewerkschaftsmilieu', weight: 0.1,
    identity: 'Facharbeit, Tarifbindung und sichere Industriearbeitsplätze; skeptisch gegenüber schnellen Umbrüchen.',
    ideal: [0.85, 0.75, 0.6, 0.4, 0.8, 0.55, 0.65, 0.35, 0.6, 0.55, 0.65, 0.4, 0.3],
    salience: [3, 2, 1.5, 1, 3, 1, 1, 2, 1, 0.8, 1, 0.5, 1.5],
    affinity: { SPD: 0.8, CDU: 0.2, GRUNE: -0.6, FDP: -0.6, LINKE: 0, AFD: 0.6, BSW: 0.2, SSW: -3 },
    diet: { bild: 0.35, oer: 0.35, social: 0.2, faz: 0.05, taz: 0.05 },
    commitment: 0.6,
  },
  {
    id: 'precarious', name: 'Prekär Beschäftigte & Geringverdienende', weight: 0.1,
    identity: 'Knappe Budgets, unsichere Jobs, hohe Mietbelastung; wenig Vertrauen in „die da oben“.',
    ideal: [0.9, 0.85, 0.85, 0.45, 0.65, 0.75, 0.55, 0.4, 0.55, 0.6, 0.8, 0.4, 0.4],
    salience: [3, 2.5, 3, 0.7, 1, 1, 0.7, 1.8, 1, 1, 1.5, 0.5, 2],
    affinity: { SPD: 0.3, CDU: -0.4, GRUNE: -0.5, FDP: -1, LINKE: 0.5, AFD: 0.7, BSW: 0.4, SSW: -3 },
    diet: { bild: 0.35, oer: 0.25, social: 0.35, taz: 0.03, faz: 0.02 },
    commitment: 0.45,
  },
  {
    id: 'urban_academics', name: 'Akademische Großstadtmilieus', weight: 0.12,
    identity: 'Hochschulbildung, Großstadt, Klimaschutz und gesellschaftliche Offenheit als Werte.',
    ideal: [0.6, 0.55, 0.75, 0.85, 0.55, 0.6, 0.75, 0.75, 0.5, 0.8, 0.65, 0.85, 0.3],
    salience: [1, 0.8, 2.5, 3, 1, 1, 1.5, 1.5, 1, 2, 1, 2.5, 0.8],
    affinity: { SPD: 0.1, CDU: -0.2, GRUNE: 1, FDP: 0.2, LINKE: 0.5, AFD: -1.2, BSW: -0.6, SSW: -3 },
    diet: { oer: 0.3, taz: 0.2, faz: 0.2, social: 0.25, bild: 0.05 },
    commitment: 0.9,
  },
  {
    id: 'rural_middle', name: 'Ländliche Mitte', weight: 0.12,
    identity: 'Eigenheim, Auto, Verein und Mittelstand vor Ort; Misstrauen gegenüber Vorgaben aus Berlin.',
    ideal: [0.45, 0.6, 0.35, 0.3, 0.45, 0.35, 0.6, 0.25, 0.75, 0.5, 0.6, 0.3, 0.2],
    salience: [1, 1.5, 0.8, 1.5, 2, 1.5, 1.5, 3, 2, 1, 1.2, 1, 1.5],
    affinity: { SPD: -0.1, CDU: 0.7, GRUNE: -0.8, FDP: -0.2, LINKE: -0.8, AFD: 0.6, BSW: 0, SSW: -2.5 },
    diet: { bild: 0.3, oer: 0.45, social: 0.15, faz: 0.08, taz: 0.02 },
    commitment: 0.6,
  },
  {
    id: 'pensioners', name: 'Rentnerinnen & Rentner', weight: 0.3,
    identity: 'Sicherheit im Alter, verlässliche Rente und Pflege; hohe Wahlbeteiligung.',
    ideal: [0.55, 0.85, 0.5, 0.45, 0.5, 0.45, 0.55, 0.35, 0.7, 0.45, 0.8, 0.45, 0.15],
    salience: [0.5, 3, 1, 1, 1.5, 1, 1, 2.5, 2, 0.6, 3, 1, 2.5],
    affinity: { SPD: 0.6, CDU: 0.9, GRUNE: -0.4, FDP: -0.3, LINKE: -0.2, AFD: 0, BSW: 0.2, SSW: -3 },
    diet: { oer: 0.55, bild: 0.3, faz: 0.1, social: 0.03, taz: 0.02 },
    commitment: 0.85,
  },
  {
    id: 'young_adults', name: 'Junge Erwachsene', weight: 0.11,
    identity: 'Ausbildung, Studium, Berufseinstieg; Wohnungssuche und Klimakrise prägen den Blick auf Politik.',
    ideal: [0.7, 0.45, 0.85, 0.8, 0.55, 0.6, 0.7, 0.65, 0.45, 0.85, 0.55, 0.75, 0.4],
    salience: [1.5, 0.8, 3, 2.5, 1, 0.8, 1, 1.2, 1, 2.5, 0.8, 1.5, 1],
    affinity: { SPD: -0.2, CDU: -0.5, GRUNE: 0.5, FDP: 0.2, LINKE: 0.9, AFD: 0.3, BSW: -0.4, SSW: -3 },
    diet: { social: 0.6, oer: 0.15, taz: 0.1, bild: 0.1, faz: 0.05 },
    commitment: 0.45,
  },
  {
    id: 'self_employed', name: 'Selbstständige & Mittelstand', weight: 0.07,
    identity: 'Unternehmerische Freiheit, niedrige Abgaben und wenig Bürokratie.',
    ideal: [0.25, 0.4, 0.3, 0.45, 0.3, 0.2, 0.6, 0.45, 0.65, 0.6, 0.45, 0.5, 0.15],
    salience: [1.5, 1, 0.8, 1, 3, 3, 1.5, 1.5, 1.2, 1, 0.8, 0.8, 1.5],
    affinity: { SPD: -0.4, CDU: 0.9, GRUNE: 0, FDP: 0.8, LINKE: -0.9, AFD: 0.3, BSW: -0.6, SSW: -3 },
    diet: { faz: 0.35, oer: 0.3, bild: 0.15, social: 0.15, taz: 0.05 },
    commitment: 0.65,
  },
  {
    id: 'middle_families', name: 'Familien der gesellschaftlichen Mitte', weight: 0.08,
    identity: 'Kita, Schule und bezahlbares Wohnen; pragmatisch, zeitknapp, wechselbereit.',
    ideal: [0.6, 0.55, 0.7, 0.55, 0.55, 0.5, 0.65, 0.45, 0.6, 0.8, 0.7, 0.55, 0.3],
    salience: [1.5, 1, 2.5, 1.2, 1.5, 1, 1.2, 1.5, 1.2, 3, 2, 1, 1.8],
    affinity: { SPD: 0.2, CDU: 0.5, GRUNE: 0.2, FDP: -0.2, LINKE: -0.2, AFD: 0.2, BSW: -0.2, SSW: -3 },
    diet: { oer: 0.4, bild: 0.2, social: 0.25, faz: 0.1, taz: 0.05 },
    commitment: 0.7,
  },
];

/*
 * The segments as households (vision Section 7: distribution). Net household
 * income per month and the relative exposure to each distribution channel
 * (1 = like the average household) are authored estimates in the order of
 * magnitude of the Mikrozensus and the EVS; they are meant to be replaced by
 * microsimulation data. Channels: consumption (VAT, energy prices), top_income
 * (income tax at the top, solidarity surcharge, enforcement), wealth, business
 * (corporate taxes), low_wages (minimum wage), wages (contributions), pensions,
 * transfers, per_capita (per-person payments), rent (tenants), families
 * (childcare, schools), public_services (what spending cuts take away), industry
 * (who lives on jobs in manufacturing).
 */
const HOUSEHOLDS: Record<string, { netIncomeEur: number; exposure: Record<string, number> }> = {
  industrial_workers: { netIncomeEur: 3600, exposure: { consumption: 1, top_income: 0.3, wealth: 0.3, business: 0.2, low_wages: 0.5, wages: 1.3, pensions: 0.2, transfers: 0.4, per_capita: 1, rent: 0.9, families: 1, public_services: 1, industry: 3.4 } },
  precarious: { netIncomeEur: 1900, exposure: { consumption: 0.65, top_income: 0, wealth: 0, business: 0, low_wages: 3.5, wages: 0.8, pensions: 0.3, transfers: 3, per_capita: 0.9, rent: 1.4, families: 0.9, public_services: 1.2, industry: 0.9 } },
  urban_academics: { netIncomeEur: 4300, exposure: { consumption: 1.1, top_income: 1.6, wealth: 1, business: 0.8, low_wages: 0.2, wages: 1.4, pensions: 0.1, transfers: 0.2, per_capita: 0.8, rent: 1.6, families: 0.8, public_services: 0.9, industry: 0.7 } },
  rural_middle: { netIncomeEur: 3800, exposure: { consumption: 1.1, top_income: 0.7, wealth: 0.9, business: 0.8, low_wages: 0.5, wages: 1.2, pensions: 0.4, transfers: 0.4, per_capita: 1.1, rent: 0.4, families: 1.1, public_services: 1, industry: 1.2 } },
  pensioners: { netIncomeEur: 2500, exposure: { consumption: 0.8, top_income: 0.3, wealth: 1.1, business: 0.4, low_wages: 0.05, wages: 0.1, pensions: 4, transfers: 0.6, per_capita: 0.8, rent: 0.8, families: 0.1, public_services: 1, industry: 0.05 } },
  young_adults: { netIncomeEur: 2000, exposure: { consumption: 0.6, top_income: 0.1, wealth: 0.05, business: 0.05, low_wages: 2.5, wages: 0.9, pensions: 0, transfers: 1.2, per_capita: 0.7, rent: 1.6, families: 0.4, public_services: 0.9, industry: 0.7 } },
  self_employed: { netIncomeEur: 6000, exposure: { consumption: 1.5, top_income: 3.5, wealth: 5, business: 4.5, low_wages: 0.1, wages: 0.6, pensions: 0.3, transfers: 0.1, per_capita: 1, rent: 0.6, families: 0.9, public_services: 0.8, industry: 0.3 } },
  middle_families: { netIncomeEur: 4300, exposure: { consumption: 1.3, top_income: 0.6, wealth: 0.4, business: 0.3, low_wages: 0.6, wages: 1.4, pensions: 0.05, transfers: 0.6, per_capita: 1.8, rent: 1.1, families: 3, public_services: 1.1, industry: 1.1 } },
};

/**
 * How the groups the segments stand for voted on 23 February 2025 (G14):
 * Infratest dimap's exit poll for the ARD as reported by the FES analysis,
 * Statista and fowid (Arbeiter, Arbeitslose, Angestellte, Selbstständige,
 * Rentner; 18–24-year-olds). Only cells the sources give consistently; the
 * mapping of segments to occupational and age groups is approximate
 * (industrial workers ≈ Arbeiter, the precarious ≈ Arbeitslose, middle
 * families ≈ Angestellte, young adults ≈ 18–24). Percent of the segment's vote.
 */
export const SEGMENT_VOTES_2025: Record<string, Partial<Record<Party, number>>> = {
  industrial_workers: { AFD: 38 },
  precarious: { AFD: 34 },
  middle_families: { CDU: 26 },
  // Graduates: secondary sources give the Greens 23–26 % (bundestagwahlumfrage.de after FGW and Infratest; the FGW table is to be checked).
  urban_academics: { GRUNE: 25 },
  // Rentner (Infratest); the official statistics agree: the Union 31.6 % at 60–69 and 41.4 % at 70+, the SPD 24.9 % at 70+.
  self_employed: { CDU: 35 },
  pensioners: { CDU: 39, SPD: 24 },
  // 18–24: the Linke 25 % and the AfD 21 % (Infratest); Union, SPD, Greens and FDP each between 6 and 13 % (FGW).
  young_adults: { LINKE: 25, AFD: 21, GRUNE: 12 },
  // No survey splits the vote by town size; an estimate from the urban–rural gradient (the AfD stronger in the countryside, KAS),
  // so that the fit does not push the Union to half of the rural vote. To replace with data.
  rural_middle: { CDU: 33, AFD: 28 },
};

export function segmentActors(): Actor[] {
  return SEGMENTS.map(spec => ({
    id: spec.id, kind: 'voter_segment', displayName: spec.name, identity: spec.identity, weight: spec.weight,
    preferences: { ideal: byIssue(spec.ideal), salience: byIssue(spec.salience) },
    affinity: spec.affinity, mediaDiet: spec.diet, traits: { normCommitment: spec.commitment }, memory: [],
    household: HOUSEHOLDS[spec.id] ? structuredClone(HOUSEHOLDS[spec.id]) : undefined,
  }));
}

interface WingSpec {
  id: string; name: string; identity: string; weight: number;
  ideal: number[]; salience: number[];
  traits: { profileAppetite: number; pollSensitivity: number };
  reactions: { consultation: number; discipline: number };
  observed: { concession: number; cooperation: number; public_conflict: number; unilateral: number };
}

/*
 * The wings of the parties a player can lead (Level 5, October 27). Who they
 * are is public record at the start; their ideals, weights (their share of
 * the party's mood) and reactions are game estimates around the party's
 * platform, adjustable under "Modellwerte". Only the player's party has its
 * wings in the world: the others act as parties.
 */
const WINGS: Partial<Record<Party, WingSpec[]>> = {
  SPD: [
    {
      id: 'jusos', name: 'Jusos', weight: 0.3,
      identity: 'Jung, links, bewegungsnah. Erwartet ein klares sozialdemokratisches Profil und misstraut Kompromissen mit der Union.',
      ideal: [0.95, 0.8, 0.95, 0.9, 0.75, 0.9, 0.85, 0.85, 0.3, 0.95, 0.85, 0.95, 0.55],
      salience: [2, 1, 3, 2.5, 1, 2.5, 1, 2, 1, 2, 1, 2, 0.8],
      traits: { profileAppetite: 1.5, pollSensitivity: 0.6 }, reactions: { consultation: 0.5, discipline: -1 },
      observed: { concession: -1.2, cooperation: -0.2, public_conflict: 0.6, unilateral: 0.3 },
    },
    {
      id: 'seeheimer', name: 'Seeheimer Kreis', weight: 0.3,
      identity: 'Pragmatisch, wirtschafts- und sicherheitspolitisch in der Mitte. Will regieren und Wahlen gewinnen.',
      ideal: [0.65, 0.7, 0.55, 0.5, 0.6, 0.45, 0.75, 0.4, 0.8, 0.6, 0.65, 0.55, 0.25],
      salience: [1.5, 1, 1, 1, 3, 2, 2, 1.5, 2.5, 1, 1, 1, 1],
      traits: { profileAppetite: 0.3, pollSensitivity: 1.2 }, reactions: { consultation: 0.4, discipline: 0.2 },
      observed: { concession: 0.2, cooperation: 0.5, public_conflict: -0.6, unilateral: -0.4 },
    },
    {
      id: 'parlamentarische_linke', name: 'Parlamentarische Linke', weight: 0.4,
      identity: 'Traditionell links, gewerkschaftsnah. Misst die Regierung an Rente, Löhnen und Pflege.',
      ideal: [0.9, 0.9, 0.85, 0.65, 0.75, 0.8, 0.75, 0.6, 0.5, 0.8, 0.85, 0.75, 0.45],
      salience: [3, 3, 2, 1, 1, 2, 1, 1, 1, 1, 2, 1, 0.8],
      traits: { profileAppetite: 0.9, pollSensitivity: 0.9 }, reactions: { consultation: 0.5, discipline: -0.6 },
      observed: { concession: -0.8, cooperation: 0, public_conflict: 0.3, unilateral: 0.2 },
    },
  ],
  CDU: [
    {
      id: 'wirtschaftsfluegel', name: 'Wirtschaftsflügel (MIT)', weight: 0.35,
      identity: 'Mittelstands- und Wirtschaftsunion und Parlamentskreis Mittelstand, die größte Gruppe der Fraktion: Steuern und Abgaben senken, Bürokratie abbauen, die Schuldenbremse halten; misstraut neuen Sozialleistungen.',
      ideal: [0.2, 0.35, 0.25, 0.35, 0.25, 0.15, 0.55, 0.3, 0.75, 0.5, 0.4, 0.4, 0.1],
      salience: [2, 1.2, 1, 1.2, 3, 3, 1.5, 1.5, 1.5, 1, 1, 0.8, 1.5],
      traits: { profileAppetite: 0.6, pollSensitivity: 1 }, reactions: { consultation: 0.4, discipline: 0 },
      observed: { concession: -0.4, cooperation: 0.3, public_conflict: -0.2, unilateral: 0 },
    },
    {
      id: 'csu', name: 'CSU-Landesgruppe', weight: 0.2,
      identity: 'Die bayerische Schwesterpartei mit eigener Landesgruppe im Bundestag: harte Linie in der Migration, Mütterrente, Pendlerpauschale und Agrardiesel; vertritt bayerische Interessen und tritt im Bund selbstbewusst auf.',
      ideal: [0.4, 0.6, 0.35, 0.3, 0.4, 0.3, 0.6, 0.15, 0.8, 0.45, 0.55, 0.3, 0.15],
      salience: [1, 2, 1, 1.2, 2, 1.5, 1.5, 3, 2, 1, 1, 1.2, 1],
      traits: { profileAppetite: 1.2, pollSensitivity: 1.2 }, reactions: { consultation: 0.4, discipline: -0.4 },
      observed: { concession: -0.6, cooperation: 0.2, public_conflict: 0.4, unilateral: 0.2 },
    },
    {
      id: 'cda', name: 'Christlich-Demokratische Arbeitnehmerschaft (CDA)', weight: 0.2,
      identity: 'Der Sozialflügel in der Tradition der katholischen Soziallehre: Tarifbindung, Rente und Pflege; die Brücke der Union zu Gewerkschaften und SPD.',
      ideal: [0.55, 0.65, 0.5, 0.45, 0.45, 0.4, 0.6, 0.35, 0.75, 0.55, 0.65, 0.45, 0.2],
      salience: [3, 3, 1.5, 1, 1.2, 1, 1, 1, 1, 1, 2, 1, 1],
      traits: { profileAppetite: 0.4, pollSensitivity: 1 }, reactions: { consultation: 0.5, discipline: 0.2 },
      observed: { concession: 0.2, cooperation: 0.5, public_conflict: -0.5, unilateral: -0.3 },
    },
    {
      id: 'junge_union', name: 'Junge Union', weight: 0.25,
      identity: 'Die gemeinsame Jugendorganisation von CDU und CSU: Generationengerechtigkeit, keine Rentenversprechen auf Kosten der Jüngeren, Digitalisierung und eine klare Linie in der Migration.',
      ideal: [0.3, 0.3, 0.4, 0.45, 0.35, 0.2, 0.6, 0.2, 0.8, 0.65, 0.45, 0.4, 0.15],
      salience: [1, 3, 1.2, 1, 1.5, 2, 1, 1.5, 1.2, 2, 0.8, 1, 1],
      traits: { profileAppetite: 1.3, pollSensitivity: 0.7 }, reactions: { consultation: 0.5, discipline: -0.8 },
      observed: { concession: -1, cooperation: -0.2, public_conflict: 0.5, unilateral: 0.3 },
    },
  ],
  GRUNE: [
    {
      id: 'realos', name: 'Realos', weight: 0.5,
      identity: 'Der pragmatische Flügel um die Regierungsmitglieder der Ampel: regierungswillig, wirtschafts- und sicherheitspolitisch in der Mitte, Klimaschutz auch mit Marktinstrumenten.',
      ideal: [0.6, 0.55, 0.65, 0.9, 0.55, 0.55, 0.8, 0.7, 0.75, 0.8, 0.65, 0.85, 0.3],
      salience: [1, 1, 1.2, 3, 2, 1.5, 1.5, 1.5, 2, 1.2, 1, 1.5, 0.8],
      traits: { profileAppetite: 0.4, pollSensitivity: 1.3 }, reactions: { consultation: 0.4, discipline: 0.2 },
      observed: { concession: 0.2, cooperation: 0.5, public_conflict: -0.6, unilateral: -0.4 },
    },
    {
      id: 'gruene_parteilinke', name: 'Parteilinke', weight: 0.35,
      identity: 'Der linke Flügel: Klimaschutz mit sozialem Ausgleich, höhere Beiträge großer Vermögen, eine humanitäre Asylpolitik; misstraut Kompromissen bei Migration und Schuldenbremse.',
      ideal: [0.8, 0.75, 0.85, 0.95, 0.7, 0.85, 0.8, 0.95, 0.45, 0.9, 0.85, 0.95, 0.45],
      salience: [1.5, 1.2, 2, 3, 1, 2, 1, 2.5, 1, 1.2, 1, 2, 0.8],
      traits: { profileAppetite: 1, pollSensitivity: 0.8 }, reactions: { consultation: 0.5, discipline: -0.6 },
      observed: { concession: -0.8, cooperation: 0, public_conflict: 0.3, unilateral: 0.2 },
    },
    {
      id: 'gruene_jugend', name: 'Grüne Jugend', weight: 0.15,
      identity: 'Die Jugendorganisation, im Herbst 2024 nach dem Austritt ihres Bundesvorstands neu aufgestellt: konsequenter Klimaschutz, Umverteilung, offene Migrationspolitik, Skepsis gegenüber Aufrüstung.',
      ideal: [0.9, 0.8, 0.95, 1, 0.75, 0.95, 0.85, 1, 0.25, 0.95, 0.9, 1, 0.55],
      salience: [1.5, 1, 2.5, 3, 1, 2, 1, 2.5, 1.2, 1.2, 1, 2, 0.8],
      traits: { profileAppetite: 1.5, pollSensitivity: 0.6 }, reactions: { consultation: 0.5, discipline: -1 },
      observed: { concession: -1.2, cooperation: -0.2, public_conflict: 0.6, unilateral: 0.3 },
    },
  ],
  LINKE: [
    {
      id: 'bewegungslinke', name: 'Bewegungslinke', weight: 0.45,
      identity: 'Organisieren an der Haustür, im Betrieb und in Mieterinitiativen; Umverteilung und Mietendeckel. Prägt die Partei seit dem Neuanfang 2024.',
      ideal: [0.95, 0.95, 1, 0.85, 0.85, 0.95, 0.85, 0.9, 0.1, 0.9, 0.95, 0.9, 0.7],
      salience: [2.5, 2, 3, 1, 1, 2.5, 1, 1.2, 1, 1, 1.5, 1, 1.2],
      traits: { profileAppetite: 1.2, pollSensitivity: 0.8 }, reactions: { consultation: 0.6, discipline: -0.6 },
      observed: { concession: -0.8, cooperation: 0, public_conflict: 0.4, unilateral: 0.2 },
    },
    {
      id: 'reformer', name: 'Reformer (Forum Demokratischer Sozialismus)', weight: 0.35,
      identity: 'Pragmatisch und regierungserfahren, verankert in den ostdeutschen Landesverbänden und in Landesregierungen (Thüringen, Berlin, Bremen, Mecklenburg-Vorpommern): Rente, Löhne und die Interessen des Ostens.',
      ideal: [0.85, 0.9, 0.85, 0.7, 0.8, 0.8, 0.85, 0.75, 0.3, 0.85, 0.9, 0.8, 0.6],
      salience: [2, 3, 1.5, 1, 1.5, 1.5, 1.5, 1, 1, 1, 2, 1, 1],
      traits: { profileAppetite: 0.4, pollSensitivity: 1.2 }, reactions: { consultation: 0.4, discipline: 0.2 },
      observed: { concession: 0.2, cooperation: 0.5, public_conflict: -0.5, unilateral: -0.3 },
    },
    {
      id: 'linksjugend', name: 'Linksjugend [\'solid] und SDS', weight: 0.2,
      identity: 'Jung, aktivistisch, antimilitaristisch; im Wahlkampf 2025 stark gewachsen. Misstraut jeder Annäherung an die Mitte.',
      ideal: [1, 0.95, 1, 0.95, 0.9, 1, 0.9, 1, 0.05, 0.95, 0.95, 0.95, 0.8],
      salience: [2, 1.5, 3, 2, 1, 2, 1, 2, 2, 1.2, 1, 1.5, 1],
      traits: { profileAppetite: 1.5, pollSensitivity: 0.6 }, reactions: { consultation: 0.5, discipline: -1 },
      observed: { concession: -1.2, cooperation: -0.2, public_conflict: 0.6, unilateral: 0.3 },
    },
  ],
  AFD: [
    {
      id: 'afd_voelkisch', name: 'Völkisches Lager', weight: 0.45,
      identity: 'Hervorgegangen aus dem 2020 formal aufgelösten „Flügel“, den das Bundesamt für Verfassungsschutz als gesichert rechtsextremistisch einstufte; stark in den ostdeutschen Landesverbänden, sozialpolitisch etatistisch, gegen eine Annäherung an die Union.',
      ideal: [0.5, 0.7, 0.4, 0.02, 0.5, 0.35, 0.45, 0, 0.6, 0.25, 0.55, 0, 0.15],
      salience: [1, 2, 1, 1.5, 1.2, 1, 1, 3, 1.5, 1, 1, 2.5, 1.5],
      traits: { profileAppetite: 1.4, pollSensitivity: 0.6 }, reactions: { consultation: 0.4, discipline: -0.8 },
      observed: { concession: -1.2, cooperation: -0.3, public_conflict: 0.6, unilateral: 0.4 },
    },
    {
      id: 'afd_nationalkonservative', name: 'Nationalkonservative', weight: 0.55,
      identity: 'Die westdeutsch geprägten, wirtschaftsliberalen und nationalkonservativen Teile der Partei: Steuersenkungen, Schuldenbremse, ein strikter Migrationskurs; suchen eine Machtoption mit der Union.',
      ideal: [0.3, 0.5, 0.3, 0.08, 0.3, 0.1, 0.45, 0.03, 0.8, 0.35, 0.45, 0.1, 0.05],
      salience: [1, 1.2, 1, 2, 2, 2.5, 1, 3, 1.5, 1, 1, 1.5, 1.5],
      traits: { profileAppetite: 0.6, pollSensitivity: 1.1 }, reactions: { consultation: 0.4, discipline: 0 },
      observed: { concession: -0.2, cooperation: 0.3, public_conflict: -0.2, unilateral: 0 },
    },
  ],
};

/** The parties a player can lead: those with wings and people of their own. */
export const PLAYABLE_PARTIES = Object.keys(WINGS) as Party[];

/** The wings of the player's party (only they are actors in the world). */
export function wingActors(player: Party = 'SPD'): Actor[] {
  return (WINGS[player] ?? []).map(spec => ({
    id: spec.id, kind: 'wing', party: player, displayName: spec.name, weight: spec.weight, identity: spec.identity,
    preferences: { ideal: byIssue(spec.ideal), salience: byIssue(spec.salience) },
    traits: { ...spec.traits }, reactions: { ...spec.reactions }, observedReactions: { ...spec.observed },
    memory: [],
  }));
}

/**
 * `editorialLine` (0–1): how far an outlet judges a change by its direction
 * rather than by where it ends (`outletAgreement`). The three papers argue a
 * line in their commentary and campaigns; the public broadcasters are bound
 * to objectivity, impartiality and balance (§ 26 Abs. 2 MStV) and social
 * media have no editor, so both judge only the end point. Authored estimates
 * (December 22, 2026).
 *
 * `gatekeeping` (0–1): how far a newsroom keeps a party that all others
 * exclude outside the legitimate debate (`toneCeiling`, assumption
 * `media_firewall`). Every outlet with a newsroom does; social media have
 * none, and the excluded parties reach their voters there.
 *
 * `userVoice` and `echo` (0–1, December 22, 2026): social media carry what
 * their users post, not an editorial lens (`withUsersTone` in
 * `world/platforms.ts`: the voter segments with social media in their diet,
 * each reading a story by its own ideal), and show each group mostly its own
 * side's reaction as far as the player's assumption `social_echo` says
 * (`echoOf`). Their ideal of 0.5 stays only for saves from before.
 */
interface OutletSpec { id: string; name: string; identity: string; ideal: number[]; engagement: number; skepticism: number; candour: number; editorialLine: number; gatekeeping: number; userVoice?: number; echo?: number }

const OUTLETS: OutletSpec[] = [
  { id: 'bild', name: 'BILD', identity: 'Boulevard: emotional, populistisch, nah am „kleinen Mann“.', ideal: [0.6, 0.8, 0.6, 0.2, 0.5, 0.35, 0.55, 0.2, 0.8, 0.5, 0.7, 0.3, 0.15], engagement: 0.8, skepticism: 0.6, candour: -0.2, editorialLine: 0.7, gatekeeping: 1 },
  { id: 'taz', name: 'taz', identity: 'Links-alternativ, ironisch, sozial- und klimapolitisch fordernd.', ideal: [0.9, 0.8, 0.9, 0.95, 0.7, 0.9, 0.8, 0.9, 0.2, 0.9, 0.85, 0.95, 0.55], engagement: 0.4, skepticism: 0.5, candour: 0.1, editorialLine: 0.7, gatekeeping: 1 },
  { id: 'faz', name: 'FAZ', identity: 'Konservativ-liberal, ordnungspolitisch, nüchtern.', ideal: [0.3, 0.4, 0.3, 0.5, 0.3, 0.2, 0.6, 0.4, 0.7, 0.6, 0.4, 0.55, 0.05], engagement: 0.2, skepticism: 0.7, candour: 0.2, editorialLine: 0.7, gatekeeping: 1 },
  { id: 'oer', name: 'ARD/ZDF', identity: 'Öffentlich-rechtlich, ausgewogen, Nachrichtenwert vor Zuspitzung.', ideal: [0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 0.3], engagement: 0.1, skepticism: 0.3, candour: 0.4, editorialLine: 0, gatekeeping: 1 },
  { id: 'social', name: 'Soziale Medien', identity: 'Plattformlogik: Reichweite durch Zuspitzung, Konflikt und Emotion.', ideal: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], engagement: 1, skepticism: 0.5, candour: -0.1, editorialLine: 0, gatekeeping: 0, userVoice: 1, echo: 1 },
];

export function outletActors(): Actor[] {
  return OUTLETS.map(spec => ({
    id: spec.id, kind: 'media_outlet', displayName: spec.name, identity: spec.identity, weight: 1,
    preferences: { ideal: byIssue(spec.ideal), salience: byIssue(new Array(13).fill(1)) },
    traits: { engagement: spec.engagement, skepticism: spec.skepticism, candour: spec.candour, editorialLine: spec.editorialLine, gatekeeping: spec.gatekeeping, ...(spec.userVoice ? { userVoice: spec.userVoice } : {}), ...(spec.echo ? { echo: spec.echo } : {}) },
    memory: [],
  }));
}

/*
 * Interest groups as organisations (L10, T1). Members are counted at the
 * start of 2025; who could join, what taking part costs and what is left for
 * campaigns are estimates with a wide range (about half to double). Every
 * group starts in balance: its outreach wins as many members as it loses
 * (`balancedRecruitmentCost`), its fund holds three full campaigns and its
 * contributions pay for about seven a year
 * (the large groups launched six to nine a year in self-play before this). Real trends are not in the start
 * (the DGB unions lost 1.5 % in 2024). Sources, read December 23, 2026:
 * dgb.de (Mitgliederzahlen: 5,578,915 on December 31, 2024), mieterbund.de
 * (about 1.25 million member households), hausundgrund.de (about 957,000
 * members), Lobbyregister R001964 (VdK: over 2.2 million) and R000534 (BDI:
 * more than 100,000 firms). SoVD's 0.6 million are an estimate.
 */
interface OrganisationSpec { unit: Organisation['unit']; members: number; eligible: number; organisingEur: number; participationCost: number; acceptableCost: number; turnover: number }
const OUTREACH_SHARE = 0.4;
const CAMPAIGNS_IN_FUND = 3;
const CAMPAIGNS_A_MONTH = 0.6;

function organisationOf(spec: OrganisationSpec): Organisation {
  const campaignCost = spec.members * spec.organisingEur / 1000 * (1 - OUTREACH_SHARE) / CAMPAIGNS_A_MONTH;
  const terms = { ...spec, outreachShare: OUTREACH_SHARE, campaignCost, fund: CAMPAIGNS_IN_FUND * campaignCost };
  return { ...terms, recruitmentCost: balancedRecruitmentCost(terms) };
}

/*
 * Interest groups (vision 4.3): they speak for distribution channels and lean
 * towards parties (`affinity`). When a bill touches their channels they
 * campaign for or against it in public and press their allies in parliament.
 * Their weight is their campaigning strength at the start. Authored estimates.
 */
const GROUPS: { id: string; name: string; identity: string; weight: number; interests: Record<string, number>; affinity: Record<string, number>; organisation?: OrganisationSpec }[] = [
  {
    // Not a distribution channel: the group judges a bill by the advantage it gives its author in the rules of competition (L7, October 26).
    id: 'zivilgesellschaft', name: 'Bündnisse für Demokratie', weight: 0.6,
    identity: 'Kirchen, Gewerkschaftsjugend, Campact, „Omas gegen Rechts“ und lokale Bündnisse: Sie gehen auf die Straße, wenn eine Partei die Regeln des Wettbewerbs zu ihren Gunsten ändern will – wie im Januar 2024 nach den Correctiv-Recherchen.',
    interests: { rules_of_competition: 1 },
    affinity: { SPD: 0.7, GRUNE: 0.8, LINKE: 0.7, CDU: 0.5, FDP: 0.5, BSW: 0.2 },
  },
  {
    id: 'wirtschaftsverbaende', name: 'Wirtschaftsverbände', weight: 0.8,
    identity: 'BDI, BDA und Familienunternehmer: niedrige Steuern und Abgaben, Schutz von Betriebsvermögen, Flexibilität am Arbeitsmarkt.',
    interests: { business: 1, wealth: 0.8, top_income: 0.6, consumption: 0.2, low_wages: -0.5, wages: -0.3, industry: 0.7 },
    affinity: { CDU: 1, FDP: 1, AFD: 0.2, SPD: 0.1 },
    organisation: { unit: 'Unternehmen', members: 100, eligible: 3400, organisingEur: 25, participationCost: 200, acceptableCost: 200, turnover: 0.004 },
  },
  {
    id: 'gewerkschaften', name: 'Gewerkschaften', weight: 0.7,
    identity: 'DGB und Einzelgewerkschaften: gute Löhne, Tarifbindung, starke Sozialversicherung und Beiträge großer Vermögen.',
    interests: { low_wages: 1, wages: 1, pensions: 0.5, transfers: 0.4, public_services: 0.6, top_income: -0.4, wealth: -0.4, business: -0.2, industry: 1 },
    affinity: { SPD: 1, LINKE: 0.8, GRUNE: 0.5, CDU: 0.2 },
    organisation: { unit: 'Personen', members: 5579, eligible: 42000, organisingEur: 0.4, participationCost: 25, acceptableCost: 25, turnover: 0.005 },
  },
  {
    id: 'sozialverbaende', name: 'Sozialverbände', weight: 0.5,
    identity: 'VdK und SoVD: sichere Renten, auskömmliche Grundsicherung, bezahlbares Leben für Ältere und Menschen mit wenig Geld.',
    interests: { pensions: 1, transfers: 1, public_services: 0.8, consumption: 0.5, wealth: -0.3 },
    affinity: { SPD: 0.8, LINKE: 0.8, GRUNE: 0.5, CDU: 0.4 },
    organisation: { unit: 'Personen', members: 2800, eligible: 25000, organisingEur: 0.4, participationCost: 8, acceptableCost: 15, turnover: 0.005 },
  },
  {
    id: 'mieterbund', name: 'Deutscher Mieterbund', weight: 0.3,
    identity: 'Interessen der Mieterinnen und Mieter: Schutz vor Mietsteigerungen, mehr bezahlbare Wohnungen.',
    interests: { rent: 1, consumption: 0.2, tenant_control: 1 },
    affinity: { SPD: 0.7, GRUNE: 0.7, LINKE: 0.8 },
    organisation: { unit: 'Haushalte', members: 1250, eligible: 21800, organisingEur: 0.5, participationCost: 12, acceptableCost: 15, turnover: 0.007 },
  },
  {
    id: 'eigentuemer', name: 'Haus & Grund', weight: 0.4,
    identity: 'Private Haus- und Wohnungseigentümer: Schutz des Eigentums, gegen Mietregulierung und Vermögensteuer.',
    interests: { wealth: 1, rent: -1, tenant_control: -1 },
    affinity: { CDU: 0.8, FDP: 0.8, AFD: 0.3 },
    organisation: { unit: 'Haushalte', members: 957, eligible: 19500, organisingEur: 0.7, participationCost: 10, acceptableCost: 20, turnover: 0.005 },
  },
];

export function interestGroupActors(): Actor[] {
  return GROUPS.map(group => ({
    id: group.id, kind: 'interest_group', displayName: group.name, identity: group.identity, weight: group.weight,
    preferences: { ideal: {}, salience: {} }, affinity: group.affinity, interests: group.interests, traits: {}, memory: [],
    ...(group.organisation ? { organisation: organisationOf(group.organisation) } : {}),
  }));
}
