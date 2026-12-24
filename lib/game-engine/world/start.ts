import type { CoalitionAgreement, CoalitionState, GameState } from '@/lib/types/game-state';
import type { Party } from '@/lib/types/enums';
import type { World, WorldStart } from '@/lib/types/world';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import { createWorld } from './engine';

/** The party the player leads in a game state (the SPD in saves from before the choice). */
export const playerParty = (state: Pick<GameState, 'party'>): Party => state.party ?? 'SPD';

/** The version of the model new games begin under (`WorldStart.model`); raise it when a rebuild of an earlier game would need its old rules. */
const CURRENT_MODEL = 12;

/** The calibration targets of a game state: its polls, approval, members, wings and stability. */
function targetsOf(state: GameState, stability: number, partnerSatisfaction?: number): WorldStart['targets'] {
  return {
    polls: state.polls,
    approval: state.publicApproval,
    members: state.memberApproval,
    wings: state.factionApproval,
    stability,
    partnerSatisfaction,
  };
}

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
  return createWorld(scenario2025(playerParty(state)), {
    seed, model: CURRENT_MODEL,
    round: state.round.number,
    coalition: { partners: coalition.partners, leadingParty: coalition.leadingParty, ministryAllocation: coalition.ministryAllocation },
    agreement: agreement ? { policyPriorities: agreement.policyPriorities } : null,
    targets: targetsOf(state, coalition.stability, agreement?.assessment?.partnerSatisfaction),
    ...(team && Object.keys(team).length ? { team } : {}),
  });
}

/**
 * The caretaker government on election day 2025: Walter Hartmann's SPD and the
 * Greens after the FDP left the coalition in November 2024. Justice and
 * transport were run by Volker Wissing, who had left the FDP; they belong to
 * no party here.
 */
export const CARETAKER_2025: WorldStart['coalition'] = {
  partners: ['SPD', 'GRUNE'],
  leadingParty: 'SPD',
  ministryAllocation: {
    Kanzleramt: 'SPD', Finanzen: 'SPD', Inneres: 'SPD', 'Arbeit & Soziales': 'SPD', Verteidigung: 'SPD', Gesundheit: 'SPD', Entwicklung: 'SPD', Wohnen: 'SPD',
    Wirtschaft: 'GRUNE', Auswärtiges: 'GRUNE', Umwelt: 'GRUNE', Landwirtschaft: 'GRUNE', Bildung: 'GRUNE',
  },
};

/**
 * The world on election day for a player who leads a party other than the
 * SPD (Level 5): the caretaker government in office, the new Bundestag
 * seated, the formation still to come (the same formation that follows every
 * later election: the strongest party that can lead a majority explores, the
 * player negotiates if invited or leading, or goes into opposition).
 */
export function openingWorld(state: GameState, seed: number): World {
  return createWorld(scenario2025(playerParty(state)), {
    seed, model: CURRENT_MODEL,
    round: state.round.number,
    coalition: structuredClone(CARETAKER_2025),
    agreement: null,
    targets: targetsOf(state, 50),
    pendingFormation: true,
  });
}
