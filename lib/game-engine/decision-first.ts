/**
 * The political decision that waits first (persona runs, December 2026: a
 * player who met a greyed button without a word on where to go tapped it
 * again and again). Every move a waiting decision blocks says which decision
 * and where it is, in one sentence.
 */

import type { GameState } from '../types/game-state';
import { dilemmaFor } from '../game-data/campaign-events';

/** The waiting decision's title, or null. */
export function waitingDecision(state: Pick<GameState, 'campaign' | 'world'>): string | null {
  const pending = state.campaign.pendingDilemma;
  if (!pending) return null;
  return dilemmaFor(pending, state.world)?.title ?? 'die politische Entscheidung dieses Monats';
}

/** "Erst entscheidest du: „…“ – die Karte steht oben im Monat." or null. */
export function decisionFirst(state: Pick<GameState, 'campaign' | 'world'>): string | null {
  const title = waitingDecision(state);
  return title ? `Erst entscheidest du: „${title}“ – die Karte steht oben im Monat.` : null;
}
