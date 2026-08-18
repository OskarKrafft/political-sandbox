/**
 * Core Enums & Constants — Canonical Source of Truth
 * See docs/ai_context/data_model.md for full specification.
 */

// ==========================================
// 1. PARTY
// ==========================================

export type Party = 'SPD' | 'CDU' | 'GRUNE' | 'FDP' | 'LINKE' | 'AFD' | 'BSW' | 'SSW';

export const PARTY_IDS: Party[] = ['SPD', 'CDU', 'GRUNE', 'FDP', 'LINKE', 'AFD', 'BSW', 'SSW'];

export const PARTY_DISPLAY_NAMES: Record<Party, string> = {
  SPD: 'SPD',
  CDU: 'CDU/CSU',
  GRUNE: 'Bündnis 90/Die Grünen',
  FDP: 'FDP',
  LINKE: 'Die Linke',
  AFD: 'AfD',
  BSW: 'BSW',
  SSW: 'SSW',
};

export const PARTY_COLORS: Record<Party, string> = {
  SPD: '#E3000F',
  CDU: '#151518',
  GRUNE: '#46962b',
  FDP: '#FFED00',
  LINKE: '#BE3075',
  AFD: '#009EE0',
  BSW: '#FF8000',
  SSW: '#002F5D',
};

// ==========================================
// 2. MINISTRY
// ==========================================

export type Ministry =
  | 'Kanzleramt'
  | 'Finanzen'
  | 'Inneres'
  | 'Auswärtiges'
  | 'Wirtschaft'
  | 'Verteidigung'
  | 'Justiz'
  | 'Arbeit & Soziales'
  | 'Gesundheit'
  | 'Verkehr'
  | 'Umwelt'
  | 'Landwirtschaft'
  | 'Bildung'
  | 'Wohnen'
  | 'Forschung'
  | 'Digitales'
  | 'Entwicklung';

// ==========================================
// 3. POLICY CLUSTER (Gameplay Level — 5)
// ==========================================

export type PolicyCluster =
  | 'wirtschaft_arbeit_finanzen'
  | 'klima_umwelt_infrastruktur'
  | 'staat_gesellschaft_recht'
  | 'bildung_zukunft_innovation'
  | 'aussen_europa_verteidigung';

export const POLICY_CLUSTER_DISPLAY_NAMES: Record<PolicyCluster, string> = {
  wirtschaft_arbeit_finanzen: 'Wirtschaft, Arbeit & Finanzen',
  klima_umwelt_infrastruktur: 'Klima, Umwelt & Infrastruktur',
  staat_gesellschaft_recht: 'Staat, Gesellschaft & Recht',
  bildung_zukunft_innovation: 'Bildung, Zukunft & Innovation',
  aussen_europa_verteidigung: 'Außen, Europa & Verteidigung',
};

// ==========================================
// 4. POLICY FIELD (Content Level — 16)
// ==========================================

export type PolicyField =
  | 'wirtschaftspolitik'
  | 'arbeits_sozialpolitik'
  | 'finanzpolitik'
  | 'klima_energie'
  | 'umwelt_naturschutz'
  | 'verkehr_infrastruktur'
  | 'wohnen_bauen'
  | 'innenpolitik_sicherheit'
  | 'migration_integration'
  | 'gesellschaft_familie'
  | 'gesundheit_pflege'
  | 'bildung_forschung'
  | 'digitales'
  | 'europapolitik'
  | 'aussenpolitik'
  | 'verteidigung';

/** Maps each PolicyField to its parent PolicyCluster */
export const POLICY_FIELD_TO_CLUSTER: Record<PolicyField, PolicyCluster> = {
  wirtschaftspolitik: 'wirtschaft_arbeit_finanzen',
  arbeits_sozialpolitik: 'wirtschaft_arbeit_finanzen',
  finanzpolitik: 'wirtschaft_arbeit_finanzen',
  klima_energie: 'klima_umwelt_infrastruktur',
  umwelt_naturschutz: 'klima_umwelt_infrastruktur',
  verkehr_infrastruktur: 'klima_umwelt_infrastruktur',
  wohnen_bauen: 'klima_umwelt_infrastruktur',
  innenpolitik_sicherheit: 'staat_gesellschaft_recht',
  migration_integration: 'staat_gesellschaft_recht',
  gesellschaft_familie: 'staat_gesellschaft_recht',
  gesundheit_pflege: 'staat_gesellschaft_recht',
  bildung_forschung: 'bildung_zukunft_innovation',
  digitales: 'bildung_zukunft_innovation',
  europapolitik: 'aussen_europa_verteidigung',
  aussenpolitik: 'aussen_europa_verteidigung',
  verteidigung: 'aussen_europa_verteidigung',
};

export const POLICY_FIELD_DISPLAY_NAMES: Record<PolicyField, string> = {
  wirtschaftspolitik: 'Wirtschaftspolitik',
  arbeits_sozialpolitik: 'Arbeits- und Sozialpolitik',
  finanzpolitik: 'Finanzpolitik',
  klima_energie: 'Klima & Energie',
  umwelt_naturschutz: 'Umwelt & Naturschutz',
  verkehr_infrastruktur: 'Verkehr & Infrastruktur',
  wohnen_bauen: 'Wohnen & Bauen',
  innenpolitik_sicherheit: 'Innenpolitik & Sicherheit',
  migration_integration: 'Migration & Integration',
  gesellschaft_familie: 'Gesellschaft & Familie',
  gesundheit_pflege: 'Gesundheit & Pflege',
  bildung_forschung: 'Bildung & Forschung',
  digitales: 'Digitales',
  europapolitik: 'Europapolitik',
  aussenpolitik: 'Außenpolitik',
  verteidigung: 'Verteidigung',
};

// ==========================================
// 5. i18n
// ==========================================

export type LocalizedString = string | { en: string; de: string };

// ==========================================
// 6. SPD FACTION
// ==========================================

export type SPDFaction = 'jusos' | 'seeheimer' | 'parlamentarische_linke';

export const SPD_FACTION_DISPLAY_NAMES: Record<SPDFaction, string> = {
  jusos: 'Jusos',
  seeheimer: 'Seeheimer Kreis',
  parlamentarische_linke: 'Parlamentarische Linke',
};
