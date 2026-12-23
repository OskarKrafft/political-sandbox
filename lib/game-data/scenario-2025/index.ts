import { EMISSIONS_2025 } from './emissions';
import { HOUSING_2025 } from './housing';
import type { ScenarioDefinition } from '@/lib/game-engine/world/engine';
import type { NegotiationScenario } from '@/lib/game-engine/negotiation/model';
import { scenarioAssumptions } from './assumptions';
import { scenarioInstitutions } from './institutions';
import { BASE_POLICY, INITIAL_PROBLEMS, ISSUES } from './issues';
import { NEGOTIATION_2025, OFFICES } from './negotiation';
import { COMPETENCE, partyActors } from './parties';
import { SHOCKS } from './shocks';
import { interestGroupActors, outletActors, PLAYABLE_PARTIES, SEGMENT_VOTES_2025, segmentActors, wingActors } from './society';
import { LAENDER_ELECTIONS_2025 } from './laender-elections';
import { BUNDESTAG_SEATS_2025, courtActors, electorateActor, landActors, PROCEDURES_2025 } from './parliament';
import { FISCAL_2025 } from './finances';
import { commissionActor, ecbActor, EU_PROCEDURES, europeanParliamentActors, memberStateActors } from './europe';
import { figuresFor, peopleFor, talentPoolFor } from './people';
import { foreignActors, GEO_2025 } from './world-affairs';
import type { Party } from '@/lib/types/enums';

export { PLAYABLE_PARTIES };

/** The scenario's id for a player's party ('germany-2025' for the SPD, as saved games know it). */
export function scenarioId2025(player: Party): string {
  return player === 'SPD' ? 'germany-2025' : `germany-2025-${player.toLowerCase()}`;
}

/**
 * Germany after the February 2025 Bundestag election, played as one of the
 * parties in the Bundestag (Level 5, owner, October 27). The world is the
 * same for every player; what differs is whose wings are actors, whose
 * people fill the player's offices and who appears as a figure.
 */
export function scenario2025(player: Party = 'SPD'): ScenarioDefinition {
  return {
    id: scenarioId2025(player),
    player,
    issues: ISSUES,
    basePolicy: BASE_POLICY,
    initialProblems: INITIAL_PROBLEMS,
    competence: COMPETENCE,
    actors: () => [...partyActors(), ...segmentActors(), ...wingActors(player), ...outletActors(), ...landActors(), ...courtActors(), electorateActor(), ...interestGroupActors(), ecbActor(), ...memberStateActors(), commissionActor(), ...europeanParliamentActors(), ...foreignActors()],
    institutions: scenarioInstitutions,
    assumptions: scenarioAssumptions,
    shocks: SHOCKS,
    procedures: [...PROCEDURES_2025, ...EU_PROCEDURES],
    seats: BUNDESTAG_SEATS_2025,
    fiscal: FISCAL_2025,
    emissions: EMISSIONS_2025,
    housing: HOUSING_2025,
    // The 2029 Bundestag election falls 46 to 48 months after the constituent session of 25 March 2025, between
    // 26 January and 25 March 2029 (Art. 39 Abs. 1 GG; Bundeswahlleiterin): March 2029, round 50. Until December 22,
    // 2026 the game held it in September (round 56), the old autumn rhythm the early election of 2025 ended.
    electionRound: 50,
    // Round 0 is January 2025.
    laender: LAENDER_ELECTIONS_2025.map(land => ({ land: land.land, shares: land.shares, nextRound: (land.next.year - 2025) * 12 + land.next.month - 1, termMonths: land.termMonths })),
    segmentVotes: SEGMENT_VOTES_2025,
    // The starting rules contain the amendment of the debt brake of March 2025, passed with the Union's votes against its
    // campaign: "Wir halten an der Schuldenbremse fest" (Wahlprogramm 2025). A historical fact that seeds the start (vision 11.2).
    brokenPromises: [{ party: 'CDU', label: 'Keine Steuererhöhungen, Schuldenbremse einhalten', source: 'Grundgesetzänderung vom 18./21. März 2025 (Art. 109, 115, 143h GG); Wahlprogramm von CDU und CSU 2025' }],
    people: peopleFor(player),
    figures: figuresFor(player),
    talentPool: talentPoolFor(player),
    geo: GEO_2025,
  };
}

/** Germany after the February 2025 Bundestag election, played as the SPD. */
export const SCENARIO_2025: ScenarioDefinition = scenario2025('SPD');

/** Coalition talks between the CDU/CSU and the SPD, on the same actors the world uses. */
export const NEGOTIATION_SCENARIO_2025: NegotiationScenario = {
  // A coalition package cannot move what is decided at EU level.
  issues: ISSUES.filter(issue => issue.level !== 'eu'),
  basePolicy: BASE_POLICY,
  offices: OFFICES,
  params: NEGOTIATION_2025,
  actors: [...partyActors(), ...wingActors()],
  player: 'SPD',
  partner: 'CDU',
};
