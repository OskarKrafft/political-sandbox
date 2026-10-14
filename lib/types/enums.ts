/**
 * Identifiers and display names of the 2025 scenario.
 *
 * The types are open ("Known… | string"): parties, ministries, clusters and
 * wings are vocabulary of the world, not grammar (vision 11.2, shortcut 4).
 * Parties founded during play or portfolios the Game Master creates use new
 * ids; the maps below cover the scenario's own ids (checked with
 * `satisfies`) and callers fall back to the id for anything new.
 */

// ==========================================
// 1. PARTY
// ==========================================

/** Parties of the 2025 scenario; the type stays open for parties founded during play. */
export type KnownParty = 'SPD' | 'CDU' | 'GRUNE' | 'FDP' | 'LINKE' | 'AFD' | 'BSW' | 'SSW';
export type Party = KnownParty | (string & {});

/** The parties of the 2025 scenario (the Bundestag after the February 2025 election, plus BSW and FDP). */
export const PARTY_IDS: Party[] = ['SPD', 'CDU', 'GRUNE', 'FDP', 'LINKE', 'AFD', 'BSW', 'SSW'];

/** Display name of a party, falling back to its id for parties founded during play. */
export const partyDisplayName = (party: Party): string => PARTY_DISPLAY_NAMES[party] ?? party;

export const PARTY_DISPLAY_NAMES: Record<Party, string> = {
  SPD: 'SPD',
  CDU: 'CDU/CSU',
  GRUNE: 'Bündnis 90/Die Grünen',
  FDP: 'FDP',
  LINKE: 'Die Linke',
  AFD: 'AfD',
  BSW: 'BSW',
  SSW: 'SSW',
} satisfies Record<KnownParty, string>;

/**
 * Party colours as theme tokens (app/globals.css): each party has a value for
 * the light and the dark theme, so a colour stays legible on either ground.
 * Usable wherever CSS takes a colour (style, SVG fill); mix transparency with
 * `color-mix(…)`, never by appending hex digits.
 */
export const PARTY_COLORS: Record<Party, string> = {
  SPD: 'var(--color-party-spd)',
  CDU: 'var(--color-party-cdu)',
  GRUNE: 'var(--color-party-greens)',
  FDP: 'var(--color-party-fdp)',
  LINKE: 'var(--color-party-linke)',
  AFD: 'var(--color-party-afd)',
  BSW: 'var(--color-party-bsw)',
  SSW: 'var(--color-party-ssw)',
} satisfies Record<KnownParty, string>;

// ==========================================
// 2. MINISTRY
// ==========================================

/** Ministries of the 2025 scenario; open for portfolios created during play. */
export type Ministry = KnownMinistry | (string & {});
export type KnownMinistry =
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

export type PolicyCluster = KnownPolicyCluster | (string & {});
export type KnownPolicyCluster =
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
} satisfies Record<KnownPolicyCluster, string>;

// ==========================================
// 4. POLICY FIELD (Content Level — 16)
// ==========================================

export type PolicyField = KnownPolicyField | (string & {});
export type KnownPolicyField =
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
} satisfies Record<KnownPolicyField, PolicyCluster>;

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
} satisfies Record<KnownPolicyField, string>;

// ==========================================
// 5. i18n
// ==========================================

export type LocalizedString = string | { en: string; de: string };

// ==========================================
// 6. SPD FACTION
// ==========================================

export type KnownSPDFaction = 'jusos' | 'seeheimer' | 'parlamentarische_linke';
/** Wings of the player's party; open for wings that form during play. */
export type SPDFaction = KnownSPDFaction | (string & {});

export const SPD_FACTION_DISPLAY_NAMES: Record<SPDFaction, string> = {
  jusos: 'Jusos',
  seeheimer: 'Seeheimer Kreis',
  parlamentarische_linke: 'Parlamentarische Linke',
} satisfies Record<KnownSPDFaction, string>;
