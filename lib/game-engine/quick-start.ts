/**
 * A government in one step: the delegation negotiates on the default mandate,
 * the cabinet and party offices are filled with the best-fitting people, and
 * the world is calibrated (the same path as the quick negotiation in the game).
 * The idea mode starts here (vision Section 10: bring one idea, play it in the
 * full world); tests use it as the negotiated starting state.
 */

import type { CoalitionAgreement, CoalitionState, GameState } from '../types/game-state';
import type { NegotiationPrepData } from '../types/negotiation';
import { createInitialState } from './GameState';
import { roundDate } from './Campaign';
import { formGovernment } from './government';
import { negotiationContext, runDelegation, toAgreement } from './negotiation';
import { DEFAULT_MANDATE } from '../game-data/scenario-2025/negotiation';

/**
 * The default mandate's deal is the same in every world: no seed enters the
 * talks, and the starting moods are the scenario's. Working it out was most
 * of the build (December 23, 2026: 0.26 of 0.31 s in Node, about a second of
 * "Die Regierung wird gebildet" on a phone before every idea), so it is
 * worked out once per session, and every world gets its own copy.
 */
let defaultDeal: CoalitionAgreement | null = null;

function negotiate(mandate: NegotiationPrepData, initial: GameState): CoalitionAgreement {
  const work = () => {
    const ctx = negotiationContext(mandate);
    return toAgreement(ctx, runDelegation(ctx), { wings: initial.factionApproval }, roundDate(1));
  };
  if (mandate !== DEFAULT_MANDATE) return work();
  defaultDeal ??= work();
  return structuredClone(defaultDeal);
}

/**
 * Works the default deal out ahead, for a screen with time to spare (the
 * start page after its vote, the idea screen), so that the first idea starts
 * at once. A cache, not game state: the worlds are the same with or without it.
 */
export function prepareQuickGovernment(): void {
  if (!defaultDeal) quickGovernmentDeal();
}

/** The default mandate's deal (a copy), worked out once per session. */
export function quickGovernmentDeal(): CoalitionAgreement {
  return negotiate(DEFAULT_MANDATE, { ...createInitialState(), gameStarted: true });
}

/**
 * Takes the default deal as the engine worker worked it out (December 23,
 * 2026): the same code on the same inputs, so the screen's thread need not
 * spend a second of a phone's time on it while the visitor reads. Ignored
 * where this thread has worked it out already.
 */
export function adoptQuickGovernmentDeal(deal: CoalitionAgreement): void {
  defaultDeal ??= structuredClone(deal);
}

export function quickGovernment(seed: number, mandate: NegotiationPrepData = DEFAULT_MANDATE): GameState {
  const initial: GameState = { ...createInitialState(), gameStarted: true };
  const agreement = negotiate(mandate, initial);
  const coalition: CoalitionState = {
    isActive: true, partners: ['CDU', 'SPD'], leadingParty: 'CDU', playerRole: 'vice-chancellor',
    ministryAllocation: agreement.ministryAllocation, stability: agreement.stabilityAtSigning,
  };
  return formGovernment(initial, coalition, agreement, [], seed);
}
