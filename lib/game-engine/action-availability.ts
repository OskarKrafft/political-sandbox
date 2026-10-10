import { ACTION_DECKS, type ActionDeckId } from '../game-data/action-cards';
import type { ActionCard, GameState } from '../types/game-state';
import { POLICY_CLUSTER_DISPLAY_NAMES } from '../types/enums';
import { CAMPAIGN_END_ROUND } from './Campaign';

export const HAND_LIMIT = 5;
export const CARD_COOLDOWN = 4;

export function getCardBlockReason(state: GameState, card: ActionCard): string | null {
  if (state.campaign.result || state.round.number >= CAMPAIGN_END_ROUND) return 'Die Kampagne ist beendet.';
  if (state.campaign.pendingDilemma) return 'Zuerst die politische Entscheidung treffen.';
  const played = state.discardedActionIds.includes(card.id);
  if (card.once && played) return 'Diese Reform ist bereits umgesetzt.';
  if (card.requirement) {
    const { ministry, policyCluster } = card.requirement;
    const priority = state.agreement?.policyPriorities[policyCluster];
    if (state.coalition?.ministryAllocation[ministry] !== 'SPD' && !(priority?.owningParty === 'SPD' && priority.level === 'high')) {
      return `Benötigt ${ministry} in SPD-Hand oder einen hohen SPD-Schwerpunkt im Vertrag: ${POLICY_CLUSTER_DISPLAY_NAMES[policyCluster]}.`;
    }
  }
  if (played && !card.once) {
    const lastRound = state.events.filter(event => event.sourceActionId === card.id).reduce((last, event) => Math.max(last, event.round), 1);
    if (state.round.number < lastRound + CARD_COOLDOWN) return `Ab Runde ${lastRound + CARD_COOLDOWN} wieder verfügbar.`;
  }
  return null;
}

export function getAvailableCards(state: GameState, deck: ActionDeckId): ActionCard[] {
  if (state.hand.length >= HAND_LIMIT) return [];
  return ACTION_DECKS[deck].filter(card => !state.hand.some(held => held.id === card.id) && !getCardBlockReason(state, card));
}
