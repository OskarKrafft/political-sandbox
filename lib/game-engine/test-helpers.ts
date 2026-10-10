import type { CoalitionAgreement, CoalitionState, GameState } from '../types/game-state';
import { createInitialState } from './GameState';
import { roundDate } from './Campaign';
import { syncProjections } from './GameLoop';
import { startWorld } from './world/start';
import { formGovernment } from './government';
import { negotiationContext, runDelegation, toAgreement } from './negotiation';
import { DEFAULT_MANDATE } from '../game-data/scenario-2025/negotiation';
import type { NegotiationPrepData } from '../types/negotiation';

/** A CDU-led coalition with a typical SPD ministry share, as the quick negotiation produces it. */
export function testCoalition(stability = 70): { coalition: CoalitionState; agreement: CoalitionAgreement } {
  const ministryAllocation: CoalitionState['ministryAllocation'] = {
    Kanzleramt: 'CDU', Finanzen: 'SPD', 'Arbeit & Soziales': 'SPD', Verteidigung: 'SPD', Justiz: 'SPD', Umwelt: 'SPD',
    Bildung: 'SPD', Wohnen: 'SPD', Wirtschaft: 'CDU', Inneres: 'CDU', Gesundheit: 'CDU', Verkehr: 'CDU',
  };
  const coalition: CoalitionState = { isActive: true, partners: ['CDU', 'SPD'], leadingParty: 'CDU', playerRole: 'vice-chancellor', ministryAllocation, stability };
  const agreement: CoalitionAgreement = {
    id: 'test-agreement', parties: ['CDU', 'SPD'], signedAt: roundDate(1), negotiationRounds: 1, stabilityAtSigning: stability, ministryAllocation,
    policyPriorities: {
      wirtschaft_arbeit_finanzen: { level: 'high', owningParty: 'SPD' },
      klima_umwelt_infrastruktur: { level: 'medium', owningParty: 'SPD' },
      staat_gesellschaft_recht: { level: 'high', owningParty: 'CDU' },
      bildung_zukunft_innovation: { level: 'medium', owningParty: 'SPD' },
      aussen_europa_verteidigung: { level: 'high', owningParty: 'CDU' },
    },
  };
  return { coalition, agreement };
}

/** A governing game state at a given round with a calibrated world. */
export function governmentState(round = 2, seed = 7, stability = 70): GameState {
  const { coalition, agreement } = testCoalition(stability);
  const base: GameState = { ...createInitialState(), gameStarted: true, round: roundDate(round), coalition, agreement };
  return syncProjections({ ...base, world: startWorld(base, coalition, agreement, seed) });
}

/** A government formed through the quick negotiation (the delegation acting on a mandate). */
export function negotiatedState(seed = 7, mandate: NegotiationPrepData = DEFAULT_MANDATE): GameState {
  const ctx = negotiationContext(mandate);
  const initial: GameState = { ...createInitialState(), gameStarted: true };
  const agreement = toAgreement(ctx, runDelegation(ctx), { wings: initial.factionApproval }, roundDate(1));
  const coalition: CoalitionState = {
    isActive: true, partners: ['CDU', 'SPD'], leadingParty: 'CDU', playerRole: 'vice-chancellor',
    ministryAllocation: agreement.ministryAllocation, stability: agreement.stabilityAtSigning,
  };
  return formGovernment(initial, coalition, agreement, [], seed);
}
