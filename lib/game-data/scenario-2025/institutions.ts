import type {
  CostEffect, Institution, LegalLevel, ParameterDefinition, PositionEffect, ProblemEffect,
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
  },
  {
    id: 'public_housing', label: 'Gemeinnütziger und kommunaler Wohnungsbau', legalLevel: 'statute', issue: 'housing', lag: 18,
    description: 'Zusätzliche Bundesmittel für dauerhaft bezahlbare Wohnungen.',
    parameters: { bnPerYear: p('Zusätzliche Mittel', 'Mrd. €/Jahr', 0, 0, 20) },
    positions: [{ issue: 'housing', parameter: 'bnPerYear', perUnit: 0.015 }],
    problems: [{ issue: 'housing', parameter: 'bnPerYear', perUnit: -0.0012 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1 }],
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
    costs: [{ parameter: 'perCapitaEur', bnPerUnit: 0.084 }],
  },
  {
    id: 'retrofit_programme', label: 'Sanierungsoffensive für Gebäude', legalLevel: 'statute', issue: 'climate_energy', lag: 12,
    description: 'Förderung energetischer Sanierung und Heizungstausch.',
    parameters: { bnPerYear: p('Zusätzliche Förderung', 'Mrd. €/Jahr', 0, 0, 20) },
    positions: [{ issue: 'climate_energy', parameter: 'bnPerYear', perUnit: 0.012 }],
    problems: [{ issue: 'climate_energy', parameter: 'bnPerYear', perUnit: -0.0009 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1 }],
  },
  {
    id: 'heating_transition', label: 'Gebäudeenergiegesetz (Wärmewende)', legalLevel: 'statute', issue: 'climate_energy', lag: 3,
    description: 'Tempo der Umstellung auf klimafreundliche Heizungen.',
    parameters: { pace: p('Umstellungstempo', 'Index 0–1', 0.7, 0, 1) },
    positions: [{ issue: 'climate_energy', parameter: 'pace', perUnit: 0.25 }],
    problems: [{ issue: 'climate_energy', parameter: 'pace', perUnit: 0.004 }],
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
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1 }],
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
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1 }],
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
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1 }],
  },
  {
    id: 'infrastructure_fund', label: 'Sondervermögen Infrastruktur', legalLevel: 'constitution', issue: 'infrastructure', lag: 12,
    description: 'Kreditfinanzierte Investitionen in Brücken, Schienen, Netze und Schulen.',
    parameters: { bnPerYear: p('Investitionen', 'Mrd. €/Jahr', 0, 0, 80) },
    positions: [
      { issue: 'infrastructure', parameter: 'bnPerYear', perUnit: 0.004 },
      { issue: 'budget_taxes', parameter: 'bnPerYear', perUnit: 0.002 },
    ],
    problems: [{ issue: 'infrastructure', parameter: 'bnPerYear', perUnit: -0.0001 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 0.15 }],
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
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1 }],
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
    costs: [{ parameter: 'subsidyBn', bnPerUnit: 1 }],
  },
  {
    id: 'top_income_tax', label: 'Spitzensteuersatz', legalLevel: 'statute', issue: 'budget_taxes', lag: 12,
    description: 'Höchster Grenzsteuersatz der Einkommensteuer (inkl. Reichensteuer).',
    parameters: { topRatePct: p('Spitzensteuersatz', '%', 45, 40, 55) },
    positions: [{ issue: 'budget_taxes', parameter: 'topRatePct', perUnit: 0.02 }],
    problems: [{ issue: 'budget_taxes', parameter: 'topRatePct', perUnit: -0.0006 }],
  },
  {
    id: 'wealth_tax', label: 'Vermögensteuer', legalLevel: 'statute', issue: 'budget_taxes', lag: 12,
    description: 'Steuer auf sehr große Vermögen; seit 1997 nicht erhoben. Das Aufkommen stünde den Ländern zu.',
    parameters: { ratePct: p('Steuersatz', '%', 0, 0, 3) },
    positions: [{ issue: 'budget_taxes', parameter: 'ratePct', perUnit: 0.12 }],
    problems: [{ issue: 'budget_taxes', parameter: 'ratePct', perUnit: -0.004, assumption: 'wealth_tax_yield' }],
  },
  {
    id: 'tax_enforcement', label: 'Steuervollzug & Steuerschlupflöcher', legalLevel: 'statute', issue: 'budget_taxes', lag: 12,
    description: 'Ausstattung der Steuerverwaltung und Schließung von Gestaltungsmodellen.',
    parameters: { strength: p('Vollzugsstärke', 'Index 0–1', 0.3, 0, 1) },
    positions: [{ issue: 'budget_taxes', parameter: 'strength', perUnit: 0.05 }],
    problems: [{ issue: 'budget_taxes', parameter: 'strength', perUnit: -0.003 }],
  },
  {
    id: 'spending_restraint', label: 'Haushaltskonsolidierung', legalLevel: 'statute', issue: 'budget_taxes', lag: 3,
    description: 'Kürzungen und Umschichtungen im Bundeshaushalt.',
    parameters: { cutsBn: p('Kürzungen', 'Mrd. €/Jahr', 0, 0, 40) },
    positions: [
      { issue: 'budget_taxes', parameter: 'cutsBn', perUnit: -0.006 },
      { issue: 'pensions_social', parameter: 'cutsBn', perUnit: -0.002 },
      { issue: 'education', parameter: 'cutsBn', perUnit: -0.001 },
    ],
    problems: [
      { issue: 'budget_taxes', parameter: 'cutsBn', perUnit: -0.0003 },
      { issue: 'pensions_social', parameter: 'cutsBn', perUnit: 0.0001 },
    ],
  },
  {
    id: 'corporate_tax', label: 'Unternehmenssteuern', legalLevel: 'statute', issue: 'budget_taxes', lag: 6,
    description: 'Kombinierte Belastung aus Körperschaft- und Gewerbesteuer.',
    parameters: { ratePct: p('Steuerbelastung', '%', 30, 20, 35) },
    positions: [{ issue: 'budget_taxes', parameter: 'ratePct', perUnit: 0.015 }],
    problems: [
      { issue: 'economy_industry', parameter: 'ratePct', perUnit: 0.0008 },
      { issue: 'budget_taxes', parameter: 'ratePct', perUnit: -0.0005 },
    ],
  },
  {
    id: 'education_programme', label: 'Startchancen- und Bildungsprogramm', legalLevel: 'statute', issue: 'education', lag: 12,
    description: 'Bundesmittel für Schulen in schwieriger Lage, Ganztag und Personal.',
    parameters: { bnPerYear: p('Bundesmittel', 'Mrd. €/Jahr', 1, 0, 15) },
    positions: [{ issue: 'education', parameter: 'bnPerYear', perUnit: 0.03 }],
    problems: [{ issue: 'education', parameter: 'bnPerYear', perUnit: -0.0015 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1 }],
  },
  {
    id: 'care_staffing', label: 'Personalstandards in der Pflege', legalLevel: 'regulation', issue: 'care_health', lag: 6,
    description: 'Verbindliche Personalbemessung in Kliniken und Heimen.',
    parameters: { strictness: p('Verbindlichkeit', 'Index 0–1', 0.3, 0, 1) },
    positions: [{ issue: 'care_health', parameter: 'strictness', perUnit: 0.3 }],
    problems: [{ issue: 'care_health', parameter: 'strictness', perUnit: -0.006 }],
    costs: [{ parameter: 'strictness', bnPerUnit: 3 }],
  },
  {
    id: 'care_training', label: 'Ausbildungsoffensive Pflege', legalLevel: 'statute', issue: 'care_health', lag: 18,
    description: 'Ausbildung, Anerkennung und Anwerbung von Pflegekräften.',
    parameters: { bnPerYear: p('Mittel', 'Mrd. €/Jahr', 0, 0, 8) },
    positions: [{ issue: 'care_health', parameter: 'bnPerYear', perUnit: 0.02 }],
    problems: [{ issue: 'care_health', parameter: 'bnPerYear', perUnit: -0.0015 }],
    costs: [{ parameter: 'bnPerYear', bnPerUnit: 1 }],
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
    costs: [{ parameter: 'fundingMEur', bnPerUnit: 0.001 }],
  },
  {
    id: 'pension_level', label: 'Rentenniveau (Haltelinie)', legalLevel: 'statute', issue: 'pensions_social', lag: 3,
    description: 'Garantiertes Sicherungsniveau der gesetzlichen Rente.',
    parameters: { levelPct: p('Rentenniveau', '%', 48, 43, 53) },
    positions: [{ issue: 'pensions_social', parameter: 'levelPct', perUnit: 0.04 }],
    problems: [{ issue: 'pensions_social', parameter: 'levelPct', perUnit: -0.002 }],
    costs: [{ parameter: 'levelPct', bnPerUnit: 4 }],
  },
  {
    id: 'basic_income_support', label: 'Bürgergeld / Grundsicherung', legalLevel: 'statute', issue: 'pensions_social', lag: 6,
    description: 'Höhe und Bedingungen der Grundsicherung für Arbeitsuchende.',
    parameters: { generosity: p('Leistungsniveau', 'Index 0–1', 0.5, 0, 1) },
    positions: [{ issue: 'pensions_social', parameter: 'generosity', perUnit: 0.3 }],
    problems: [{ issue: 'pensions_social', parameter: 'generosity', perUnit: -0.004 }],
    costs: [{ parameter: 'generosity', bnPerUnit: 10 }],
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
    costs: [{ parameter: 'pctGdp', bnPerUnit: 10 }],
  },
  {
    id: 'spd_member_vote', label: 'SPD-Mitgliederentscheid über den Regierungskurs', legalLevel: 'party_statute', issue: 'democracy_society', lag: 1,
    description: 'Parteistatut: Die Mitglieder stimmen über zentrale Richtungsentscheidungen der Regierungsbeteiligung ab.',
    parameters: { enabled: p('Eingeführt', '0/1', 0, 0, 1) },
  },
];

export function scenarioInstitutions(): Institution[] {
  return SPECS.map(spec => {
    const values = Object.fromEntries(Object.entries(spec.parameters).map(([key, def]) => [key, def.reference]));
    return {
      id: spec.id, label: spec.label, description: spec.description, legalLevel: spec.legalLevel, issue: spec.issue,
      parameters: { ...values }, effective: { ...values }, ramps: {},
      parameterDefinitions: spec.parameters, implementationLag: spec.lag,
      positionEffects: spec.positions ?? [], problemEffects: spec.problems ?? [], costs: spec.costs ?? [],
      history: [], provenance: 'scenario',
      amendment: AMENDMENT_OVERRIDES[spec.id]?.procedure ?? DEFAULT_AMENDMENT[spec.legalLevel] ?? 'federal_law',
      amendmentBasis: AMENDMENT_OVERRIDES[spec.id]?.basis,
    };
  });
}
