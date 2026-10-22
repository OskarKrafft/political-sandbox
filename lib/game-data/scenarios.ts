import type { ScenarioDefinition } from '@/lib/game-engine/world/engine';
import { SCENARIO_2025 } from './scenario-2025';

/** Starting libraries by id, so that a saved world can be rebuilt from its start. */
export const SCENARIOS: Record<string, ScenarioDefinition> = {
  [SCENARIO_2025.id]: SCENARIO_2025,
};
