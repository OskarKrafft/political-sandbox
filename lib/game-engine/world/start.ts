import type { CoalitionAgreement, CoalitionState, GameState } from '@/lib/types/game-state';
import type { World } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { createWorld } from './engine';

/**
 * Builds the world when a government is formed. The calibration reproduces
 * the game's current standing (polls, approval, members, wings, stability)
 * exactly, so the switch from coalition talks to governing is seamless. A
 * negotiated agreement also sets the partner's starting satisfaction.
 */
export function startWorld(
  state: GameState,
  coalition: CoalitionState,
  agreement: CoalitionAgreement | null,
  seed: number,
  team?: Record<string, string>,
): World {
  return createWorld(SCENARIO_2025, {
    seed,
    round: state.round.number,
    coalition: { partners: coalition.partners, leadingParty: coalition.leadingParty, ministryAllocation: coalition.ministryAllocation },
    agreement: agreement ? { policyPriorities: agreement.policyPriorities } : null,
    targets: {
      polls: state.polls,
      approval: state.publicApproval,
      members: state.memberApproval,
      wings: state.factionApproval,
      stability: coalition.stability,
      partnerSatisfaction: agreement?.assessment?.partnerSatisfaction,
    },
    ...(team && Object.keys(team).length ? { team } : {}),
  });
}
