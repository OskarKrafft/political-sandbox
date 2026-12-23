import { ACTION_DECKS, type ActionDeckId } from '../game-data/action-cards';
import type { ActionCard, GameState } from '../types/game-state';
import { POLICY_CLUSTER_DISPLAY_NAMES } from '../types/enums';
import type { Proposal, World } from '../types/world';
import { oppositionCards } from '../game-data/opposition-cards';
import { forming } from './Campaign';
import { decidedRound, governmentOnlyReason, procedureFor, proposalsFromSource, stageLabel, stagePhrase, stageVoteRound } from './world/legislation';
import { decisionFirst } from './decision-first';
import { monthLabel } from './world/fiscal';

export const HAND_LIMIT = 5;
export const CARD_COOLDOWN = 4;

export function getCardBlockReason(state: GameState, card: ActionCard): string | null {
  if (state.campaign.result) return 'Die Kampagne ist beendet.';
  if (forming(state)) return 'Erst wird eine Regierung gebildet.';
  if (state.campaign.pendingDilemma) return decisionFirst(state);
  // Saves from before a rule existed cannot propose changes to it.
  const proposed = card.execution.kind === 'immediate' ? card.execution.outcome.acts.flatMap(act => act.kind === 'propose' ? act.changes : []) : [];
  if (state.world && proposed.some(change => !state.world!.institutions[change.institution])) return 'In diesem älteren Spielstand nicht verfügbar.';
  // In opposition a card's bill is a motion; what only a government can start is closed (and with it what needs a ministry).
  if (state.world && !state.world.meta.governingParties.includes(state.world.meta.player)) {
    if (card.requirement) return `Nur in der Regierung: braucht das Ministerium ${card.requirement.ministry}.`;
    for (const act of card.execution.kind === 'immediate' ? card.execution.outcome.acts : []) {
      const reason = act.kind === 'propose' ? governmentOnlyReason(state.world, state.world.meta.player, procedureFor(state.world, act.changes)?.id) : null;
      if (reason) return reason;
    }
  }
  const played = state.discardedActionIds.includes(card.id);
  const bill = cardBill(state, card);
  // The bill by name: the card may show another motion by now (persona run, December 22: a wedge card on education read
  // „Liegt im Gesetzgebungsverfahren“ while the player's earlier wedge motion on the minimum wage was the one in the Bundestag);
  // and when its stage votes, the one thing that opens the card again (quick check, December 23).
  if (bill?.status === 'pending') {
    const world = state.world!;
    const where = stagePhrase(world, bill);
    if (!where) return `„${bill.title}“ liegt noch im Gesetzgebungsverfahren: ${stageLabel(world, bill)}.`;
    const vote = stageVoteRound(world, bill);
    return `„${bill.title}“ liegt noch ${where}; abgestimmt wird ${vote <= world.meta.round ? 'zum Monatsende' : `Ende ${monthLabel(world, vote)}`}.`;
  }
  if (card.once && played) {
    if (!bill) return 'Diese Reform ist bereits umgesetzt.';
    if (bill.status === 'enacted') return 'Bereits beschlossen.';
    // A failed bill can be introduced again once the coalition has had time to move.
    const again = decidedRound(bill) + CARD_COOLDOWN;
    if (state.round.number < again) return `Gescheitert ${stagePhrase(state.world!, bill)}; ${whenAgain(state, again)} erneut einbringbar.`;
  }
  if (card.requirement) {
    const { ministry, policyCluster } = card.requirement;
    const priority = state.agreement?.policyPriorities[policyCluster];
    const player = state.world?.meta.player ?? state.party ?? 'SPD';
    if (state.coalition?.ministryAllocation[ministry] !== player && !(priority?.owningParty === player && priority.level === 'high')) {
      return `Benötigt das Ministerium ${ministry} in deiner Hand oder einen hohen eigenen Schwerpunkt im Vertrag: ${POLICY_CLUSTER_DISPLAY_NAMES[policyCluster]}.`;
    }
  }
  if (played && !card.once) {
    const lastRound = state.events.filter(event => event.sourceActionId === card.id).reduce((last, event) => Math.max(last, event.round), 1);
    if (state.round.number < lastRound + CARD_COOLDOWN) { const when = whenAgain(state, lastRound + CARD_COOLDOWN); return `${when[0].toUpperCase()}${when.slice(1)} wieder verfügbar.`; }
  }
  return null;
}

/** The month a card opens again, as the calendar names it („Mai 2025“; persona quick check, December 23, 2026: „ab Runde 9“
 *  named a count the game shows nowhere); a game without a world counts the months. */
function whenAgain(state: GameState, round: number): string {
  if (state.world) return `ab ${monthLabel(state.world, round)}`;
  const months = round - state.round.number;
  return months === 1 ? 'nächsten Monat' : `in ${months} Monaten`;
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

export interface MenuEntry {
  card: ActionCard;
  deck: ActionDeckId;
  /** Why it cannot be played now, or null. */
  blocked: string | null;
  /** Blocked only because this month's card is already played (the menu says so once, not on every card). */
  waiting: boolean;
  /** For one-off reforms: where they stand. */
  reform?: ReformStatus;
  /** In opposition: closed because only a government can do it (the menu folds these away). */
  governmentOnly?: boolean;
}

/**
 * Every action the player has, by theme, with the reason it cannot be played
 * now (owner, October 2026: an action menu instead of drawing cards). One card
 * still uses the month; bills from the workshop do not.
 */
export function actionMenu(state: GameState): Record<ActionDeckId, MenuEntry[]> {
  const menu = {} as Record<ActionDeckId, MenuEntry[]>;
  for (const [deck, cards] of Object.entries(menuDecks(state.world)) as [ActionDeckId, ActionCard[]][]) {
    const opposition = !!state.world && !state.world.meta.governingParties.includes(state.world.meta.player);
    menu[deck] = cards.map(card => {
      const reason = getCardBlockReason(state, card);
      const waiting = !reason && state.actionPlayed;
      const blocked = reason ?? (waiting ? 'Diesen Monat hast du schon eine Karte gespielt.' : null);
      const governmentOnly = opposition && !!reason && governmentOnlyCard(state, card);
      return { card, deck, blocked, waiting, ...(card.once ? { reform: reformStatus(state, card) } : {}), ...(governmentOnly ? { governmentOnly } : {}) };
    });
  }
  return menu;
}

/** Whether only a government can play the card: it needs a ministry, or its bill takes a procedure the opposition cannot start. */
function governmentOnlyCard(state: GameState, card: ActionCard): boolean {
  const world = state.world;
  if (!world) return false;
  if (card.requirement) return true;
  return (card.execution.kind === 'immediate' ? card.execution.outcome.acts : [])
    .some(act => act.kind === 'propose' && !!governmentOnlyReason(world, world.meta.player, procedureFor(world, act.changes)?.id));
}

/**
 * The decks as the player sees them in this world: in opposition the
 * parliament's deck opens with the opposition's own moves, computed from the
 * world (persona run 10: tools from the first month).
 */
export function menuDecks(world: World | null | undefined): Record<ActionDeckId, ActionCard[]> {
  const opposition = oppositionCards(world);
  return opposition.length ? { ...ACTION_DECKS, government: [...opposition, ...ACTION_DECKS.government] } : ACTION_DECKS;
}

/** A card of the decks by id (the menu plays cards without drawing them first); the opposition's cards need the world they are computed from. */
export function findCard(id: string, world?: World | null): ActionCard | null {
  for (const cards of Object.values(menuDecks(world))) {
    const card = cards.find(entry => entry.id === id);
    if (card) return card;
  }
  return null;
}

