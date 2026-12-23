/**
 * Rebuilding a world from its start and its log, and replaying it under a
 * different assumption (vision L8 and L9).
 *
 * The log records every input to the world: acts (cards, situation choices,
 * press releases), assumption changes, model values, the player's actions on
 * their people (assignments, appointments, amendments, backing in a contest), the Game Master's
 * readings and judgements, the persons' own choices and the rules the world
 * grew (the rule smith's drafts), each with its round.
 * Shocks and actor decisions are outputs; a replay regenerates them from the
 * seed. Rebuilding therefore needs the start (`meta.start`), the scenario and
 * the inputs, and nothing else — no model is asked again.
 */

import type { Party } from '@/lib/types/enums';
import type { LogEntry, World } from '@/lib/types/world';
import { applyActs, createWorld, setAssumption, stepWorld, type ScenarioDefinition } from './engine';
import { setModelValue } from './settings';
import { amend, appoint, assign, backContest } from './people';
import { applyIntentEntry, applyJudgementEntry, applyPersonsEntry } from './gm-records';
import { applyExtensionEntry } from './extensions';
import { applyFormation } from './formation';

type InputEntry = Extract<LogEntry, { kind: 'action' | 'assumption' | 'setting' | 'assignment' | 'appointment' | 'amendment' | 'intent' | 'judgement' | 'persons' | 'backing' | 'extension' | 'formation' }>;
const INPUTS = new Set(['action', 'assumption', 'setting', 'assignment', 'appointment', 'amendment', 'intent', 'judgement', 'persons', 'backing', 'extension', 'formation']);

function inputsByRound(world: World): Map<number, InputEntry[]> {
  const byRound = new Map<number, InputEntry[]>();
  for (const entry of world.log) {
    if (!INPUTS.has(entry.kind)) continue;
    // The acts an assignment set off are its outputs: replaying the assignment repeats them.
    if (entry.kind === 'action' && entry.sourceId.startsWith('assignment:')) continue;
    byRound.set(entry.round, [...(byRound.get(entry.round) ?? []), entry as InputEntry]);
  }
  return byRound;
}

export interface RebuildOptions {
  /** Hold one assumption at an option for the whole game, ignoring the player's changes to it. */
  fixAssumption?: { id: string; option: string };
  /** A bill (by id) that falls the moment it is brought in: everything it set in motion as a law never happens (L10, T4). */
  withoutBill?: string;
}

/**
 * Rebuilds the world from its start by replaying the logged inputs month by
 * month. Returns null for worlds that do not know their start (old saves).
 */
/**
 * Whether a world can be replayed under the scenario's current rules: it needs
 * its starting conditions, and a save from before the legislative process
 * (changes enacted at once) or the fiscal core would not replay faithfully.
 */
export function canReplay(world: World, scenario: ScenarioDefinition | undefined): scenario is ScenarioDefinition {
  return !!scenario && !!world.meta.start && scenario.id === world.meta.scenarioId && !!world.procedures === !!scenario.procedures?.length
    && !!world.fiscal === !!scenario.fiscal;
}

export function rebuildWorld(world: World, scenario: ScenarioDefinition, options: RebuildOptions = {}): World | null {
  const start = world.meta.start;
  if (!start || !canReplay(world, scenario)) return null;
  const fixed = options.fixAssumption;
  let current = createWorld(scenario, start);
  if (fixed) {
    // An assumption a grown rule brought enters with its extension and is held from then on.
    const grown = world.log.some(entry => entry.kind === 'extension' && entry.draft.assumption?.id === fixed.id && entry.draft.assumption.options.some(option => option.id === fixed.option));
    if (!current.assumptions[fixed.id]?.options.some(option => option.id === fixed.option) && !grown) return null;
    if (current.assumptions[fixed.id]) current = holdAssumption(current, fixed);
  }
  const drop = (state: World): World => dropBill(state, options.withoutBill);
  const inputs = inputsByRound(world);
  for (let round = start.round; round < world.meta.round; round++) {
    for (const entry of inputs.get(round) ?? []) {
      current = drop(applyInput(current, entry, fixed));
    }
    current = drop(stepWorld(current, { recordHistory: false }));
  }
  // Inputs of the current month that have not yet been followed by a step.
  for (const entry of inputs.get(world.meta.round) ?? []) current = drop(applyInput(current, entry, fixed));
  return current;
}

/** Lets a pending bill fall. It keeps its place in the list, so that every later bill keeps its id and the inputs that name one still find it. */
function dropBill(world: World, id: string | undefined): World {
  if (!id || !world.proposals?.some(proposal => proposal.id === id && proposal.status === 'pending')) return world;
  return { ...world, proposals: world.proposals.map(proposal => (proposal.id === id ? { ...proposal, status: 'failed' as const } : proposal)) };
}

const holdAssumption = (world: World, fixed: { id: string; option: string }): World =>
  ({ ...world, assumptions: { ...world.assumptions, [fixed.id]: { ...world.assumptions[fixed.id], current: fixed.option } } });

/** One logged input: an act, an assumption change (unless the replay holds that assumption fixed) or a model value. */
function applyInput(world: World, entry: InputEntry, fixed?: { id: string; option: string }): World {
  if (entry.kind === 'action') return applyActs(world, entry.actor as Party, entry.acts, { id: entry.sourceId, title: entry.title }).world;
  if (entry.kind === 'setting') return setModelValue(world, entry.setting, entry.value);
  if (entry.kind === 'assignment') return assign(world, entry.person, entry.task);
  if (entry.kind === 'appointment') return appoint(world, entry.office, entry.person);
  if (entry.kind === 'amendment') return amend(world, entry.proposal, entry.actor, entry.person, entry.scale);
  if (entry.kind === 'backing') return backContest(world, entry.person);
  // The Game Master's answers come from the log: no model is asked again (pillar 9).
  if (entry.kind === 'intent') return applyIntentEntry(world, entry);
  if (entry.kind === 'judgement') return applyJudgementEntry(world, entry);
  if (entry.kind === 'persons') return applyPersonsEntry(world, entry);
  // A rule the world grew comes back from the logged draft (M4, first slice), with its assumption held if the replay holds it.
  if (entry.kind === 'extension') {
    const grown = applyExtensionEntry(world, entry);
    return fixed && entry.draft.assumption?.id === fixed.id && grown.assumptions[fixed.id] ? holdAssumption(grown, fixed) : grown;
  }
  // A government formed after an election (several legislative terms).
  if (entry.kind === 'formation') return applyFormation(world, entry);
  return entry.assumption !== fixed?.id ? setAssumption(world, entry.assumption, entry.option) : world;
}

export interface AssumptionImpact {
  assumption: string;
  question: string;
  option: string;
  optionLabel: string;
  /** Metric values today if the assumption had held this option all along. */
  values: Record<string, number>;
  /** Difference to the actual values. */
  deltas: Record<string, number>;
}

/** The alternatives worth replaying: every option the assumption did not have throughout the game. */
export function assumptionAlternatives(world: World): { id: string; option: string }[] {
  const alternatives: { id: string; option: string }[] = [];
  for (const assumption of Object.values(world.assumptions)) {
    const changed = world.log.some(entry => entry.kind === 'assumption' && entry.assumption === assumption.id);
    for (const option of assumption.options) {
      if (option.id !== assumption.current || changed) alternatives.push({ id: assumption.id, option: option.id });
    }
  }
  return alternatives;
}

/** Replays the game with one assumption held at one option and compares the metrics with today's world. */
export function assumptionImpact(world: World, scenario: ScenarioDefinition, alternative: { id: string; option: string }, metrics: string[]): AssumptionImpact | null {
  const rebuilt = rebuildWorld(world, scenario, { fixAssumption: alternative });
  if (!rebuilt) return null;
  const assumption = world.assumptions[alternative.id];
  const values = Object.fromEntries(metrics.map(metric => [metric, rebuilt.variables[metric]]));
  return {
    assumption: assumption.id, question: assumption.question, option: alternative.option,
    optionLabel: assumption.options.find(option => option.id === alternative.option)?.label ?? alternative.option,
    values, deltas: Object.fromEntries(metrics.map(metric => [metric, values[metric] - world.variables[metric]])),
  };
}
