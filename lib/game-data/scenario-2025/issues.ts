import type { IssueDefinition } from '@/lib/types/world';

/**
 * Policy dimensions of the 2025 scenario. 0 and 1 are the poles; the problem
 * stock (0–1) measures how pressing the situation is. Trends are authored
 * scenario assumptions for February 2025 and are meant to be replaced by
 * data-driven trends in Milestone 2.
 */
export const ISSUES: IssueDefinition[] = [
  { id: 'labour', label: 'Arbeit & Löhne', lowPole: 'flexibler Arbeitsmarkt', highPole: 'starker Beschäftigtenschutz, hoher Mindestlohn', problemLabel: 'Niedriglöhne und unsichere Arbeit', cluster: 'wirtschaft_arbeit_finanzen', ministry: 'Arbeit & Soziales', problemTrend: 0.002 },
  { id: 'pensions_social', label: 'Rente & soziale Sicherheit', lowPole: 'schlanker Sozialstaat, private Vorsorge', highPole: 'großzügige gesetzliche Absicherung', problemLabel: 'Angst vor Altersarmut und sozialem Abstieg', cluster: 'wirtschaft_arbeit_finanzen', ministry: 'Arbeit & Soziales', problemTrend: 0.002 },
  { id: 'housing', label: 'Wohnen & Mieten', lowPole: 'Marktsteuerung', highPole: 'starker Mieterschutz, öffentlicher Wohnungsbau', problemLabel: 'Mietbelastung und Wohnungsmangel', cluster: 'klima_umwelt_infrastruktur', ministry: 'Wohnen', problemTrend: 0.004 },
  { id: 'climate_energy', label: 'Klima & Energie', lowPole: 'geringe Klimaambition', highPole: 'hohe Klimaambition', problemLabel: 'Energiekosten und Klimarückstand', cluster: 'klima_umwelt_infrastruktur', ministry: 'Wirtschaft', problemTrend: 0.002 },
  { id: 'economy_industry', label: 'Wirtschaft & Industrie', lowPole: 'Marktlösungen ohne Subventionen', highPole: 'aktive staatliche Industriepolitik', problemLabel: 'Deindustrialisierung und Arbeitsplatzverluste', cluster: 'wirtschaft_arbeit_finanzen', ministry: 'Wirtschaft', problemTrend: 0.003 },
  { id: 'budget_taxes', label: 'Steuern & Haushalt', lowPole: 'Steuersenkungen und Konsolidierung', highPole: 'Umverteilung und mehr öffentliche Ausgaben', problemLabel: 'Haushaltslöcher und Finanzierungsdruck', cluster: 'wirtschaft_arbeit_finanzen', ministry: 'Finanzen', problemTrend: 0.0005 },
  { id: 'infrastructure', label: 'Verkehr & Infrastruktur', lowPole: 'geringe öffentliche Investitionen', highPole: 'große Investitionsoffensive', problemLabel: 'Marode Brücken, Schienen und Netze', cluster: 'klima_umwelt_infrastruktur', ministry: 'Verkehr', problemTrend: 0.003 },
  { id: 'migration', label: 'Migration & Integration', lowPole: 'restriktive Begrenzung', highPole: 'offene, humanitäre Politik', problemLabel: 'Integrationsdruck und gefühlter Kontrollverlust', cluster: 'staat_gesellschaft_recht', ministry: 'Inneres', problemTrend: 0.001 },
  { id: 'security_defence', label: 'Sicherheit & Verteidigung', lowPole: 'Zurückhaltung, Bürgerrechte zuerst', highPole: 'starke Sicherheits- und Verteidigungspolitik', problemLabel: 'Bedrohungsgefühl nach innen und außen', cluster: 'aussen_europa_verteidigung', ministry: 'Verteidigung', problemTrend: 0.002 },
  { id: 'education', label: 'Bildung', lowPole: 'Status quo, geringe Bundesrolle', highPole: 'große Bildungsoffensive', problemLabel: 'Lehrkräftemangel und ungleiche Chancen', cluster: 'bildung_zukunft_innovation', ministry: 'Bildung', problemTrend: 0.002 },
  { id: 'care_health', label: 'Gesundheit & Pflege', lowPole: 'Kostendämpfung, Markt', highPole: 'öffentliche Investitionen, Personalstandards', problemLabel: 'Pflegenotstand und Versorgungslücken', cluster: 'staat_gesellschaft_recht', ministry: 'Gesundheit', problemTrend: 0.003 },
  { id: 'democracy_society', label: 'Demokratie & Zusammenhalt', lowPole: 'traditionell, national-konservativ', highPole: 'progressiv, aktive Demokratieförderung', problemLabel: 'Polarisierung und Vertrauensverlust', cluster: 'staat_gesellschaft_recht', ministry: 'Bildung', problemTrend: 0.002 },
  // Monetary policy is made in Frankfurt: only EU-level rules move the course; the problem follows inflation (M2, fourth slice).
  { id: 'money', label: 'Geld & Preise', lowPole: 'Preisstabilität zuerst, unabhängige Zentralbank', highPole: 'Wachstum und Beschäftigung zuerst, politisch gesteuerte Geldpolitik', problemLabel: 'Teuerung und Kaufkraftverlust', cluster: 'wirtschaft_arbeit_finanzen', ministry: 'Finanzen', problemTrend: 0, level: 'eu' },
];

export const ISSUE_IDS = ISSUES.map(issue => issue.id);

/** Government policy position at the start (inherited from the traffic-light coalition). */
export const BASE_POLICY: Record<string, number> = {
  labour: 0.55, pensions_social: 0.6, housing: 0.45, climate_energy: 0.6, economy_industry: 0.45, budget_taxes: 0.4,
  infrastructure: 0.45, migration: 0.55, security_defence: 0.55, education: 0.45, care_health: 0.5, democracy_society: 0.6,
  // An independent ECB committed first to price stability (Art. 127, 130 AEUV).
  money: 0.2,
};

/** Problem pressure in February 2025 (authored estimates). */
export const INITIAL_PROBLEMS: Record<string, number> = {
  labour: 0.45, pensions_social: 0.5, housing: 0.65, climate_energy: 0.55, economy_industry: 0.6, budget_taxes: 0.55,
  infrastructure: 0.65, migration: 0.6, security_defence: 0.55, education: 0.55, care_health: 0.6, democracy_society: 0.5,
  // Prices are about a fifth above 2020 after the inflation of 2022–23; the cost of living remains a concern.
  money: 0.45,
};

/** Builds a full issue record from a compact positional list (in ISSUES order). */
export function byIssue(values: number[]): Record<string, number> {
  if (values.length !== ISSUE_IDS.length) throw new Error(`Expected ${ISSUE_IDS.length} values, got ${values.length}`);
  return Object.fromEntries(ISSUE_IDS.map((id, index) => [id, values[index]]));
}
