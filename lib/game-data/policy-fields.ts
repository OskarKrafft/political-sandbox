/**
 * Policy Field & Cluster Definitions.
 * Canonical source. See docs/data_model.md.
 */

import type { PolicyField, PolicyCluster } from '../types/enums';
import { POLICY_FIELD_TO_CLUSTER, POLICY_FIELD_DISPLAY_NAMES, POLICY_CLUSTER_DISPLAY_NAMES } from '../types/enums';
import type { PolicyFieldDefinition } from '../types/static-data';

export const POLICY_FIELDS: PolicyFieldDefinition[] = [
  // Wirtschaft, Arbeit & Finanzen
  { id: 'wirtschaftspolitik', displayName: 'Wirtschaftspolitik', cluster: 'wirtschaft_arbeit_finanzen', description: 'Industrie, Mittelstand, Handel, Subventionen' },
  { id: 'arbeits_sozialpolitik', displayName: 'Arbeits- und Sozialpolitik', cluster: 'wirtschaft_arbeit_finanzen', description: 'Renten, Bürgergeld, Mindestlohn, Arbeitsrecht, Gewerkschaften' },
  { id: 'finanzpolitik', displayName: 'Finanzpolitik', cluster: 'wirtschaft_arbeit_finanzen', description: 'Steuern, Haushalt, Schuldenbremse' },

  // Klima, Umwelt & Infrastruktur
  { id: 'klima_energie', displayName: 'Klima & Energie', cluster: 'klima_umwelt_infrastruktur', description: 'Energiewende, Kohleausstieg, Erneuerbare Energien, Strompreise' },
  { id: 'umwelt_naturschutz', displayName: 'Umwelt & Naturschutz', cluster: 'klima_umwelt_infrastruktur', description: 'Artenvielfalt, Landwirtschaftspolitik, Tierschutz' },
  { id: 'verkehr_infrastruktur', displayName: 'Verkehr & Infrastruktur', cluster: 'klima_umwelt_infrastruktur', description: 'Schiene, Straße, ÖPNV, Elektromobilität' },
  { id: 'wohnen_bauen', displayName: 'Wohnen & Bauen', cluster: 'klima_umwelt_infrastruktur', description: 'Mieten, sozialer Wohnungsbau, Bauvorschriften' },

  // Staat, Gesellschaft & Recht
  { id: 'innenpolitik_sicherheit', displayName: 'Innenpolitik & Sicherheit', cluster: 'staat_gesellschaft_recht', description: 'Polizei, Verfassungsschutz, Kriminalitätsbekämpfung, Extremismusprävention' },
  { id: 'migration_integration', displayName: 'Migration & Integration', cluster: 'staat_gesellschaft_recht', description: 'Asylrecht, Fachkräfteeinwanderung, Abschiebung, Integrationsmaßnahmen' },
  { id: 'gesellschaft_familie', displayName: 'Gesellschaft & Familie', cluster: 'staat_gesellschaft_recht', description: 'Gleichstellung, Familienförderung, Demografischer Wandel' },
  { id: 'gesundheit_pflege', displayName: 'Gesundheit & Pflege', cluster: 'staat_gesellschaft_recht', description: 'Krankenversicherung, Krankenhausreform, Pflegekräftemangel' },

  // Bildung, Zukunft & Innovation
  { id: 'bildung_forschung', displayName: 'Bildung & Forschung', cluster: 'bildung_zukunft_innovation', description: 'Schulen, Universitäten, Grundlagenforschung' },
  { id: 'digitales', displayName: 'Digitales', cluster: 'bildung_zukunft_innovation', description: 'Breitbandausbau, Digitalisierung der Verwaltung, KI, Datenschutz' },

  // Außen, Europa & Verteidigung
  { id: 'europapolitik', displayName: 'Europapolitik', cluster: 'aussen_europa_verteidigung', description: 'EU-Integration, Euro, EU-Gesetzgebung' },
  { id: 'aussenpolitik', displayName: 'Außenpolitik', cluster: 'aussen_europa_verteidigung', description: 'Diplomatie, internationale Verträge, Entwicklungshilfe' },
  { id: 'verteidigung', displayName: 'Verteidigung', cluster: 'aussen_europa_verteidigung', description: 'Bundeswehr, NATO, Waffenlieferungen, Rüstungsindustrie' },
];

/** Policy fields grouped by cluster */
export const POLICY_FIELDS_BY_CLUSTER: Record<PolicyCluster, PolicyFieldDefinition[]> = {
  wirtschaft_arbeit_finanzen: POLICY_FIELDS.filter(f => f.cluster === 'wirtschaft_arbeit_finanzen'),
  klima_umwelt_infrastruktur: POLICY_FIELDS.filter(f => f.cluster === 'klima_umwelt_infrastruktur'),
  staat_gesellschaft_recht: POLICY_FIELDS.filter(f => f.cluster === 'staat_gesellschaft_recht'),
  bildung_zukunft_innovation: POLICY_FIELDS.filter(f => f.cluster === 'bildung_zukunft_innovation'),
  aussen_europa_verteidigung: POLICY_FIELDS.filter(f => f.cluster === 'aussen_europa_verteidigung'),
};

// Re-export enum utilities for convenience
export { POLICY_FIELD_TO_CLUSTER, POLICY_FIELD_DISPLAY_NAMES, POLICY_CLUSTER_DISPLAY_NAMES };
