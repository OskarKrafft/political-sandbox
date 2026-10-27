import type { ScenarioDefinition } from '@/lib/game-engine/world/engine';
import { PLAYABLE_PARTIES, scenario2025 } from './scenario-2025';

/** Starting libraries by id, so that a saved world can be rebuilt from its start: 2025, once for every party a player can lead. */
export const SCENARIOS: Record<string, ScenarioDefinition> = Object.fromEntries(
  PLAYABLE_PARTIES.map(party => scenario2025(party)).map(scenario => [scenario.id, scenario]),
);
