import type {
  CostEffect, IncidenceEffect, Institution, LegalLevel, ParameterDefinition, PositionEffect, ProblemEffect, RevenueEffect, ReviewRule, InstitutionMedia,
  InstitutionStage, ProcedureRule, EmissionsEffect, HousingDelivery, HousingTransfer, ParticipationRight,
} from '@/lib/types/world';
import { AMENDMENT_OVERRIDES, DEFAULT_AMENDMENT } from './parliament';

/*
 * Institutions of the 2025 scenario: the rules and programmes the player and
 * other actors can change. Reference values describe February 2025.
 *
 * Position and problem effects are declarative mechanics (data model 2.6):
 * they say what a rule means for the world, never how voters react. All
 * magnitudes are authored first estimates; contested ones are scaled by
 * assumptions (see assumptions.ts).
 */

interface Spec {
  id: string; label: string; description: string; legalLevel: LegalLevel; issue: string;
  parameters: Record<string, ParameterDefinition>;
  lag: number;
  positions?: PositionEffect[];
  problems?: ProblemEffect[];
  costs?: CostEffect[];
  revenues?: RevenueEffect[];
  incidence?: IncidenceEffect[];
  /** How far the rule moves the emissions of sectors (October 28). */
  emissions?: EmissionsEffect[];
  /** The rule's money builds homes (L10, T2). */
  delivery?: HousingDelivery;
  /** Homes change owner by the rule (L10, T2). */
  transfer?: HousingTransfer;
  /** The rule gives people a say where they live (L10, T2). */
  participation?: ParticipationRight;
  review?: ReviewRule[];
  /** A party statute: the party whose conference alone can change it. */
  party?: string;
  /** A rule that governs a media outlet (L7). */
  media?: InstitutionMedia;
  /** How the rule shapes the stages of procedures (Level 5). */
  procedureRules?: ProcedureRule[];
  /** A stage the rule adds to procedures while in force. */
  stage?: InstitutionStage;
}

const p = (label: string, unit: string, reference: number, min: number, max: number): ParameterDefinition => ({ label, unit, reference, min, max });

const SPECS: Spec[] = [
  {
    id: 'minimum_wage', label: 'Gesetzlicher Mindestlohn', legalLevel: 'statute', issue: 'labour', lag: 6,
    description: 'Lohnuntergrenze pro Stunde nach dem Mindestlohngesetz.',
    parameters: { hourlyEur: p('Mindestlohn', '€/h', 12.82, 8, 20) },
    positions: [{ issue: 'labour', parameter: 'hourlyEur', perUnit: 0.04 }],
    problems: [
      { issue: 'labour', parameter: 'hourlyEur', perUnit: -0.0012 },
      { issue: 'economy_industry', parameter: 'hourlyEur', perUnit: 0.0008, assumption: 'minimum_wage_employment' },
    ],
    // About 7 bn € more gross wages per euro per hour (authored estimate), for low-wage households.
    incidence: [{ parameter: 'hourlyEur', channel: 'low_wages', eurPerUnit: 170 }],
  },
  {
    // Mandated works councils since 1952, wider since 1972. Today's 0.4 is their reach: 37 % of private employees in firms with five or more
    // have one (7 % of these firms; IAB-Betriebspanel 2024, WSI-Mitteilungen 4/2025). 28 million employees in such firms: an authored estimate.
    // Towards 1: the unions' draft of April 6, 2022 (easier founding, protection of those who start one, a say in training, staffing and closures).
    id: 'works_councils', label: 'Mitbestimmung im Betrieb', legalLevel: 'statute', issue: 'labour', lag: 24,
    description: 'Wie leicht Beschäftigte einen Betriebsrat gründen und worüber er mitentscheidet. Bei 0 gibt es keine Betriebsräte, heute (0,4) hat gut ein Drittel der Beschäftigten in privaten Betrieben ab fünf Personen einen, bei 1 fast jeder Betrieb, auch mit Mitsprache bei Personal und Standorten. Mitglied einer Gewerkschaft wird dadurch niemand.',
    parameters: { say: p('Mitbestimmung', 'Index 0–1', 0.4, 0, 1) },
    positions: [{ issue: 'labour', parameter: 'say', perUnit: 0.25 }],
    // Fewer dismissals and quits where there is a council; what it means for firms is contested (Jirjahn and Smith 2017, a survey of the German evidence). Sizes: authored estimates.
    problems: [
      { issue: 'labour', parameter: 'say', perUnit: -0.002 },
      { issue: 'economy_industry', parameter: 'say', perUnit: 0.0015, assumption: 'works_council_firms' },
    ],
    participation: { parameter: 'say', people: 28000, group: 'gewerkschaften', against: ['wirtschaftsverbaende'], assumption: 'workplace_say', body: 'Betriebsräte', place: 'in Betrieben mit Betriebsrat' },
  },
  {
    id: 'rent_regulation', label: 'Mietpreisbremse & Mieterschutz', legalLevel: 'statute', issue: 'housing', lag: 3,
    description: 'Begrenzt Mietsteigerungen bei Neuvermietung und im Bestand.',
    parameters: { strictness: p('Regulierungsstärke', 'Index 0–1', 0.4, 0, 1) },
    positions: [{ issue: 'housing', parameter: 'strictness', perUnit: 0.3 }],
    problems: [
      { issue: 'housing', parameter: 'strictness', perUnit: -0.006 },
      { issue: 'housing', parameter: 'strictness', perUnit: 0.012, assumption: 'rent_control_supply' },
    ],
    // Tenants pay less, landlords receive less (authored: 10 bn € per unit of strictness).
    incidence: [{ parameter: 'strictness', channel: 'rent', eurPerUnit: 240 }, { parameter: 'strictness', channel: 'wealth', eurPerUnit: -240 }],
  },
  {
    id: 'public_housing', label: 'Gemeinnütziger und kommunaler Wohnungsbau', legalLevel: 'statute', issue: 'housing', lag: 18,
    description: 'Zusätzliche Bundesmittel für dauerhaft bezahlbare Wohnungen.',
    parameters: { bnPerYear: p('Zusätzliche Mittel', 'Mrd. €/Jahr', 0, 0, 20), bindingYears: p('Mietbindung neuer Wohnungen', 'Jahre', 30, 10, 99) },
    positions: [{ issue: 'housing', parameter: 'bnPerYear', perUnit: 0.015 }],
    // Per bn € a year of homes finished (10,000 a year): about 550,000 homes, the shortage the Pestel institute names for 2025, would nearly end the problem.
    problems: [{ issue: 'housing', parameter: 'bnPerYear', perUnit: -0.0012 }],
    // A grant of about 100,000 € a home (2024: 90,000 €, 2025: 96,000 € for a new social home beside a loan, BT-Drs. 21/7212; 82 % bound for at least 30 years).
    // Owners and the rent a bound home saves (about 65 m² at 3.80 €/m² below new lettings) are authored estimates.
    delivery: { parameter: 'bnPerYear', binding: 'bindingYears', homesPerBn: 10, owners: { public: 0.6, cooperative: 0.4 }, rentReliefEur: 250 },
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'investment' }],
  },
  {
    id: 'public_home_trade', label: 'Ankauf und Verkauf öffentlicher Wohnungen', legalLevel: 'statute', issue: 'housing', lag: 6,
    description: 'Bundesmittel, mit denen Kommunen und Länder Wohnungen von privaten Vermietern kaufen, und Vorgaben, wie viele sie verkaufen. Beides ändert, wem Wohnungen gehören; gebaut wird dadurch keine.',
    parameters: { purchaseBn: p('Mittel für Ankäufe', 'Mrd. €/Jahr', 0, 0, 20), saleThousand: p('Verkäufe an Private', 'Tsd. Wohnungen/Jahr', 0, 0, 200) },
    positions: [{ issue: 'housing', parameter: 'purchaseBn', perUnit: 0.01 }, { issue: 'housing', parameter: 'saleThousand', perUnit: -0.0008 }],
    // A home that changes owner eases or adds to the housing problem only by its rent: next to a new bound home (public_housing) half × 60 € of 250 €.
    problems: [{ issue: 'housing', parameter: 'purchaseBn', perUnit: -0.000086 }, { issue: 'housing', parameter: 'saleThousand', perUnit: 0.0000144 }],
    // Berlin's companies paid about 2.46 bn € for some 14,750 homes in 2021 (Senate press release, September 17, 2021): 167,000 € each, used for both directions.
    // Rents: public and non-profit landlords 6.3 €/m², private ones 7.2 (Zensus 2022, Rosa-Luxemburg-Stiftung, February 14, 2025), on about 65 m².
    transfer: { purchase: 'purchaseBn', sale: 'saleThousand', homesPerBn: 6, rentReliefEur: 60 },
    costs: [{ parameter: 'purchaseBn', bnPerUnit: 1, line: 'investment' }],
    // Proceeds go to the Länder and their municipalities, which own nearly all public homes. No tax: marked like enforcement, so that no party counts it as a tax increase.
    revenues: [{ parameter: 'saleThousand', bnPerUnit: 1 / 6, level: 'laender', enforcement: true }],
  },
  {
    id: 'tenant_councils', label: 'Mieterräte in öffentlichen Wohnungen', legalLevel: 'statute', issue: 'housing', lag: 12,
    description: 'Mieterinnen und Mieter von Kommunen, Ländern und Bund wählen Räte. Bei 0,5 werden sie gehört, bei 1 sitzen sie im Aufsichtsrat und entscheiden bei Modernisierung und Miethöhe mit. Berlin hat solche Räte seit 2016. Die Räte machen Organisieren leichter; Mitglied im Mieterbund wird dadurch niemand.',
    parameters: { say: p('Mitbestimmung', 'Index 0–1', 0, 0, 1) },
    positions: [{ issue: 'housing', parameter: 'say', perUnit: 0.06 }],
    participation: { parameter: 'say', owners: ['public'], group: 'mieterbund' },
  },
  {
    id: 'climate_social_fund', label: 'Sozialer Klimafonds (Klimageld)', legalLevel: 'statute', issue: 'climate_energy', lag: 6,
    description: 'Pro-Kopf-Rückzahlung aus den CO₂-Einnahmen.',
    parameters: { perCapitaEur: p('Klimageld', '€/Person/Jahr', 0, 0, 300) },
    positions: [
      { issue: 'climate_energy', parameter: 'perCapitaEur', perUnit: 0.0005 },
      { issue: 'pensions_social', parameter: 'perCapitaEur', perUnit: 0.0002 },
    ],
    problems: [{ issue: 'climate_energy', parameter: 'perCapitaEur', perUnit: -0.00004 }],
    costs: [{ parameter: 'perCapitaEur', bnPerUnit: 0.084, line: 'social', channel: 'per_capita' }],
  },
  {
    id: 'retrofit_programme', label: 'Sanierungsoffensive für Gebäude', legalLevel: 'statute', issue: 'climate_energy', lag: 12,
    description: 'Förderung energetischer Sanierung und Heizungstausch.',
    parameters: { bnPerYear: p('Zusätzliche Förderung', 'Mrd. €/Jahr', 0, 0, 20) },
    positions: [{ issue: 'climate_energy', parameter: 'bnPerYear', perUnit: 0.012 }],
    problems: [{ issue: 'climate_energy', parameter: 'bnPerYear', perUnit: -0.0009 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'other', channel: 'wealth' }],
    // 20 bn € a year more: about 8 % less in buildings once the work is done (authored estimate).
    emissions: [{ sector: 'buildings', parameter: 'bnPerYear', perUnit: -0.004 }],
  },
  {
    id: 'heating_transition', label: 'Gebäudeenergiegesetz (Wärmewende)', legalLevel: 'statute', issue: 'climate_energy', lag: 3,
    description: 'Tempo der Umstellung auf klimafreundliche Heizungen.',
    parameters: { pace: p('Umstellungstempo', 'Index 0–1', 0.7, 0, 1) },
    positions: [{ issue: 'climate_energy', parameter: 'pace', perUnit: 0.25 }],
    problems: [{ issue: 'climate_energy', parameter: 'pace', perUnit: 0.004 }],
    // Repealing the law (pace 0) leaves about 8 % more in buildings; the full pace about 4 % less (authored estimate).
    emissions: [{ sector: 'buildings', parameter: 'pace', perUnit: -0.12 }],
  },
  {
    id: 'energy_relief', label: 'Energiepreisentlastung', legalLevel: 'statute', issue: 'climate_energy', lag: 2,
    description: 'Senkung von Stromsteuer und Netzentgelten.',
    parameters: { bnPerYear: p('Entlastungsvolumen', 'Mrd. €/Jahr', 0, 0, 30) },
    positions: [
      { issue: 'economy_industry', parameter: 'bnPerYear', perUnit: 0.004 },
      { issue: 'pensions_social', parameter: 'bnPerYear', perUnit: 0.002 },
    ],
    problems: [{ issue: 'climate_energy', parameter: 'bnPerYear', perUnit: -0.001 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'other', channel: 'consumption' }],
  },
  {
    id: 'industrial_aid', label: 'Standort- und Transformationshilfen', legalLevel: 'statute', issue: 'economy_industry', lag: 3,
    description: 'Hilfen für Industriestandorte, optional mit Beschäftigungsauflagen.',
    parameters: {
      bnPerYear: p('Hilfsvolumen', 'Mrd. €/Jahr', 0, 0, 30),
      conditionality: p('Beschäftigungsauflagen', 'Index 0–1', 0.3, 0, 1),
    },
    positions: [
      { issue: 'economy_industry', parameter: 'bnPerYear', perUnit: 0.01 },
      { issue: 'labour', parameter: 'conditionality', perUnit: 0.1 },
    ],
    problems: [
      { issue: 'economy_industry', parameter: 'bnPerYear', perUnit: -0.001 },
      { issue: 'labour', parameter: 'conditionality', perUnit: -0.002 },
    ],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'other' }],
  },
  {
    id: 'retraining', label: 'Qualifizierungsoffensive', legalLevel: 'statute', issue: 'economy_industry', lag: 12,
    description: 'Weiterbildung und Umschulung im Strukturwandel.',
    parameters: { bnPerYear: p('Mittel', 'Mrd. €/Jahr', 0, 0, 10) },
    positions: [
      { issue: 'labour', parameter: 'bnPerYear', perUnit: 0.01 },
      { issue: 'economy_industry', parameter: 'bnPerYear', perUnit: 0.008 },
    ],
    problems: [
      { issue: 'economy_industry', parameter: 'bnPerYear', perUnit: -0.0012 },
      { issue: 'labour', parameter: 'bnPerYear', perUnit: -0.001 },
    ],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'social' }],
  },
  {
    id: 'infrastructure_fund', label: 'Sondervermögen Infrastruktur', legalLevel: 'constitution', issue: 'infrastructure', lag: 12,
    description: 'Kreditfinanzierte Investitionen in Brücken, Schienen, Netze und Schulen aus dem Sondervermögen von 500 Mrd. € über zwölf Jahre (Art. 143h GG). Der Parameter beschleunigt den Abfluss; ein größerer Rahmen verlangt eine Grundgesetzänderung.',
    parameters: { bnPerYear: p('Zusätzlicher Abfluss', 'Mrd. €/Jahr', 0, 0, 25) },
    positions: [
      { issue: 'infrastructure', parameter: 'bnPerYear', perUnit: 0.004 },
      { issue: 'budget_taxes', parameter: 'bnPerYear', perUnit: 0.002 },
    ],
    problems: [{ issue: 'infrastructure', parameter: 'bnPerYear', perUnit: -0.0001 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'special_fund' }],
  },
  {
    id: 'rail_investment', label: 'Schieneninvestitionen', legalLevel: 'statute', issue: 'infrastructure', lag: 18,
    description: 'Zusätzliche Mittel für Netz, Takt und Bahnhöfe.',
    parameters: { bnPerYear: p('Zusätzliche Mittel', 'Mrd. €/Jahr', 0, 0, 20) },
    positions: [
      { issue: 'infrastructure', parameter: 'bnPerYear', perUnit: 0.008 },
      { issue: 'climate_energy', parameter: 'bnPerYear', perUnit: 0.004 },
    ],
    problems: [{ issue: 'infrastructure', parameter: 'bnPerYear', perUnit: -0.0006 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'investment' }],
    // Rail takes traffic from the road slowly: 20 bn € a year about 3 % less in transport (authored estimate).
    emissions: [{ sector: 'transport', parameter: 'bnPerYear', perUnit: -0.0015 }],
  },
  {
    id: 'deutschland_ticket', label: 'Deutschlandticket', legalLevel: 'statute', issue: 'infrastructure', lag: 2,
    description: 'Bundesweites Nahverkehrsticket; Preis und Bundeszuschuss.',
    parameters: {
      priceEur: p('Monatspreis', '€', 58, 0, 120),
      subsidyBn: p('Bundeszuschuss', 'Mrd. €/Jahr', 1.5, 0, 10),
    },
    positions: [
      { issue: 'infrastructure', parameter: 'priceEur', perUnit: -0.003 },
      { issue: 'climate_energy', parameter: 'priceEur', perUnit: -0.002 },
      { issue: 'infrastructure', parameter: 'subsidyBn', perUnit: 0.01 },
    ],
    problems: [{ issue: 'climate_energy', parameter: 'priceEur', perUnit: 0.00005 }],
    // A free ticket about 2 % less in transport, around 3 Mt (estimates of the ticket's effect range from 2 to 7 Mt a year).
    emissions: [{ sector: 'transport', parameter: 'priceEur', perUnit: 0.0004 }],
    // About 13 million subscribers: one euro per month costs the average household about 3.8 € a year.
    incidence: [{ parameter: 'priceEur', channel: 'public_services', eurPerUnit: -3.8 }],
    // A lower price must be paid for: one euro a month is about 160 million € a year in fares (13.5 million subscribers),
    // and the Bund bears half the shortfall as it shares the ticket's deficit with the Länder (authored estimate, without
    // the extra riders a lower price draws; the Länder's half is not modelled). Found with the grand bargain search:
    // without it, a free ticket cost the budget nothing.
    costs: [{ parameter: 'subsidyBn', bnPerUnit: 1, line: 'other' }, { parameter: 'priceEur', bnPerUnit: -0.08, line: 'other' }],
  },
  {
    id: 'top_income_tax', label: 'Spitzensteuersatz', legalLevel: 'statute', issue: 'budget_taxes', lag: 12,
    description: 'Höchster Grenzsteuersatz der Einkommensteuer (inkl. Reichensteuer).',
    parameters: { topRatePct: p('Spitzensteuersatz', '%', 45, 40, 55) },
    positions: [{ issue: 'budget_taxes', parameter: 'topRatePct', perUnit: 0.02 }],
    // About 1.5 bn € per point in total (authored estimate); the Bund receives 42.5 % plus the solidarity surcharge.
    revenues: [{ parameter: 'topRatePct', bnPerUnit: 0.7, level: 'federal', channel: 'top_income' }, { parameter: 'topRatePct', bnPerUnit: 0.8, level: 'laender', channel: 'top_income' }],
  },
  {
    id: 'wealth_tax', label: 'Vermögensteuer', legalLevel: 'statute', issue: 'budget_taxes', lag: 12,
    description: 'Steuer auf sehr große Vermögen; seit 1997 nicht erhoben. Das Aufkommen stünde den Ländern zu. Das Bundesverfassungsgericht verlangt eine realitätsgerechte, einheitliche Bewertung aller Vermögensarten (1995).',
    parameters: {
      ratePct: p('Steuersatz', '%', 0, 0, 3),
      exemptionMEur: p('Persönlicher Freibetrag', 'Mio. €', 2, 0.5, 20),
      businessRelief: p('Verschonung von Betriebsvermögen', 'Anteil 0–1', 0.5, 0, 1),
      valuation: p('Bewertung (0 = alte Einheitswerte, 1 = Verkehrswerte)', 'Index 0–1', 1, 0, 1),
    },
    positions: [
      { issue: 'budget_taxes', parameter: 'ratePct', perUnit: 0.12 },
      { issue: 'budget_taxes', parameter: 'exemptionMEur', perUnit: -0.005 },
      { issue: 'economy_industry', parameter: 'businessRelief', perUnit: 0.03 },
    ],
    // About 16 bn € per point before avoidance (authored from DIW estimates for large fortunes); the revenue goes to the Länder (Art. 106 Abs. 2 GG).
    // A higher allowance, more relief for business assets or outdated valuations shrink the base (authored linear factors).
    revenues: [{
      parameter: 'ratePct', bnPerUnit: 16, level: 'laender', assumption: 'wealth_tax_yield', channel: 'wealth',
      factors: [{ parameter: 'exemptionMEur', perUnit: -0.05 }, { parameter: 'businessRelief', perUnit: -0.5 }, { parameter: 'valuation', perUnit: 0.3 }],
    }],
    review: [{
      id: 'equal_valuation', when: [{ parameter: 'ratePct', op: '>', value: 0 }, { parameter: 'valuation', op: '<', value: 0.5 }],
      basis: 'Art. 3 Abs. 1 GG (Gleichheitssatz)', precedent: 'BVerfG, Beschluss vom 22. Juni 1995 – 2 BvL 37/91: Alle Vermögensarten müssen realitätsgerecht und im gleichen Verhältnis bewertet werden.',
      voids: ['ratePct'], concrete: true,
    }],
  },
  {
    id: 'tax_enforcement', label: 'Steuervollzug & Steuerschlupflöcher', legalLevel: 'statute', issue: 'budget_taxes', lag: 12,
    description: 'Ausstattung der Steuerverwaltung und Schließung von Gestaltungsmodellen.',
    parameters: { strength: p('Vollzugsstärke', 'Index 0–1', 0.3, 0, 1) },
    positions: [{ issue: 'budget_taxes', parameter: 'strength', perUnit: 0.05 }],
    // Full enforcement strength (0 → 1) closes roughly 13 bn € of the tax gap (authored estimate).
    revenues: [{ parameter: 'strength', bnPerUnit: 6, level: 'federal', channel: 'top_income', enforcement: true }, { parameter: 'strength', bnPerUnit: 7, level: 'laender', channel: 'top_income', enforcement: true }],
  },
  {
    id: 'spending_restraint', label: 'Haushaltskonsolidierung', legalLevel: 'statute', issue: 'budget_taxes', lag: 3,
    description: 'Kürzungen und Umschichtungen im Bundeshaushalt.',
    parameters: { cutsBn: p('Kürzungen', 'Mrd. €/Jahr', 0, 0, 60) },
    positions: [
      { issue: 'budget_taxes', parameter: 'cutsBn', perUnit: -0.006 },
      { issue: 'pensions_social', parameter: 'cutsBn', perUnit: -0.002 },
      { issue: 'education', parameter: 'cutsBn', perUnit: -0.001 },
    ],
    problems: [{ issue: 'pensions_social', parameter: 'cutsBn', perUnit: 0.0001 }],
    costs: [{ parameter: 'cutsBn', bnPerUnit: -1, line: 'other' }],
    // About half of cuts across the ministries reach households directly (benefits, services, subsidies they use); authored estimate.
    incidence: [{ parameter: 'cutsBn', channel: 'public_services', eurPerUnit: -12.1 }],
  },
  {
    id: 'corporate_tax', label: 'Unternehmenssteuern', legalLevel: 'statute', issue: 'budget_taxes', lag: 6,
    description: 'Kombinierte Belastung aus Körperschaft- und Gewerbesteuer.',
    parameters: { ratePct: p('Steuerbelastung', '%', 30, 20, 35) },
    positions: [{ issue: 'budget_taxes', parameter: 'ratePct', perUnit: 0.015 }],
    problems: [{ issue: 'economy_industry', parameter: 'ratePct', perUnit: 0.0008 }],
    // About 3.9 bn € per point of the combined rate: corporate tax shared by Bund and Länder, trade tax for the municipalities (authored estimate).
    revenues: [{ parameter: 'ratePct', bnPerUnit: 0.8, level: 'federal', channel: 'business' }, { parameter: 'ratePct', bnPerUnit: 3.1, level: 'laender', channel: 'business' }],
  },
  {
    id: 'education_programme', label: 'Startchancen- und Bildungsprogramm', legalLevel: 'statute', issue: 'education', lag: 12,
    description: 'Bundesmittel für Schulen in schwieriger Lage, Ganztag und Personal.',
    parameters: { bnPerYear: p('Bundesmittel', 'Mrd. €/Jahr', 1, 0, 15) },
    positions: [{ issue: 'education', parameter: 'bnPerYear', perUnit: 0.03 }],
    problems: [{ issue: 'education', parameter: 'bnPerYear', perUnit: -0.0015 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'education', channel: 'families' }],
  },
  {
    id: 'care_staffing', label: 'Personalstandards in der Pflege', legalLevel: 'regulation', issue: 'care_health', lag: 6,
    description: 'Verbindliche Personalbemessung in Kliniken und Heimen.',
    parameters: { strictness: p('Verbindlichkeit', 'Index 0–1', 0.3, 0, 1) },
    positions: [{ issue: 'care_health', parameter: 'strictness', perUnit: 0.3 }],
    problems: [{ issue: 'care_health', parameter: 'strictness', perUnit: -0.006 }],
    costs: [{ parameter: 'strictness', bnPerUnit: 3, line: 'social' }],
  },
  {
    id: 'care_training', label: 'Ausbildungsoffensive Pflege', legalLevel: 'statute', issue: 'care_health', lag: 18,
    description: 'Ausbildung, Anerkennung und Anwerbung von Pflegekräften.',
    parameters: { bnPerYear: p('Mittel', 'Mrd. €/Jahr', 0, 0, 8) },
    positions: [{ issue: 'care_health', parameter: 'bnPerYear', perUnit: 0.02 }],
    problems: [{ issue: 'care_health', parameter: 'bnPerYear', perUnit: -0.0015 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'education' }],
  },
  {
    // Broadcasting is Länder law (Art. 30, 70 GG): the federation cannot change it, every Land must sign (L7, October 26).
    id: 'public_broadcasting', label: 'Öffentlich-rechtlicher Rundfunk', legalLevel: 'statute', issue: 'democracy_society', lag: 3,
    description: 'ARD, ZDF und Deutschlandradio nach dem Medienstaatsvertrag der Länder: wie viele staatsnahe Mitglieder (Regierungen, Parlamente, Parteien) in ihren Aufsichtsgremien sitzen und wie hoch der Rundfunkbeitrag ist (18,36 € im Monat je Wohnung seit 2021). Mehr als ein Drittel Staatsnahe macht den Sender abhängig von denen, die sie entsenden; ein niedrigerer Beitrag kostet ihn Reichweite – das Publikum wandert zu den anderen Medien, die es nutzt.',
    parameters: {
      stateShare: p('Staatsnahe Mitglieder in den Aufsichtsgremien', 'Anteil', 0.3, 0, 1),
      feeEur: p('Rundfunkbeitrag', '€/Monat', 18.36, 0, 30),
    },
    // The fee's level is contested along the axis of active democracy promotion (authored estimate).
    positions: [{ issue: 'democracy_society', parameter: 'feeEur', perUnit: 0.003 }],
    // Every household pays it: 12 € a year per euro of the monthly fee.
    incidence: [{ parameter: 'feeEur', channel: 'per_capita', eurPerUnit: -12 }],
    media: { outlet: 'oer', stateShare: 'stateShare', funding: 'feeEur' },
    review: [
      {
        id: 'broadcasting_state_distance', when: [{ parameter: 'stateShare', op: '>', value: 1 / 3 }],
        basis: 'Art. 5 Abs. 1 Satz 2 GG (Rundfunkfreiheit: Staatsferne)',
        precedent: 'BVerfG, Urteil vom 25. März 2014, 1 BvF 1/11 (ZDF-Staatsvertrag): Der Anteil staatlicher und staatsnaher Mitglieder in den Aufsichtsgremien darf ein Drittel nicht übersteigen.',
        voids: ['stateShare'], concrete: false,
      },
      {
        // The game's reading: a cut of more than about a fifth below the fee the court upheld in 2021 is not justified by the burden on payers.
        id: 'broadcasting_funding', when: [{ parameter: 'feeEur', op: '<', value: 15 }],
        basis: 'Art. 5 Abs. 1 Satz 2 GG (funktionsgerechte Finanzierung)',
        precedent: 'BVerfG, Beschluss vom 20. Juli 2021, 1 BvR 2756/20 u. a.: Die Länder müssen den Rundfunk bedarfsgerecht finanzieren; ARD, ZDF und Deutschlandradio können selbst klagen.',
        voids: ['feeEur'], concrete: true,
      },
    ],
  },
  {
    id: 'democracy_promotion', label: 'Demokratieförderung', legalLevel: 'statute', issue: 'democracy_society', lag: 6,
    description: 'Förderung von Beratungsstellen und Projekten; optional gesetzlich verstetigt.',
    parameters: {
      fundingMEur: p('Fördermittel', 'Mio. €/Jahr', 200, 0, 1000),
      statutory: p('Gesetzliche Verstetigung', '0/1', 0, 0, 1),
    },
    positions: [
      { issue: 'democracy_society', parameter: 'fundingMEur', perUnit: 0.0002 },
      { issue: 'democracy_society', parameter: 'statutory', perUnit: 0.08 },
    ],
    problems: [
      { issue: 'democracy_society', parameter: 'statutory', perUnit: -0.004 },
      { issue: 'democracy_society', parameter: 'fundingMEur', perUnit: -0.000003 },
    ],
    costs: [{ parameter: 'fundingMEur', bnPerUnit: 0.001, line: 'other' }],
  },
  {
    id: 'pension_level', label: 'Rentenniveau (Haltelinie)', legalLevel: 'statute', issue: 'pensions_social', lag: 3,
    description: 'Garantiertes Sicherungsniveau der gesetzlichen Rente.',
    parameters: { levelPct: p('Rentenniveau', '%', 48, 43, 53) },
    positions: [{ issue: 'pensions_social', parameter: 'levelPct', perUnit: 0.04 }],
    problems: [{ issue: 'pensions_social', parameter: 'levelPct', perUnit: -0.002 }],
    costs: [{ parameter: 'levelPct', bnPerUnit: 4, line: 'social' }],
    // About 12 bn € more pensions per point; the federal budget pays its share (the cost above), contributions the rest through the
    // fund's rate (`pensions.ts`, since October 26), so the rule itself no longer charges wages.
    incidence: [{ parameter: 'levelPct', channel: 'pensions', eurPerUnit: 290 }],
  },
  {
    // The fund's own rules (October 26): the rate itself follows the formula of § 158 SGB VI (`pensions.ts`), not a law.
    id: 'pension_insurance', label: 'Gesetzliche Rentenversicherung', legalLevel: 'statute', issue: 'pensions_social', lag: 12,
    description: 'Wie die Rentenkasse rechnet: Der Beitragssatz folgt jedes Jahr der gesetzlichen Formel – die Rücklage muss zwischen 0,2 und 1,5 Monatsausgaben liegen. Ein Gesetz kann eine Beitragsobergrenze setzen (darüber zahlt der Bund; die alte Garantie von 20 % lief Ende 2025 aus) und das Rentenalter ändern (67 Jahre ab dem Jahrgang 1964; ein anderes gilt erst nach und nach).',
    parameters: {
      rateCapActive: p('Beitragsobergrenze in Kraft (darüber zahlt der Bund)', '0/1', 0, 0, 1),
      rateCapPct: p('Beitragsobergrenze', '%', 20, 17, 24),
      retirementAge: p('Regelaltersgrenze', 'Jahre', 67, 63, 72),
    },
    positions: [
      { issue: 'pensions_social', parameter: 'retirementAge', perUnit: -0.04 },
      { issue: 'pensions_social', parameter: 'rateCapActive', perUnit: 0.03 },
      { issue: 'budget_taxes', parameter: 'rateCapActive', perUnit: 0.03 },
    ],
    // A later retirement age reaches pensions as it phases in (`distribution.ts`, through `pension.retirementAge`), not with the rule.
    incidence: [],
  },
  {
    // The health insurance as a fund (October 28): the additional contribution follows spending each January.
    id: 'health_insurance', label: 'Gesetzliche Krankenversicherung', legalLevel: 'statute', issue: 'care_health', lag: 12,
    description: 'Der allgemeine Beitrag liegt bei 14,6 %; was er und der Bundeszuschuss nicht decken, tragen die Versicherten und ihre Arbeitgeber über den Zusatzbeitrag, den die Kassen jedes Jahr neu festsetzen (im Schnitt 2,9 % für 2025). Ein höherer Bundeszuschuss senkt ihn, eine Kostendämpfung bei Kliniken, Arzneien und Honoraren auch – mit weniger Versorgung.',
    parameters: {
      federalGrantBn: p('Bundeszuschuss (§ 221 SGB V)', 'Mrd. €/Jahr', 14.5, 0, 60),
      spendingCurbPct: p('Kostendämpfung', '% der Ausgaben', 0, 0, 8),
    },
    positions: [
      { issue: 'care_health', parameter: 'federalGrantBn', perUnit: 0.003 },
      { issue: 'budget_taxes', parameter: 'federalGrantBn', perUnit: 0.003 },
      { issue: 'care_health', parameter: 'spendingCurbPct', perUnit: -0.03 },
    ],
    // Less spending is less care: each percent cut presses on the supply gaps (authored estimate).
    problems: [{ issue: 'care_health', parameter: 'spendingCurbPct', perUnit: 0.0005 }],
    costs: [{ parameter: 'federalGrantBn', bnPerUnit: 1, line: 'social' }],
  },
  {
    // The care insurance as a fund: its rate is set by law; what it lacks, the Bund lends.
    id: 'care_insurance', label: 'Soziale Pflegeversicherung', legalLevel: 'statute', issue: 'care_health', lag: 1,
    description: 'Der Beitrag (3,6 % seit Januar 2025, Kinderlose mehr) steht im Gesetz (§ 55 SGB XI). Reicht er nicht, schmilzt die Rücklage; fällt sie unter die gesetzliche Mindesthöhe, leiht der Bund – 2025 und 2026 zusammen 3,7 Mrd. €, zurückzuzahlen ab 2029. Ein höherer Beitrag oder ein Bundeszuschuss schließt die Lücke.',
    parameters: {
      ratePct: p('Beitragssatz', '%', 3.6, 2.5, 6),
      federalGrantBn: p('Bundeszuschuss', 'Mrd. €/Jahr', 0, 0, 20),
    },
    positions: [
      { issue: 'care_health', parameter: 'ratePct', perUnit: 0.04 },
      { issue: 'economy_industry', parameter: 'ratePct', perUnit: -0.02 },
      { issue: 'care_health', parameter: 'federalGrantBn', perUnit: 0.004 },
      { issue: 'budget_taxes', parameter: 'federalGrantBn', perUnit: 0.003 },
    ],
    costs: [{ parameter: 'federalGrantBn', bnPerUnit: 1, line: 'social' }],
  },
  {
    id: 'basic_income_support', label: 'Bürgergeld / Grundsicherung', legalLevel: 'statute', issue: 'pensions_social', lag: 6,
    description: 'Höhe und Bedingungen der Grundsicherung für Arbeitsuchende.',
    parameters: { generosity: p('Leistungsniveau', 'Index 0–1', 0.5, 0, 1) },
    positions: [{ issue: 'pensions_social', parameter: 'generosity', perUnit: 0.3 }],
    problems: [{ issue: 'pensions_social', parameter: 'generosity', perUnit: -0.004 }],
    costs: [{ parameter: 'generosity', bnPerUnit: 10, line: 'social', channel: 'transfers' }],
    review: [{
      id: 'subsistence_minimum', when: [{ parameter: 'generosity', op: '<', value: 0.3 }],
      basis: 'Art. 1 Abs. 1 i. V. m. Art. 20 Abs. 1 GG (menschenwürdiges Existenzminimum)', precedent: 'BVerfG, Urteil vom 9. Februar 2010 – 1 BvL 1/09; Urteil vom 5. November 2019 – 1 BvL 7/16.',
      voids: ['generosity'], concrete: true,
    }],
  },
  {
    id: 'migration_policy', label: 'Asyl- und Grenzpolitik', legalLevel: 'statute', issue: 'migration', lag: 6,
    description: 'Zurückweisungen, Verfahren, Familiennachzug und Integrationsangebote.',
    parameters: { strictness: p('Restriktivität', 'Index 0–1', 0.5, 0, 1) },
    positions: [{ issue: 'migration', parameter: 'strictness', perUnit: -0.6 }],
    problems: [{ issue: 'migration', parameter: 'strictness', perUnit: -0.006 }],
  },
  {
    id: 'defence_budget', label: 'Verteidigungsausgaben', legalLevel: 'statute', issue: 'security_defence', lag: 12,
    description: 'Verteidigungsausgaben in Prozent der Wirtschaftsleistung.',
    parameters: { pctGdp: p('Anteil am BIP', '%', 2.1, 1, 5) },
    positions: [{ issue: 'security_defence', parameter: 'pctGdp', perUnit: 0.12 }],
    problems: [{ issue: 'security_defence', parameter: 'pctGdp', perUnit: -0.002 }],
    costs: [{ parameter: 'pctGdp', bnPerUnit: 1, line: 'defence', perGdpPercent: true }],
  },
  {
    id: 'civil_protection', label: 'Zivilschutz', legalLevel: 'statute', issue: 'security_defence', lag: 3,
    description: 'Geld des Bundes für Warnung, Schutzräume, Notfallkliniken und Evakuierung, hier und bei den Verbündeten. 2026 beschloss die Regierung 10 Mrd. € bis 2029. Der Betrag für 2025 ist geschätzt.',
    parameters: { bnPerYear: p('Umfang', 'Mrd. €/Jahr', 0.6, 0, 10) },
    positions: [{ issue: 'security_defence', parameter: 'bnPerYear', perUnit: 0.002 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'other' }],
  },
  {
    id: 'baltic_presence', label: 'Bundeswehr im Baltikum', legalLevel: 'regulation', issue: 'security_defence', lag: 6,
    description: 'Truppen, die Deutschland dauerhaft im Baltikum stationiert, zusätzlich zum übrigen Verteidigungshaushalt. Eine Brigade in Litauen ist im Aufbau; ihr Betrag ist geschätzt.',
    parameters: { bnPerYear: p('Umfang', 'Mrd. €/Jahr', 1, 0, 12) },
    // Per euro as far as the defence budget moves the course (0.12 per point of GDP, about 43 bn €).
    positions: [{ issue: 'security_defence', parameter: 'bnPerYear', perUnit: 0.0025 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'defence' }],
  },
  // Foreign and security policy as rules (December 14, 2026): what the `geopolitics` mechanic reads to compute what the United
  // States, Russia, China and Ukraine do. Magnitudes are game estimates.
  {
    id: 'ukraine_aid', label: 'Militärhilfe für die Ukraine', legalLevel: 'regulation', issue: 'ukraine_russia', lag: 2,
    description: 'Waffen, Munition und Ausbildung für die Ukraine aus dem Bundeshaushalt (Ertüchtigungsinitiative) und ob Deutschland Marschflugkörper mit großer Reichweite liefert. 2025 waren rund 8 Mrd. € eingeplant; Taurus lieferte Deutschland nicht.',
    parameters: {
      bnPerYear: p('Umfang', 'Mrd. €/Jahr', 8, 0, 30),
      longRange: p('Weitreichende Waffen (Taurus)', 'Anteil 0–1', 0, 0, 1),
    },
    positions: [
      { issue: 'ukraine_russia', parameter: 'bnPerYear', perUnit: 0.012 },
      { issue: 'ukraine_russia', parameter: 'longRange', perUnit: 0.12 },
      { issue: 'security_defence', parameter: 'bnPerYear', perUnit: 0.003 },
    ],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'defence' }],
  },
  {
    id: 'ukraine_civil_aid', label: 'Zivile Hilfe für die Ukraine', legalLevel: 'regulation', issue: 'ukraine_russia', lag: 2,
    description: 'Geld für Strom, Kliniken, Schutzräume, Renten und Gehälter in der Ukraine. Der Betrag für 2025 ist geschätzt; Leistungen für Geflüchtete in Deutschland zählen nicht dazu.',
    parameters: { bnPerYear: p('Umfang', 'Mrd. €/Jahr', 1, 0, 15) },
    positions: [{ issue: 'ukraine_russia', parameter: 'bnPerYear', perUnit: 0.004 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'other' }],
  },
  {
    id: 'eu_countertariffs', label: 'EU-Gegenzölle auf US-Waren', legalLevel: 'eu_secondary_law', issue: 'economy_industry', lag: 1,
    description: 'Zusätzliche Zölle der EU auf Waren aus den USA als Antwort auf US-Zölle. 2025 bereitete die EU Gegenzölle auf Waren im Wert von rund 93 Mrd. € vor und setzte sie für Verhandlungen aus.',
    parameters: { pct: p('Zollsatz', '%', 0, 0, 50) },
    positions: [{ issue: 'economy_industry', parameter: 'pct', perUnit: 0.004 }],
  },
  {
    id: 'eu_china_tariffs', label: 'EU-Zölle auf Waren aus China', legalLevel: 'eu_secondary_law', issue: 'economy_industry', lag: 3,
    description: 'Zusätzliche Zölle auf Waren aus China über die von 2025 hinaus (E-Autos: 7,8 bis 35,3 %). Sie schützen Betriebe, die mit diesen Waren konkurrieren, und verteuern sie für alle.',
    parameters: { pct: p('Zollsatz', '%', 0, 0, 50) },
    positions: [{ issue: 'economy_industry', parameter: 'pct', perUnit: 0.004 }],
  },
  {
    id: 'china_derisking', label: 'De-Risking gegenüber China', legalLevel: 'statute', issue: 'economy_industry', lag: 12,
    description: 'Wie weit Deutschland Abhängigkeiten von China abbaut: Investitionsprüfung, Ausschluss von Bauteilen aus kritischer Infrastruktur, Rohstofflager und andere Lieferanten. 2025 galt die China-Strategie von 2023, Huawei-Komponenten sollten bis 2026 aus dem 5G-Kernnetz.',
    parameters: { level: p('Umfang', 'Index 0–1', 0.3, 0, 1) },
    positions: [
      { issue: 'economy_industry', parameter: 'level', perUnit: 0.1 },
      { issue: 'security_defence', parameter: 'level', perUnit: 0.08 },
    ],
    costs: [{ parameter: 'level', bnPerUnit: 5, line: 'other' }],
  },
  {
    id: 'vat', label: 'Mehrwertsteuer', legalLevel: 'statute', issue: 'budget_taxes', lag: 3,
    description: 'Regelsatz der Umsatzsteuer; eine Gemeinschaftsteuer von Bund, Ländern und Gemeinden.',
    parameters: { ratePct: p('Regelsatz', '%', 19, 15, 25) },
    positions: [
      { issue: 'budget_taxes', parameter: 'ratePct', perUnit: 0.005 },
      { issue: 'pensions_social', parameter: 'ratePct', perUnit: -0.004 },
    ],
    problems: [{ issue: 'pensions_social', parameter: 'ratePct', perUnit: 0.0003 }],
    // About 13 bn € per point of the standard rate, split roughly evenly (authored estimate).
    revenues: [{ parameter: 'ratePct', bnPerUnit: 6.5, level: 'federal', channel: 'consumption' }, { parameter: 'ratePct', bnPerUnit: 6.5, level: 'laender', channel: 'consumption' }],
  },
  {
    id: 'solidarity_surcharge', label: 'Solidaritätszuschlag', legalLevel: 'statute', issue: 'budget_taxes', lag: 6,
    description: 'Zuschlag auf die Einkommen- und Körperschaftsteuer; seit 2021 nur noch für hohe Einkommen und Unternehmen. Steht allein dem Bund zu.',
    parameters: { ratePct: p('Zuschlagsatz', '%', 5.5, 0, 5.5) },
    positions: [{ issue: 'budget_taxes', parameter: 'ratePct', perUnit: 0.015 }],
    revenues: [{ parameter: 'ratePct', bnPerUnit: 2.3, level: 'federal', channel: 'top_income' }],
  },
  {
    id: 'debt_brake', label: 'Schuldenbremse', legalLevel: 'constitution', issue: 'budget_taxes', lag: 1,
    description: 'Begrenzt die strukturelle Kreditaufnahme von Bund und Ländern (Art. 109, 115 GG). Seit März 2025 sind Verteidigungsausgaben über 1 % des BIP und das Sondervermögen für Infrastruktur ausgenommen, und die Länder dürfen zusammen 0,35 % des BIP strukturell leihen; in einem Abschwung mehr (Konjunkturkomponente).',
    parameters: {
      inForce: p('In Kraft', '0/1', 1, 0, 1),
      structuralLimitPct: p('Strukturelle Kreditgrenze', '% des BIP', 0.35, 0, 3),
      laenderLimitPct: p('Strukturelle Kreditgrenze der Länder (zusammen)', '% des BIP', 0.35, 0, 3),
      defenceThresholdPct: p('Verteidigungsausgaben ausgenommen ab', '% des BIP', 1, 0, 5),
      investmentShare: p('Investitionsregel: ausgenommener Anteil der Investitionen', 'Anteil 0–1', 0, 0, 1),
    },
    positions: [
      { issue: 'budget_taxes', parameter: 'inForce', perUnit: -0.15 },
      { issue: 'budget_taxes', parameter: 'structuralLimitPct', perUnit: 0.04 },
      { issue: 'budget_taxes', parameter: 'laenderLimitPct', perUnit: 0.03 },
      { issue: 'budget_taxes', parameter: 'investmentShare', perUnit: 0.12 },
      { issue: 'infrastructure', parameter: 'investmentShare', perUnit: 0.06 },
      { issue: 'security_defence', parameter: 'defenceThresholdPct', perUnit: -0.03 },
    ],
  },
  {
    // A credit authorisation applies as soon as the law is promulgated (no implementation lag).
    id: 'emergency_borrowing', label: 'Notlagenkredite', legalLevel: 'statute', issue: 'budget_taxes', lag: 0,
    description: 'Kredite über die Grenze der Schuldenbremse hinaus bei Naturkatastrophen oder außergewöhnlichen Notsituationen; der Bundestag beschließt sie mit der Mehrheit seiner Mitglieder und einem Tilgungsplan (Art. 115 Abs. 2 Satz 6–8 GG).',
    parameters: {
      amountBn: p('Kreditermächtigung', 'Mrd. €', 0, 0, 300),
      validForYear: p('Gilt für das Haushaltsjahr', 'Jahr', 2024, 2024, 2040),
    },
    positions: [{ issue: 'budget_taxes', parameter: 'amountBn', perUnit: 0.0008 }],
    review: [{
      id: 'extraordinary_emergency', when: [{ parameter: 'amountBn', op: '>', value: 0 }], unless: 'recent_crisis',
      basis: 'Art. 115 Abs. 2 Satz 6 GG', precedent: 'BVerfG, Urteil vom 15. November 2023 – 2 BvF 1/22: Notlagenkredite verlangen eine außergewöhnliche Notsituation und einen sachlichen Veranlassungszusammenhang.',
      voids: ['amountBn'],
    }],
  },
  {
    id: 'budget_law', label: 'Bundeshaushalt (Haushaltsgesetz)', legalLevel: 'statute', issue: 'budget_taxes', lag: 1,
    description: 'Der vom Bundestag beschlossene Haushaltsplan (Art. 110 GG). Fehlt er zu Jahresbeginn, gilt die vorläufige Haushaltsführung (Art. 111 GG): Nur rechtlich gebundene Ausgaben laufen weiter, neue Vorhaben ruhen.',
    parameters: { enactedForYear: p('Beschlossen bis einschließlich', 'Jahr', 2024, 2024, 2040) },
  },
  {
    // Emissions (October 28): the national emissions trading for heating and transport fuels.
    id: 'co2_price', label: 'CO₂-Preis für Wärme und Verkehr (BEHG)', legalLevel: 'statute', issue: 'climate_energy', lag: 3,
    description: 'Wer Heizöl, Erdgas, Benzin oder Diesel in Verkehr bringt, kauft Zertifikate (Brennstoffemissionshandelsgesetz): 2025 zum Festpreis von 55 € je Tonne, das sind etwa 16 Cent je Liter Benzin. Die Einnahmen fließen in den Klima- und Transformationsfonds. Ab 2027 soll der europäische Emissionshandel für Gebäude und Verkehr folgen; diese Welt hält den nationalen Preis, bis ein Gesetz ihn ändert.',
    parameters: { priceEur: p('Preis je Tonne CO₂', '€/t', 55, 0, 300) },
    positions: [
      { issue: 'climate_energy', parameter: 'priceEur', perUnit: 0.0015 },
      { issue: 'economy_industry', parameter: 'priceEur', perUnit: -0.0004 },
    ],
    // About 240 Mt covered (2024 revenue about 13 bn € at 45 €/t); households and firms pay through prices.
    revenues: [{ parameter: 'priceEur', bnPerUnit: 0.24, level: 'federal', channel: 'consumption' }],
    // 100 € more a tonne: about 7 % less in transport and 9 % less in buildings once people and stocks adjust.
    emissions: [
      { sector: 'transport', parameter: 'priceEur', perUnit: -0.0007, assumption: 'carbon_price_response' },
      { sector: 'buildings', parameter: 'priceEur', perUnit: -0.0009, assumption: 'carbon_price_response' },
    ],
  },
  {
    id: 'coal_exit', label: 'Kohleausstieg', legalLevel: 'statute', issue: 'climate_energy', lag: 6,
    description: 'Das letzte Kohlekraftwerk geht spätestens in diesem Jahr vom Netz (Kohleverstromungsbeendigungsgesetz; im Rheinischen Revier schon 2030 vereinbart). Ein früheres Ende nimmt vor allem Braunkohle in der Lausitz und in Mitteldeutschland vom Netz.',
    parameters: { endYear: p('Spätestes Ende der Kohleverstromung', 'Jahr', 2038, 2030, 2045) },
    positions: [
      { issue: 'climate_energy', parameter: 'endYear', perUnit: -0.015 },
      { issue: 'economy_industry', parameter: 'endYear', perUnit: 0.004 },
    ],
    // Ending in 2030 rather than 2038: about a fifth less in the energy sector (authored estimate; the market already takes much coal off).
    emissions: [{ sector: 'energy', parameter: 'endYear', perUnit: 0.025 }],
  },
  {
    id: 'climate_protection_act', label: 'Klimaschutzgesetz', legalLevel: 'statute', issue: 'climate_energy', lag: 0,
    description: 'Setzt die Ziele: 65 % weniger Treibhausgase als 1990 bis 2030, 88 % bis 2040, Netto-Treibhausgasneutralität bis 2045 (KSG 2021, novelliert 2024, nach dem Klimabeschluss des Bundesverfassungsgerichts von 2021). Jedes Frühjahr legt das Umweltbundesamt Emissions- und Projektionsdaten vor; verfehlen die Projektionen das Ziel, muss die Bundesregierung nachsteuern.',
    parameters: {
      target2030Pct: p('Minderung bis 2030', '% gegenüber 1990', 65, 40, 80),
      target2040Pct: p('Minderung bis 2040', '% gegenüber 1990', 88, 60, 100),
      neutralityYear: p('Treibhausgasneutralität', 'Jahr', 2045, 2035, 2070),
    },
    // A target signals direction more than it does: all of it at its weakest moves the course about as far as repealing the heating law.
    positions: [
      { issue: 'climate_energy', parameter: 'target2030Pct', perUnit: 0.002 },
      { issue: 'climate_energy', parameter: 'target2040Pct', perUnit: 0.001 },
      { issue: 'climate_energy', parameter: 'neutralityYear', perUnit: -0.0016 },
    ],
  },
  {
    // L3 (October 28): the EU's fiscal rules bind whatever the debt brake says.
    id: 'eu_fiscal_rules', label: 'EU-Fiskalregeln (Stabilitäts- und Wachstumspakt)', legalLevel: 'eu_treaty', issue: 'budget_taxes', lag: 0,
    description: 'Das Defizit des Staates – Bund, Länder, Kommunen und Sozialversicherungen – darf 3 % des BIP nicht übersteigen (Art. 126 AEUV, Protokoll Nr. 12). Jedes Jahr im Juni bewertet die Kommission: Liegt das Defizit darüber, eröffnet die EU ein Defizitverfahren – die Kommission verlangt einen Abbaupfad, Anleger einen Aufschlag, und wer auf Konsolidierung pocht, pocht lauter. Der Referenzwert steht in den Verträgen: Er ändert sich nur einstimmig, mit Ratifikation in allen Mitgliedstaaten. Die Schuldenregel (60 % des BIP) wirkt seit 2024 über einen Ausgabenpfad je Land; den kennt diese Welt noch nicht.',
    parameters: {
      deficitLimitPct: p('Referenzwert für das Defizit', '% des BIP', 3, 0, 10),
    },
    // Looser rules leave more room to spend.
    positions: [{ issue: 'budget_taxes', parameter: 'deficitLimitPct', perUnit: 0.03 }],
  },
  {
    id: 'eu_defence_escape', label: 'Nationale Ausweichklausel für Verteidigung', legalLevel: 'eu_secondary_law', issue: 'security_defence', lag: 0,
    description: 'Höhere Verteidigungsausgaben zählen bis zu einem Anteil des BIP nicht als Verstoß gegen die Defizitregel (Art. 26 der Verordnung (EU) 2024/1263). Der Rat aktiviert die Klausel auf Antrag eines Landes: Für Deutschland geschah das am 10. Oktober 2025 mit 1,5 % des BIP für vier Jahre – nach dem Start dieses Szenarios.',
    parameters: {
      exemptPct: p('Mehrausgaben für Verteidigung, die nicht zählen', '% des BIP', 0, 0, 3),
    },
    positions: [{ issue: 'security_defence', parameter: 'exemptPct', perUnit: 0.03 }],
  },
  {
    id: 'ecb_mandate', label: 'Mandat und Unabhängigkeit der EZB', legalLevel: 'eu_treaty', issue: 'money', lag: 1,
    description: 'Die EZB ist an keine Weisungen gebunden (Art. 130 AEUV, Art. 88 GG) und vorrangig der Preisstabilität verpflichtet; soweit diese nicht gefährdet ist, unterstützt sie die allgemeine Wirtschaftspolitik der Union (Art. 127 Abs. 1 AEUV).',
    parameters: {
      independence: p('Unabhängigkeit (1 = weisungsfrei, 0 = Weisungen der Regierungen)', 'Index 0–1', 1, 0, 1),
      outputWeight: p('Gewicht von Wachstum und Beschäftigung (0,5 = Preisstabilität vorrangig, 1 = gleichrangig)', 'Index 0–1', 0.5, 0, 1),
    },
    positions: [
      { issue: 'money', parameter: 'independence', perUnit: -0.5 },
      { issue: 'money', parameter: 'outputWeight', perUnit: 0.3 },
    ],
  },
  // Office and mandate (owner, October 15: "bei manchen Parteien gibt es keine Trennung von Amt und Mandat, bei manchen schon").
  // The statutes as they stood at the start in February 2025 (sources in the changelog). Only the party's own conference changes them.
  separation('SPD', 'SPD', { government: 0, groupChair: 0, transition: 0 },
    'Das Organisationsstatut der SPD kennt keine Trennung von Amt und Mandat: Parteivorsitz, Fraktionsvorsitz und Regierungsamt dürfen in einer Hand liegen. Ob Vorsitz und Ministeramt getrennt gehören, ist in der Partei umstritten; ändern kann es nur ein Parteitag.'),
  separation('CDU', 'CDU/CSU', { government: 0, groupChair: 0, transition: 0 },
    'Die Satzungen von CDU und CSU kennen keine Trennung von Amt und Mandat: Vorsitz, Fraktionsvorsitz und Regierungsamt dürfen zusammenfallen (ein CDU-Vorsitzender kann zugleich die Bundestagsfraktion führen, ein CSU-Vorsitzender die bayerische Staatsregierung).'),
  separation('GRUNE', 'Grüne', { government: 1, groupChair: 1, transition: 8 },
    'Bundessatzung von Bündnis 90/Die Grünen (§ 17): Mitglieder des Bundesvorstands dürfen keiner Bundes- oder Landesregierung und nicht der EU-Kommission angehören und nicht Fraktionsvorsitzende im Bundestag, einem Landtag oder dem Europaparlament sein; höchstens ein Drittel darf Abgeordnete sein. Wer ein solches Amt erlangt, muss binnen acht Monaten eines der beiden abgeben.'),
  separation('LINKE', 'Die Linke', { government: 0, groupChair: 0, transition: 0 },
    'Bundessatzung der Linken (§ 32 Abs. 4): Der Parteivorstand darf mehrheitlich nicht aus Mandatsträgern bestehen – Abgeordneten und Regierungsmitgliedern (§ 6). Für die Vorsitzenden selbst gilt keine Trennung.'),
  separation('AFD', 'AfD', { government: 0, groupChair: 0, transition: 0 },
    'Die Bundessatzung der AfD kennt keine Trennung von Amt und Mandat: Die Bundessprecher können zugleich die Bundestagsfraktion führen.'),
  {
    // The electoral law is a rule of the world, not an engine constant (vision 11.2, shortcut 8): the next election applies the law then in force.
    id: 'electoral_law', label: 'Bundeswahlgesetz', legalLevel: 'statute', issue: 'democracy_society', lag: 1,
    description: 'Wie aus Zweitstimmen Sitze werden: 630 Sitze nach Sainte-Laguë/Schepers unter den Parteien über der Sperrklausel; Parteien nationaler Minderheiten (der SSW) sind von ihr befreit (Bundeswahlgesetz in der Fassung von 2023, vereinfacht: ohne Grundmandatsklausel und getrennte Listen von CDU und CSU). Ein Einspruchsgesetz; es gilt ab der nächsten Wahl.',
    parameters: {
      threshold: p('Sperrklausel', '%', 5, 0, 10),
      seats: p('Sitze im Bundestag', 'Sitze', 630, 400, 800),
      minorityExemption: p('Parteien nationaler Minderheiten von der Sperrklausel befreit', '0/1', 1, 0, 1),
    },
    // The court accepted five percent as the upper bound of a threshold under electoral equality.
    review: [{
      id: 'electoral_equality', when: [{ parameter: 'threshold', op: '>', value: 5 }],
      basis: 'Art. 38 Abs. 1, Art. 21 Abs. 1 GG (Wahl- und Chancengleichheit)',
      precedent: 'BVerfGE 1, 208; 82, 322; 95, 408: Eine Sperrklausel von mehr als fünf Prozent ist mit der Gleichheit der Wahl nicht zu vereinbaren.',
      voids: ['threshold'], concrete: false,
    }],
  },
  {
    id: 'constitutional_court', label: 'Wahl der Verfassungsrichter', legalLevel: 'statute', issue: 'democracy_society', lag: 0,
    description: 'Bundestag und Bundesrat wählen je die Hälfte der 16 Richterinnen und Richter des Bundesverfassungsgerichts, jeweils mit zwei Dritteln der Stimmen (§§ 6, 7 BVerfGG); eine Amtszeit dauert zwölf Jahre, Wiederwahl ist ausgeschlossen (Art. 94 GG seit Dezember 2024). Die Zweidrittelmehrheit steht nicht im Grundgesetz – ein einfaches Gesetz kann sie senken. Kann eine Regierungsmehrheit allein wählen, wählt sie, so weit ihre Zurückhaltung reicht, die ihren; ein Senat stellt einen Verstoß gegen das Grundgesetz nur mit Mehrheit fest (§ 15 Abs. 4 BVerfGG).',
    parameters: {
      qualifiedMajority: p('Wahl mit Zweidrittelmehrheit (1) statt einfacher Mehrheit (0)', '0/1', 1, 0, 1),
    },
  },
  // The procedures themselves (Level 5, owner October 27): what the Basic Law says about who must agree to a law. Changed
  // only by a constitutional amendment; the court checks the eternity clause (Art. 79 Abs. 3 GG) like any review rule.
  {
    id: 'bundesrat_role', label: 'Mitwirkung des Bundesrates an der Gesetzgebung', legalLevel: 'constitution', issue: 'democracy_society', lag: 0,
    description: 'Durch den Bundesrat wirken die Länder bei der Gesetzgebung des Bundes mit (Art. 50 GG): Gegen jedes Gesetz kann er Einspruch einlegen, den der Bundestag mit der Mehrheit seiner Mitglieder zurückweist (Art. 77 Abs. 3, 4 GG); Gesetze, die das Grundgesetz an seine Zustimmung bindet – etwa Steuern, deren Aufkommen den Ländern zusteht (Art. 105 Abs. 3 GG) –, scheitern ohne sie. Ohne Einspruch fällt die Stufe des Bundesrates bei einfachen Gesetzen weg; ohne Zustimmungsvorbehalt wird aus einem Zustimmungsgesetz ein Einspruchsgesetz. Ein Gesetz behält das Verfahren, mit dem es eingebracht wurde. Die grundsätzliche Mitwirkung der Länder an der Gesetzgebung ist jeder Änderung entzogen (Art. 79 Abs. 3 GG).',
    parameters: {
      consent: p('Zustimmungsvorbehalt des Bundesrates (1 = wie im Grundgesetz, 0 = nur Einspruch)', '0/1', 1, 0, 1),
      objection: p('Einspruch des Bundesrates gegen einfache Gesetze (1 = wie im Grundgesetz, 0 = abgeschafft)', '0/1', 1, 0, 1),
    },
    // Consent falls back to objection first; without objection either, the Bundesrat's stage falls away.
    procedureRules: [
      { parameter: 'consent', stages: ['consent'], effect: 'gate', fallback: 'objection' },
      { parameter: 'objection', stages: ['objection'], effect: 'gate' },
    ],
    review: [{
      id: 'laender_participation', when: [{ parameter: 'consent', op: '<', value: 0.5 }, { parameter: 'objection', op: '<', value: 0.5 }],
      basis: 'Art. 79 Abs. 3 GG: Eine Änderung, die die grundsätzliche Mitwirkung der Länder bei der Gesetzgebung berührt, ist unzulässig.',
      precedent: 'Die Mitwirkung muss nicht in jeder heutigen Form bestehen, aber im Grundsatz (herrschende Lehre); die Länder müssen einen Kern eigener Staatlichkeit behalten (BVerfGE 34, 9).',
      voids: ['consent', 'objection'],
      standing: 'laender',
    }],
  },
  {
    id: 'amendment_majority', label: 'Mehrheit für Grundgesetzänderungen', legalLevel: 'constitution', issue: 'democracy_society', lag: 0,
    description: 'Ein Gesetz, das das Grundgesetz ändert, braucht zwei Drittel der Mitglieder des Bundestages und zwei Drittel der Stimmen des Bundesrates (Art. 79 Abs. 2 GG). Die Hürde selbst lässt sich nur mit dieser Mehrheit ändern; eine niedrigere gilt für die Grundgesetzänderungen, die danach eingebracht werden. Ob die Ewigkeitsklausel auch diese Hürde schützt, ist umstritten – eine Annahme unter Einstellungen › Annahmen.',
    parameters: {
      share: p('Nötiger Anteil der Mitglieder des Bundestages und der Stimmen des Bundesrates', 'Anteil', 2 / 3, 0.5, 0.9),
    },
    procedureRules: [{ parameter: 'share', stages: ['two_thirds_members', 'two_thirds_votes'], effect: 'share' }],
    review: [{
      id: 'amendment_identity', when: [{ parameter: 'share', op: '<', value: 0.66 }],
      assumption: { id: 'eternity_scope', options: ['identity'] },
      basis: 'Art. 79 Abs. 3 GG in Verbindung mit Art. 20 GG, wenn die erschwerte Änderbarkeit zur Identität der Verfassung gehört.',
      precedent: 'Verfassungsidentität als Grenze jeder Änderung (BVerfGE 123, 267 – Lissabon); dass Art. 79 Abs. 3 GG auch Art. 79 selbst schützt, ist verbreitete, aber umstrittene Lehre.',
      voids: ['share'],
      standing: 'laender',
    }],
  },
  {
    id: 'federal_referendum', label: 'Volksentscheid über Grundgesetzänderungen', legalLevel: 'constitution', issue: 'democracy_society', lag: 0,
    description: 'Das Grundgesetz kennt Abstimmungen des Volkes auf Bundesebene nur für die Neugliederung der Länder (Art. 29 GG). Wird ein Volksentscheid über Grundgesetzänderungen eingeführt, entscheiden nach dem Bundestag die Wählerinnen und Wähler mit einfacher Mehrheit, bevor der Bundesrat abstimmt – jede Bevölkerungsgruppe danach, was die Änderung ihren Zielen bringt. Die Einführung selbst ist eine Grundgesetzänderung.',
    parameters: {
      required: p('Volksentscheid über Grundgesetzänderungen (1 = eingeführt)', '0/1', 0, 0, 1),
    },
    stage: { body: 'electorate', label: 'Volksentscheid', procedures: ['constitutional_amendment'], rule: 'majority_cast', months: 3, activeParameter: 'required' },
  },
  {
    id: 'spd_member_vote', label: 'SPD-Mitgliederentscheid über den Regierungskurs', legalLevel: 'party_statute', issue: 'democracy_society', lag: 1,
    description: 'Parteistatut: Die Mitglieder stimmen über zentrale Richtungsentscheidungen der Regierungsbeteiligung ab.',
    parameters: { enabled: p('Eingeführt', '0/1', 0, 0, 1) },
  },
  {
    id: 'gaza_relief', label: 'Humanitäre Hilfe für Gaza', legalLevel: 'regulation', issue: 'security_defence', lag: 2,
    description: 'Zusätzliche Mittel für Nahrung, Wasser und medizinische Hilfe. Der Zugang vor Ort begrenzt die Lieferungen. Alle Beträge und Bedarfsanteile sind Modellwerte.',
    parameters: { bnPerYear: p('Zusätzliche Hilfe im Jahr', 'Mrd. €', 0, 0, 3) },
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'other' }],
  },
  {
    id: 'gaza_mediation', label: 'Vermittlung im Gazakrieg', legalLevel: 'regulation', issue: 'security_defence', lag: 1,
    description: 'Berlin wirbt für eine Waffenruhe und die Freilassung der Geiseln. Bei 0 fordert es beide Schritte unabhängig voneinander, bei 1 macht es die Waffenruhe von der Freilassung abhängig. Andere Regierungen und die Konfliktparteien entscheiden selbst.',
    parameters: { linked: p('Verknüpfung beider Forderungen', 'Index 0–1', 0.5, 0, 1) },
  },
  {
    id: 'compute_access', label: 'Öffentliche KI-Rechenzentren', legalLevel: 'statute', issue: 'economy_industry', lag: 6,
    description: 'Der Bund baut eigene Rechenleistung auf. Der offene Anteil ermöglicht Hochschulen, Genossenschaften und Unternehmen den Eigenbetrieb. Den Rest nutzen die Anbieter nach Marktanteil. Bestehende Anlagen bleiben nach einem Förderstopp und altern.',
    parameters: { bnPerYear: p('Ausbau im Jahr', 'Mrd. €', 0, 0, 10), openPct: p('Offener Zugang', '%', 50, 0, 100) },
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1, line: 'other' }],
    positions: [{ issue: 'economy_industry', parameter: 'bnPerYear', perUnit: 0.01 }, { issue: 'economy_industry', parameter: 'openPct', perUnit: 0.001 }],
  },
  {
    id: 'freight_grants', label: 'Förderung für Hafenbahn und Güterhof', legalLevel: 'statute', issue: 'infrastructure', lag: 0,
    description: 'Zwei fiktive Standorte konkurrieren um einen Teil der zusätzlichen Bundesmittel aus dem Sondervermögen. Leipzig erhält den Rest des Projektanteils. Die Betreiber prüfen den Eigenanteil je Bauabschnitt. Nicht abgerufene Mittel bleiben im übrigen Programm.',
    parameters: {
      pilotPct: p('Anteil des zusätzlichen Abflusses für beide Standorte', '%', 2, 0, 100),
      duisburgPct: p('Davon für Duisburg, Rest für Leipzig', '%', 50, 0, 100),
      grantPct: p('Bundesanteil an den Baukosten', '%', 80, 0, 100),
    },
  },
  {
    id: 'shared_revenue', label: 'Umsatzsteuer zwischen Bund und Ländern aufteilen', legalLevel: 'statute', issue: 'budget_taxes', lag: 3,
    description: 'Vom Bund an Länder und Gemeinden in Milliarden Euro pro Jahr. Negative Beträge verschieben Geld zum Bund. Der Steuersatz bleibt gleich. Die Gemeinden erhalten ihren Anteil nach dem Verteilungsschlüssel im Modell.',
    parameters: { bnPerYear: p('Zusätzlich an Länder und Gemeinden', 'Mrd. €', 0, -20, 20) },
    revenues: [{ parameter: 'bnPerYear', bnPerUnit: -1, level: 'federal', transfer: true }, { parameter: 'bnPerYear', bnPerUnit: 1, level: 'laender', transfer: true }],
  },
];

/** Whether a party's chair may also hold a government office or chair the parliamentary group, and the transition period. */
function separation(party: string, name: string, values: { government: number; groupChair: number; transition: number }, description: string): Spec {
  return {
    id: separationStatuteId(party), label: `Trennung von Amt und Mandat (${name})`, legalLevel: 'party_statute', issue: 'democracy_society', lag: 1, party, description,
    parameters: {
      government: p('Parteivorsitz und Regierungsamt getrennt', '0/1', values.government, 0, 1),
      groupChair: p('Parteivorsitz und Fraktionsvorsitz getrennt', '0/1', values.groupChair, 0, 1),
      transition: p('Übergangsfrist, um eines der Ämter abzugeben', 'Monate', values.transition, 0, 12),
    },
  };
}

/** The id of a party's statute on office and mandate. */
export function separationStatuteId(party: string): string {
  return `office_separation_${party.toLowerCase()}`;
}

export function scenarioInstitutions(): Institution[] {
  return SPECS.map(spec => {
    const values = Object.fromEntries(Object.entries(spec.parameters).map(([key, def]) => [key, def.reference]));
    return {
      id: spec.id, label: spec.label, description: spec.description, legalLevel: spec.legalLevel, issue: spec.issue,
      parameters: { ...values }, effective: { ...values }, ramps: {},
      parameterDefinitions: spec.parameters, implementationLag: spec.lag,
      positionEffects: spec.positions ?? [], problemEffects: spec.problems ?? [], costs: spec.costs ?? [], revenues: spec.revenues ?? [],
      incidence: spec.incidence ?? [], review: spec.review ?? [],
      ...(spec.transfer ? { transfer: { ...spec.transfer } } : {}),
      ...(spec.participation ? { participation: structuredClone(spec.participation) } : {}),
      ...(spec.delivery ? { delivery: structuredClone(spec.delivery) } : {}),
      ...(spec.emissions ? { emissions: spec.emissions.map(effect => ({ ...effect })) } : {}),
      history: [], provenance: 'scenario',
      amendment: AMENDMENT_OVERRIDES[spec.id]?.procedure ?? DEFAULT_AMENDMENT[spec.legalLevel] ?? 'federal_law',
      amendmentBasis: AMENDMENT_OVERRIDES[spec.id]?.basis,
      ...(spec.party ? { party: spec.party } : {}),
      ...(spec.media ? { media: { ...spec.media } } : {}),
      ...(spec.procedureRules ? { procedureRules: structuredClone(spec.procedureRules) } : {}),
      ...(spec.stage ? { stage: { ...spec.stage, procedures: [...spec.stage.procedures] } } : {}),
    };
  });
}
