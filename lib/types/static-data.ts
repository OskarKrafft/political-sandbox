/**
 * Static Game Data Interfaces — Immutable during gameplay.
 * See docs/ai_context/data_model.md for full specification.
 */

import type { Party, Ministry, PolicyField, PolicyCluster } from './enums';

// ==========================================
// PARTY IDENTITY — "DNA" of a party
// ==========================================

export interface PartyIdentity {
  id: Party;
  displayName: string;
  corePhilosophy: string;
  rhetoricGuidelines: string;
  redLines: string[];
  preferredMinistries: Ministry[];
  color: string;
}

// ==========================================
// POLITICIAN PROFILE
// ==========================================

export interface PoliticianProfile {
  id: string;
  name: string;
  party: Party;
  role: string;
  image?: string;

  // Qualitative profile (for AI prompting)
  bio: string;
  strengths: string[];
  weaknesses: string[];

  // The one numeric stat (reflects polling/public perception)
  popularity: number; // 0-100

  // Relationships (for chemistry calculation)
  relationships: Record<string, number>; // politician_id → chemistry (-100 to +100)
}

// ==========================================
// MINISTRY DEFINITION
// ==========================================

export interface MinistryDefinition {
  id: Ministry;
  displayName: string;
  shortName: string;
  powerRating: 25 | 50 | 75;
  policyFields: PolicyField[];
  description: string;
}

// ==========================================
// POLICY FIELD DEFINITION
// ==========================================

export interface PolicyFieldDefinition {
  id: PolicyField;
  displayName: string;
  cluster: PolicyCluster;
  description: string;
}

// ==========================================
// ELECTION DATA
// ==========================================

export interface ElectionResult {
  totalSeats: number;
  majorityThreshold: number;
  results: Record<string, {
    seats: number;
    percentage: number;
  }>;
}

export interface ElectionManifesto {
  partyId: Party;
  year: number;
  slogan: string;
  positions: Partial<Record<PolicyField, {
    summary: string;
  }>>;
}
