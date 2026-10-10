import type { ScenarioDefinition } from '@/lib/game-engine/world/engine';
import { scenarioAssumptions } from './assumptions';
import { scenarioInstitutions } from './institutions';
import { BASE_POLICY, INITIAL_PROBLEMS, ISSUES } from './issues';
import { COMPETENCE, partyActors } from './parties';
import { SHOCKS } from './shocks';
import { outletActors, segmentActors, wingActors } from './society';

/** Germany after the February 2025 Bundestag election, played as the SPD. */
export const SCENARIO_2025: ScenarioDefinition = {
  id: 'germany-2025',
  player: 'SPD',
  issues: ISSUES,
  basePolicy: BASE_POLICY,
  initialProblems: INITIAL_PROBLEMS,
  competence: COMPETENCE,
  actors: () => [...partyActors(), ...segmentActors(), ...wingActors(), ...outletActors()],
  institutions: scenarioInstitutions,
  assumptions: scenarioAssumptions,
  shocks: SHOCKS,
};
