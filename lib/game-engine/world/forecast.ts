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
import { withArticle } from './party-names';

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

interface ForecastMetric {
  id: string;
  label: string;
  unit?: string;
  threshold?: number;
  /** The world variable it reads (default: the id). */
  variable?: string;
  /** −1: shown inverted, so that "+" reads as a gain for the player (an opposition presses the government). */
  sign?: 1 | -1;
}

/**
 * In opposition, what a move does to the government (persona run 9: "wer wird
 * nervös, was kippt in der Koalition"): the coalition's cohesion and the
 * junior partner's satisfaction, inverted as pressure and unrest. The
 * advisers weigh these ids in opposition (`adviserWeights` in briefing.ts).
 */
function oppositionMetrics(world: World): ForecastMetric[] {
  const player = world.meta.player;
  const governing = world.meta.governingParties as string[];
  if (governing.includes(player) || world.variables['coalition.stability'] === undefined) return [];
  const chancellor = world.meta.chancellorParty ?? governing[0];
  const juniors = governing.filter(party => party !== chancellor && world.variables[`satisfaction.${party}`] !== undefined);
  return [
    { id: 'opposition.disapproval', variable: 'gov.approval', label: 'Ablehnung der Regierung', sign: -1 },
    { id: 'opposition.pressure', variable: 'coalition.stability', label: 'Druck auf die Koalition', sign: -1 },
    ...(juniors.length === 1 ? [{ id: `opposition.unrest.${juniors[0]}`, variable: `satisfaction.${juniors[0]}`, label: `Unmut ${withArticle(world.actors[juniors[0]]?.displayName ?? juniors[0], 'genitive')}`, sign: -1 as const }] : []),
  ];
}

/** Each forecast item's source variable and sign, by item id: `delta = sign × Δvariable`. */
export function forecastSources(world: World): Record<string, { variable: string; sign: 1 | -1 }> {
  return Object.fromEntries(metrics(world).map(metric => [metric.id, { variable: metric.variable ?? metric.id, sign: metric.sign ?? 1 }]));
}

function metrics(world: World): ForecastMetric[] {
  const player = world.meta.player;
  const partner = world.meta.partner;
  const opposition = oppositionMetrics(world);
  const list: ForecastMetric[] = [
    // In opposition the government's approval is shown and weighed inverted (below); the raw item stays hidden.
    { id: 'gov.approval', label: 'Zustimmung', ...(opposition.length ? { threshold: Number.POSITIVE_INFINITY } : {}) },
    { id: `poll.${player}`, label: `${world.actors[player]?.displayName ?? player}-Umfrage` },
    { id: `members.${player}`, label: 'Parteibasis' },
    ...(partner ? [{ id: 'coalition.stability', label: 'Stabilität' }] : []),
    ...opposition,
    { id: 'budget.borrowing', label: 'Neuverschuldung', unit: 'Mrd. €', threshold: 0.5 },
  ];
  return list.filter(metric => world.variables[metric.variable ?? metric.id] !== undefined);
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
  return metrics(world).map(metric => {
    const variable = metric.variable ?? metric.id;
    return { metric: metric.id, label: metric.label, unit: metric.unit, threshold: metric.threshold, delta: (metric.sign ?? 1) * (outcome.variables[variable] - baseline.world.variables[variable]) };
  });
}

/** Forecasts several alternatives against one shared baseline (doing nothing). */
export function forecastAlternatives(world: World, actor: Party, alternatives: ActorAct[][], rounds = FORECAST_ROUNDS): ForecastItem[][] {
  const baseline = forecastBaseline(world, rounds);
  return alternatives.map(acts => forecastAgainst(world, actor, acts, baseline));
}

/** Player-facing chips, e.g. "Zustimmung +0,8". Tiny changes are left out. */
/**
 * In opposition, which of several alternatives presses the coalition most,
 * compared with each other (quick check 15: single votes forecast „Kaum
 * messbare Wirkung“, which is honest but leaves the choice blind). The index
 * of the alternative whose pressure clearly leads (by at least `margin`, and
 * above zero), or null when none does. A projection of the forecast, nothing more.
 */
export function strongestPressure(alternatives: ForecastItem[][], margin = 0.02): number | null {
  const pressure = alternatives.map(items => items.find(item => item.metric === 'opposition.pressure')?.delta);
  if (pressure.some(value => value === undefined)) return null;
  const ranked = pressure.map((value, index) => ({ value: value!, index })).sort((a, b) => b.value - a.value);
  if (ranked.length < 2 || ranked[0].value <= 0 || ranked[0].value - ranked[1].value < margin) return null;
  return ranked[0].index;
}

/** A line about the government, seen from the opposition: what a move does to it, never a gain or a cost for the player. */
export const aboutRival = (metric: string): boolean => metric.startsWith('opposition.');
/** The same for a formatted line, which keeps only the label (`oppositionMetrics`). */
export const rivalLine = (line: string): boolean => /^(Ablehnung der Regierung|Druck auf die Koalition|Unmut (der|des|von)) /.test(line);

export function formatForecast(items: ForecastItem[], threshold = 0.1): string[] {
  return items
    .filter(item => Math.abs(item.delta) >= (item.threshold ?? threshold))
    .map(item => `${item.label} ${item.delta > 0 ? '+' : '−'}${Math.abs(item.delta).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}${item.unit ? ` ${item.unit}` : ''}`);
}

/** What the acts would do, as facts (no consequences), without changing the world. */
export function describeActs(world: World, actor: Party, acts: ActorAct[]): string[] {
  return applyActs(forkForForecast(world), actor, acts, { id: 'preview', title: 'Vorschau' }).facts;
}
