import type { ScenarioDefinition } from '@/lib/game-engine/world/engine';
import type { NegotiationScenario } from '@/lib/game-engine/negotiation/model';
import { scenarioAssumptions } from './assumptions';
import { scenarioInstitutions } from './institutions';
import { BASE_POLICY, INITIAL_PROBLEMS, ISSUES } from './issues';
import { NEGOTIATION_2025, OFFICES } from './negotiation';
import { COMPETENCE, partyActors } from './parties';
import { SHOCKS } from './shocks';
import { interestGroupActors, outletActors, SEGMENT_VOTES_2025, segmentActors, wingActors } from './society';
import { LAENDER_ELECTIONS_2025 } from './laender-elections';
import { BUNDESTAG_SEATS_2025, courtActors, landActors, PROCEDURES_2025 } from './parliament';
import { FISCAL_2025 } from './finances';
import { commissionActor, ecbActor, EU_PROCEDURES, europeanParliamentActors, memberStateActors } from './europe';

/** Germany after the February 2025 Bundestag election, played as the SPD. */
import { FIGURES_2025, PEOPLE_2025, TALENT_NAMES_2025 } from './people';

export const SCENARIO_2025: ScenarioDefinition = {
  id: 'germany-2025',
  player: 'SPD',
  issues: ISSUES,
  basePolicy: BASE_POLICY,
  initialProblems: INITIAL_PROBLEMS,
  competence: COMPETENCE,
  actors: () => [...partyActors(), ...segmentActors(), ...wingActors(), ...outletActors(), ...landActors(), ...courtActors(), ...interestGroupActors(), ecbActor(), ...memberStateActors(), commissionActor(), ...europeanParliamentActors()],
  institutions: scenarioInstitutions,
  assumptions: scenarioAssumptions,
  shocks: SHOCKS,
  procedures: [...PROCEDURES_2025, ...EU_PROCEDURES],
  seats: BUNDESTAG_SEATS_2025,
  fiscal: FISCAL_2025,
  // The 2029 Bundestag election in September (round 56).
  electionRound: 56,
  // Round 0 is January 2025.
  laender: LAENDER_ELECTIONS_2025.map(land => ({ land: land.land, shares: land.shares, nextRound: (land.next.year - 2025) * 12 + land.next.month - 1, termMonths: land.termMonths })),
  segmentVotes: SEGMENT_VOTES_2025,
  // The starting rules contain the amendment of the debt brake of March 2025, passed with the Union's votes against its
  // campaign: "Wir halten an der Schuldenbremse fest" (Wahlprogramm 2025). A historical fact that seeds the start (vision 11.2).
  brokenPromises: [{ party: 'CDU', label: 'Keine Steuererhöhungen, Schuldenbremse einhalten', source: 'Grundgesetzänderung vom 18./21. März 2025 (Art. 109, 115, 143h GG); Wahlprogramm von CDU und CSU 2025' }],
  people: PEOPLE_2025,
  figures: FIGURES_2025,
  talentPool: TALENT_NAMES_2025,
};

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
