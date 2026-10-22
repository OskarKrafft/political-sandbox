/**
 * Campaign Promises — Initial commitments per party.
 * Canonical source. See docs/ai_context/data_model.md.
 */

import type { CampaignPromise } from '../types/game-state';

export const INITIAL_SPD_PROMISES: CampaignPromise[] = [
  {
    id: 'spd-1', party: 'SPD', category: 'ministry', priority: 'high',
    text: 'Arbeitsministerium für soziale Gerechtigkeit',
    policyField: 'arbeits_sozialpolitik',
    fulfilled: false,
  },
  {
    id: 'spd-2', party: 'SPD', category: 'policy', priority: 'high',
    text: 'Erhöhung des Mindestlohns auf 15€',
    policyField: 'arbeits_sozialpolitik',
    fulfilled: false,
  },
  {
    id: 'spd-3', party: 'SPD', category: 'ministry', priority: 'medium',
    text: 'Klimaschutzministerium besetzen',
    policyField: 'klima_energie',
    fulfilled: false,
  },
  {
    id: 'spd-4', party: 'SPD', category: 'policy', priority: 'medium',
    text: 'Mietpreisbremse verschärfen',
    policyField: 'wohnen_bauen',
    fulfilled: false,
  },
];

export const INITIAL_CDU_PROMISES: CampaignPromise[] = [
  {
    id: 'cdu-1', party: 'CDU', category: 'ministry', priority: 'high',
    text: 'Finanzministerium zur Haushaltsdisziplin',
    policyField: 'finanzpolitik',
    fulfilled: false,
  },
  {
    id: 'cdu-2', party: 'CDU', category: 'policy', priority: 'high',
    text: 'Schuldenbremse strikt einhalten',
    policyField: 'finanzpolitik',
    fulfilled: false,
  },
  {
    id: 'cdu-3', party: 'CDU', category: 'ministry', priority: 'medium',
    text: 'Verteidigungsministerium stärken',
    policyField: 'verteidigung',
    fulfilled: false,
  },
  {
    id: 'cdu-4', party: 'CDU', category: 'policy', priority: 'medium',
    text: 'Migrationsbegrenzung durchsetzen',
    policyField: 'migration_integration',
    fulfilled: false,
  },
];
