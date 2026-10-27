/**
 * Forming a government: the negotiated agreement sets the starting moods, and
 * the world is calibrated to the resulting standing. Pure functions; the store
 * only dispatches them.
 */

import type { CabinetAssignment, CoalitionAgreement, CoalitionState, GameState } from '../types/game-state';
import { syncProjections } from './GameLoop';
import { settleAgreement } from './negotiation';
import type { Party } from '../types/enums';
import { openingWorld, startWorld } from './world/start';

/**
 * A negotiated agreement sets the moods the government starts with: the
 * engine recomputes them from the package, so the UI cannot pass its own.
 */
export function settleGovernment(state: GameState, coalition: CoalitionState, agreement: CoalitionAgreement): { state: GameState; coalition: CoalitionState; agreement: CoalitionAgreement } {
  const settled = settleAgreement(agreement, { wings: state.factionApproval });
  if (!settled.assessment) return { state, coalition, agreement: settled };
  return {
    state: { ...state, factionApproval: { ...state.factionApproval, ...settled.assessment.wingApproval }, memberApproval: settled.assessment.memberApproval },
    coalition: { ...coalition, stability: settled.stabilityAtSigning },
    agreement: settled,
  };
}

/** Builds the world for a government and copies its starting projections into the state. */
export function withWorld(state: GameState, coalition: CoalitionState, agreement: CoalitionAgreement | null, seed: number, team?: Record<string, string>): GameState {
  const withGovernment = { ...state, coalition, agreement };
  const synced = syncProjections({ ...withGovernment, world: startWorld(withGovernment, coalition, agreement, seed, team) });
  // The world normalises polls to 100 %; keep this month's snapshot consistent with it.
  return {
    ...synced,
    pollHistory: synced.pollHistory.map(snapshot => snapshot.round === synced.round.number ? { ...snapshot, results: { ...synced.polls } } : snapshot),
  };
}

/**
 * Settles the agreement, builds the world and seats the team: the ministers
 * of the cabinet plus the party's offices (parliamentary group, general
 * secretary). Offices left open get the best-fitting person (data model 2.10).
 */
export function formGovernment(state: GameState, coalition: CoalitionState, agreement: CoalitionAgreement, cabinet: CabinetAssignment[], seed: number, partyOffices: Record<string, string> = {}): GameState {
  const settled = settleGovernment(state, coalition, agreement);
  const team = { ...Object.fromEntries(cabinet.map(member => [`minister:${member.ministry}`, member.politicianId])), ...partyOffices };
  return { ...withWorld(settled.state, settled.coalition, settled.agreement, seed, team), cabinet };
}

/**
 * A game led by another party than the SPD (Level 5) begins on election day
 * with the world in place: the caretaker government in office, the formation
 * to play. The player's wings replace the SPD's in the game state's moods.
 */
export function openingState(state: GameState, party: Party, seed: number): GameState {
  const base: GameState = { ...state, gameStarted: true, party, factionApproval: {} };
  const synced = syncProjections({ ...base, world: openingWorld(base, seed) });
  return {
    ...synced,
    pollHistory: synced.pollHistory.map(snapshot => snapshot.round === synced.round.number ? { ...snapshot, results: { ...synced.polls } } : snapshot),
  };
}
