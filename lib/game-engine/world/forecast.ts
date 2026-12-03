/**
 * Adviser forecasts: what-if runs of the world with and without a set of
 * acts. Both branches share the same random draws, so the difference shows
 * the acts' consequences under the model and the current assumptions.
 */

import type { Party } from '@/lib/types/enums';
import type { ActorAct, LogEntry, World } from '@/lib/types/world';
import { applyActs, forkForForecast, stepWorld } from './engine';
import { ruleChoices } from './persons';
import { rulePartyChoices } from './parties';

/** Long enough for a federal law to pass its procedure (about five months) and start to work. */
export const FORECAST_ROUNDS = 6;

export interface ForecastItem {
  metric: string;
  label: string;
  delta: number;
  /** Shown after the number (e.g. "Mrd. €"); such items are facts about the budget, not a verdict. */
  unit?: string;
  /** Smallest change worth showing. */
  threshold?: number;
}

function metrics(world: World): { id: string; label: string; unit?: string; threshold?: number }[] {
  const player = world.meta.player;
  const partner = world.meta.partner;
  return [
    { id: 'gov.approval', label: 'Zustimmung' },
    { id: `poll.${player}`, label: `${player}-Umfrage` },
    { id: `members.${player}`, label: 'Parteibasis' },
    ...(partner ? [{ id: 'coalition.stability', label: 'Stabilität' }] : []),
    { id: 'budget.borrowing', label: 'Neuverschuldung', unit: 'Mrd. €', threshold: 0.5 },
  ].filter(metric => world.variables[metric.id] !== undefined);
}

type PersonsEntry = Extract<LogEntry, { kind: 'persons' }>;

/**
 * What persons and parties do of their own accord in the coming month, as
 * the rules would choose it — unless a choice is already logged for it (the
 * Game Master's, which both branches share anyway).
 */
function initiatives(world: World): PersonsEntry | null {
  if (world.log.some(entry => entry.kind === 'persons' && entry.round === world.meta.round)) return null;
  const round = world.meta.round + 1;
  return {
    id: `forecast:persons:${world.meta.round}`, round: world.meta.round, kind: 'persons',
    choices: world.people ? ruleChoices(world, round) : [], parties: world.procedures ? rulePartyChoices(world, round) : [], model: 'forecast', hash: '',
  };
}

/**
 * Steps a branch month by month. Other actors' own initiatives are pinned:
 * the baseline's choices (persons speaking out, parties tabling motions) are
 * given to every branch, which keeps those still possible there — so the
 * difference shows what the acts do, all else equal, and not the noise of
 * different spontaneous acts set off by a small difference.
 */
function run(world: World, rounds: number, pins?: (PersonsEntry | null)[]): { world: World; pins: (PersonsEntry | null)[] } {
  let current = world;
  const used: (PersonsEntry | null)[] = [];
  for (let index = 0; index < rounds; index++) {
    const entry = pins ? pins[index] ?? null : initiatives(current);
    used.push(entry);
    if (entry) current = { ...current, log: [...current.log, { ...entry, round: current.meta.round }] };
    current = stepWorld(current, { recordHistory: false });
  }
  return { world: current, pins: used };
}

/** The branch without acts that alternatives are measured against, with the other actors' initiatives it pinned. */
export interface ForecastBaseline { world: World; pins: (PersonsEntry | null)[]; rounds: number }

/*
 * Worlds are immutable values, so a forecast of the same world is the same
 * forecast: kept per world object (the advisers, the assessment and the
 * advisers' panel ask again and again for the month the player is in).
 */
const baselines = new WeakMap<World, Map<number, ForecastBaseline>>();
const alternatives = new WeakMap<ForecastBaseline, Map<string, ForecastItem[]>>();

export function forecastBaseline(world: World, rounds = FORECAST_ROUNDS): ForecastBaseline {
  let byRounds = baselines.get(world);
  if (!byRounds) { byRounds = new Map(); baselines.set(world, byRounds); }
  let baseline = byRounds.get(rounds);
  if (!baseline) { baseline = { ...run(forkForForecast(world), rounds), rounds }; byRounds.set(rounds, baseline); }
  return baseline;
}

/** One alternative against a baseline of the same world. */
export function forecastAgainst(world: World, actor: Party, acts: ActorAct[], baseline: ForecastBaseline): ForecastItem[] {
  let cache = alternatives.get(baseline);
  if (!cache) { cache = new Map(); alternatives.set(baseline, cache); }
  const key = `${actor}|${JSON.stringify(acts)}`;
  const known = cache.get(key);
  if (known) return known.map(item => ({ ...item }));
  const items = forecastFresh(world, actor, acts, baseline);
  cache.set(key, items);
  return items.map(item => ({ ...item }));
}

function forecastFresh(world: World, actor: Party, acts: ActorAct[], baseline: ForecastBaseline): ForecastItem[] {
  const { world: outcome } = run(applyActs(forkForForecast(world), actor, acts, { id: 'forecast', title: 'Prognose' }).world, baseline.rounds, baseline.pins);
  return metrics(world).map(metric => ({ metric: metric.id, label: metric.label, unit: metric.unit, threshold: metric.threshold, delta: outcome.variables[metric.id] - baseline.world.variables[metric.id] }));
}

/** Forecasts several alternatives against one shared baseline (doing nothing). */
export function forecastAlternatives(world: World, actor: Party, alternatives: ActorAct[][], rounds = FORECAST_ROUNDS): ForecastItem[][] {
  const baseline = forecastBaseline(world, rounds);
  return alternatives.map(acts => forecastAgainst(world, actor, acts, baseline));
}

/** Player-facing chips, e.g. "Zustimmung +0,8". Tiny changes are left out. */
export function formatForecast(items: ForecastItem[], threshold = 0.1): string[] {
  return items
    .filter(item => Math.abs(item.delta) >= (item.threshold ?? threshold))
    .map(item => `${item.label} ${item.delta > 0 ? '+' : '−'}${Math.abs(item.delta).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}${item.unit ? ` ${item.unit}` : ''}`);
}

/** What the acts would do, as facts (no consequences), without changing the world. */
export function describeActs(world: World, actor: Party, acts: ActorAct[]): string[] {
  return applyActs(forkForForecast(world), actor, acts, { id: 'preview', title: 'Vorschau' }).facts;
}
