/**
 * Adviser forecasts: what-if runs of the world with and without a set of
 * acts. Both branches share the same random draws, so the difference shows
 * the acts' consequences under the model and the current assumptions.
 */

import type { Party } from '@/lib/types/enums';
import type { ActorAct, World } from '@/lib/types/world';
import { applyActs, forkForForecast, stepWorld } from './engine';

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
    { id: `members.${player}`, label: 'Mitglieder' },
    ...(partner ? [{ id: 'coalition.stability', label: 'Stabilität' }] : []),
    { id: 'budget.borrowing', label: 'Neuverschuldung', unit: 'Mrd. €', threshold: 0.5 },
  ].filter(metric => world.variables[metric.id] !== undefined);
}

function run(world: World, rounds: number): World {
  let current = world;
  for (let index = 0; index < rounds; index++) current = stepWorld(current, { recordHistory: false });
  return current;
}

/** Forecasts several alternatives against one shared baseline (doing nothing). */
export function forecastAlternatives(world: World, actor: Party, alternatives: ActorAct[][], rounds = FORECAST_ROUNDS): ForecastItem[][] {
  const baseline = run(forkForForecast(world), rounds);
  const list = metrics(world);
  return alternatives.map(acts => {
    const outcome = run(applyActs(forkForForecast(world), actor, acts, { id: 'forecast', title: 'Prognose' }).world, rounds);
    return list.map(metric => ({ metric: metric.id, label: metric.label, unit: metric.unit, threshold: metric.threshold, delta: outcome.variables[metric.id] - baseline.variables[metric.id] }));
  });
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
