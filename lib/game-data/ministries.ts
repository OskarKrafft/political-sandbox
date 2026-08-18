/**
 * Ministry Definitions — Static metadata.
 * Canonical source. See docs/ai_context/data_model.md.
 */

import type { Ministry } from '../types/enums';
import type { MinistryDefinition } from '../types/static-data';

export const MINISTRIES: MinistryDefinition[] = [
  { id: 'Kanzleramt', displayName: 'Bundeskanzleramt', shortName: 'Kanzleramt', powerRating: 75, policyFields: [], description: 'Regierungsführung & Koordination' },
  { id: 'Finanzen', displayName: 'Bundesministerium der Finanzen', shortName: 'Finanzen', powerRating: 75, policyFields: ['finanzpolitik', 'wirtschaftspolitik'], description: 'Haushalt & Schuldenbremse' },
  { id: 'Inneres', displayName: 'Bundesministerium des Innern', shortName: 'Inneres', powerRating: 75, policyFields: ['innenpolitik_sicherheit', 'migration_integration'], description: 'Sicherheit & Migration' },
  { id: 'Auswärtiges', displayName: 'Auswärtiges Amt', shortName: 'Auswärtiges', powerRating: 75, policyFields: ['aussenpolitik', 'europapolitik'], description: 'Internationale Beziehungen' },
  { id: 'Wirtschaft', displayName: 'Bundesministerium für Wirtschaft und Klimaschutz', shortName: 'Wirtschaft', powerRating: 50, policyFields: ['wirtschaftspolitik', 'klima_energie'], description: 'Standort & Energie' },
  { id: 'Verteidigung', displayName: 'Bundesministerium der Verteidigung', shortName: 'Verteidigung', powerRating: 50, policyFields: ['verteidigung'], description: 'Bundeswehr & NATO' },
  { id: 'Arbeit & Soziales', displayName: 'Bundesministerium für Arbeit und Soziales', shortName: 'Arbeit & Soziales', powerRating: 50, policyFields: ['arbeits_sozialpolitik'], description: 'Rente & Arbeitsmarkt' },
  { id: 'Umwelt', displayName: 'Bundesministerium für Umwelt, Naturschutz und nukleare Sicherheit', shortName: 'Umwelt', powerRating: 50, policyFields: ['umwelt_naturschutz', 'klima_energie'], description: 'Klima & Naturschutz' },
  { id: 'Verkehr', displayName: 'Bundesministerium für Digitales und Verkehr', shortName: 'Verkehr', powerRating: 50, policyFields: ['verkehr_infrastruktur'], description: 'Bahn & Infrastruktur' },
  { id: 'Justiz', displayName: 'Bundesministerium der Justiz', shortName: 'Justiz', powerRating: 25, policyFields: ['innenpolitik_sicherheit'], description: 'Rechtsstaat & Verfassung' },
  { id: 'Gesundheit', displayName: 'Bundesministerium für Gesundheit', shortName: 'Gesundheit', powerRating: 25, policyFields: ['gesundheit_pflege'], description: 'Krankenhäuser & Pflege' },
  { id: 'Bildung', displayName: 'Bundesministerium für Bildung und Forschung', shortName: 'Bildung', powerRating: 25, policyFields: ['bildung_forschung'], description: 'Schulen & Forschung' },
  { id: 'Landwirtschaft', displayName: 'Bundesministerium für Ernährung und Landwirtschaft', shortName: 'Landwirtschaft', powerRating: 25, policyFields: ['umwelt_naturschutz'], description: 'Ernährung & Agrar' },
  { id: 'Wohnen', displayName: 'Bundesministerium für Wohnen, Stadtentwicklung und Bauwesen', shortName: 'Wohnen', powerRating: 25, policyFields: ['wohnen_bauen'], description: 'Bau & Mieten' },
  { id: 'Forschung', displayName: 'Bundesministerium für Forschung', shortName: 'Forschung', powerRating: 25, policyFields: ['bildung_forschung', 'digitales'], description: 'Innovation & Zukunft' },
  { id: 'Digitales', displayName: 'Bundesministerium für Digitales', shortName: 'Digitales', powerRating: 25, policyFields: ['digitales'], description: 'Digitalisierung' },
  { id: 'Entwicklung', displayName: 'Bundesministerium für wirtschaftliche Zusammenarbeit und Entwicklung', shortName: 'Entwicklung', powerRating: 25, policyFields: ['aussenpolitik'], description: 'Globale Verantwortung' },
];

/** Ministries indexed by ID for quick lookup */
export const MINISTRY_MAP: Record<Ministry, MinistryDefinition> = Object.fromEntries(
  MINISTRIES.map(m => [m.id, m])
) as Record<Ministry, MinistryDefinition>;

/** Power ratings indexed by ministry ID */
export const MINISTRY_POWER_RATINGS: Record<string, number> = Object.fromEntries(
  MINISTRIES.map(m => [m.id, m.powerRating])
);

export const TOTAL_MINISTRY_POWER = MINISTRIES
  .filter(m => m.id !== 'Kanzleramt')
  .reduce((sum, m) => sum + m.powerRating, 0);
