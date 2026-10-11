import { ACTION_DECKS, type ActionDeckId } from '../game-data/action-cards';
import type { ActionCard, GameState } from '../types/game-state';
import { POLICY_CLUSTER_DISPLAY_NAMES } from '../types/enums';
import type { Proposal } from '../types/world';
import { CAMPAIGN_END_ROUND } from './Campaign';
import { decidedRound, proposalsFromSource, stageLabel, stagePhrase } from './world/legislation';

export const HAND_LIMIT = 5;
export const CARD_COOLDOWN = 4;

export function getCardBlockReason(state: GameState, card: ActionCard): string | null {
  if (state.campaign.result || state.round.number >= CAMPAIGN_END_ROUND) return 'Die Kampagne ist beendet.';
  if (state.campaign.pendingDilemma) return 'Zuerst die politische Entscheidung treffen.';
  // Saves from before a rule existed cannot propose changes to it.
  const proposed = card.execution.kind === 'immediate' ? card.execution.outcome.acts.flatMap(act => act.kind === 'propose' ? act.changes : []) : [];
  if (state.world && proposed.some(change => !state.world!.institutions[change.institution])) return 'In diesem älteren Spielstand nicht verfügbar.';
  const played = state.discardedActionIds.includes(card.id);
  const bill = cardBill(state, card);
  if (bill?.status === 'pending') return `Liegt im Gesetzgebungsverfahren: ${stageLabel(state.world!, bill)}.`;
  if (card.once && played) {
    if (!bill) return 'Diese Reform ist bereits umgesetzt.';
    if (bill.status === 'enacted') return 'Bereits beschlossen.';
    // A failed bill can be introduced again once the coalition has had time to move.
    const again = decidedRound(bill) + CARD_COOLDOWN;
    if (state.round.number < again) return `Gescheitert ${stagePhrase(state.world!, bill)}; ab Runde ${again} erneut einbringbar.`;
  }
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

/** The latest bill a card introduced, if the world has a legislative process. */
export function cardBill(state: GameState, card: ActionCard): Proposal | null {
  return state.world ? proposalsFromSource(state.world, card.id).at(-1) ?? null : null;
}

export type ReformStatus = 'open' | 'pending' | 'enacted' | 'failed';

/** Where a reform stands: never introduced, in the procedure, enacted or failed. */
export function reformStatus(state: GameState, card: ActionCard): ReformStatus {
  const bill = cardBill(state, card);
  if (bill) return bill.status;
  // Saves from before the legislative process enacted reforms when played.
  return state.discardedActionIds.includes(card.id) ? 'enacted' : 'open';
}
