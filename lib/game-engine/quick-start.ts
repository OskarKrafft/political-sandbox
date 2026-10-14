/**
 * A government in one step: the delegation negotiates on the default mandate,
 * the cabinet and party offices are filled with the best-fitting people, and
 * the world is calibrated (the same path as the quick negotiation in the game).
 * The idea mode starts here (vision Section 10: bring one idea, play it in the
 * full world); tests use it as the negotiated starting state.
 */

import type { CoalitionState, GameState } from '../types/game-state';
import type { NegotiationPrepData } from '../types/negotiation';
import { createInitialState } from './GameState';
import { roundDate } from './Campaign';
import { formGovernment } from './government';
import { negotiationContext, runDelegation, toAgreement } from './negotiation';
import { DEFAULT_MANDATE } from '../game-data/scenario-2025/negotiation';

export function quickGovernment(seed: number, mandate: NegotiationPrepData = DEFAULT_MANDATE): GameState {
  const ctx = negotiationContext(mandate);
  const initial: GameState = { ...createInitialState(), gameStarted: true };
  const agreement = toAgreement(ctx, runDelegation(ctx), { wings: initial.factionApproval }, roundDate(1));
  const coalition: CoalitionState = {
    isActive: true, partners: ['CDU', 'SPD'], leadingParty: 'CDU', playerRole: 'vice-chancellor',
    ministryAllocation: agreement.ministryAllocation, stability: agreement.stabilityAtSigning,
  };
  return formGovernment(initial, coalition, agreement, [], seed);
}
