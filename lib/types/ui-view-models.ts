/**
 * UI View Models — Derived from engine state, never stored.
 * See docs/ai_context/data_model.md Section 6.
 */

import type { Party, SPDFaction } from './enums';
import type { ActionCard, GameEvent } from './game-state';

export interface DashboardViewModel {
  currentRound: number;
  maxRounds: number;
  formattedDate: string;
  phase: 'coalition' | 'governance' | 'campaign' | 'election';

  // Public Standing
  publicApproval: number;
  latestPolls: { party: Party; percentage: number; change: number }[];

  // Internal Standing
  factionApproval: Record<SPDFaction, number>;
  memberApproval: number;

  // Coalition
  coalitionStability: number | null;
  partnerTrust: number | null;

  // Hand
  hand: ActionCard[];

  // Events
  recentEvents: GameEvent[];
}
