/**
 * Applying an enacted structural change to an institution (data model 3).
 * The only place institution parameters change; called when a proposal has
 * passed its procedure.
 */

import { numbers } from '@/lib/text/model-numbers';
import type { InstitutionChange, World, WorldChange } from '@/lib/types/world';
import { clamp } from './math';

/** A parameter value as players read it: two decimals, years without a thousands separator. */
export const formatParameter = (value: number, unit = ''): string =>
  unit === 'Jahr' ? String(Math.round(value)) : (Math.round(value * 100) / 100).toLocaleString('de-DE');

/**
 * "Steuersatz 0 → 1 %", "Eingeführt nein → ja", "Strenge 0 → 1 (Index 0–1)":
 * a unit that names its own range is said once, not after every number
 * (owner's live run, October 15: "0 → 1 index 0–1").
 */
export function parameterChangeText(label: string, unit: string, from: number, to: number): string {
  if (unit === '0/1') return `${label} ${from >= 0.5 ? 'ja' : 'nein'} → ${to >= 0.5 ? 'ja' : 'nein'}`;
  const scale = /\d\s*[–-]\s*\d/.test(unit);
  const value = (number: number) => formatParameter(number, unit);
  // A year is said as the number alone ("bis einschließlich 2024 → 2030").
  return scale ? `${label} ${value(from)} → ${value(to)} (${unit})` : `${label} ${value(from)} → ${value(to)}${unit && unit !== 'Jahr' ? ` ${unit}` : ''}`;
}

/** How far a setting is turned up, in words, from its place in the range (0 = the minimum, 1 = the maximum): "mittel". */
export function levelWord(share: number): string {
  if (share <= 0.2) return 'sehr gering';
  if (share <= 0.4) return 'gering';
  if (share <= 0.6) return 'mittel';
  if (share <= 0.8) return 'hoch';
  return 'sehr hoch';
}

/**
 * "Restriktivität deutlich höher (0,5 → 0,75, Index 0–1)": the change in words,
 * the numbers on tap (owner's ballot, Dec 3 2026). Switches and years stay as
 * they are: they already read as words.
 */
export function parameterChangeWords(label: string, unit: string, from: number, to: number, min: number, max: number): string {
  if (unit === '0/1' || unit === 'Jahr' || Math.abs(to - from) < 1e-9) return parameterChangeText(label, unit, from, to);
  const scale = /\d\s*[–-]\s*\d/.test(unit);
  const value = (number: number) => formatParameter(number, unit);
  const detail = numbers(scale ? `${value(from)} → ${value(to)}, ${unit}` : `${value(from)} → ${value(to)}${unit ? ` ${unit}` : ''}`);
  const up = to > from;
  let words: string;
  if (to === 0 && from > 0) words = 'auf null';
  else if (from === 0 && !scale) return `${label} neu: ${value(to)}${unit ? ` ${unit}` : ''}`;
  else if (!scale && up && to / from >= 1.75) words = to / from >= 2.4 ? 'mehr als verdoppelt' : to / from >= 1.95 ? 'verdoppelt' : 'fast verdoppelt';
  else if (!scale && !up && to / from <= 0.55) words = 'etwa halbiert';
  else {
    const share = scale ? Math.abs(to - from) / ((max - min) || 1) : Math.abs(to - from) / Math.abs(from || 1);
    words = `${share < 0.1 ? 'etwas' : share < 0.3 ? 'deutlich' : 'viel'} ${up ? 'höher' : 'niedriger'}`;
  }
  return `${label} ${words} ${detail}`;
}

export function applyChange(world: World, change: WorldChange, logId: string): string[] {
  const institution = world.institutions[change.institution];
  const definition = institution?.parameterDefinitions[change.parameter];
  if (!institution || !definition) throw new Error(`Unknown parameter ${change.institution}.${change.parameter}`);
  const from = institution.parameters[change.parameter];
  const raw = change.kind === 'set_parameter' ? change.value : from + change.by;
  const to = clamp(raw, definition.min, definition.max);
  const format = (value: number) => formatParameter(value, definition.unit);
  if (Math.abs(to - from) < 1e-9) return [`${institution.label}: ${definition.label} bleibt bei ${format(from)} ${definition.unit}`];
  institution.parameters[change.parameter] = to;
  institution.ramps[change.parameter] = { from: institution.effective[change.parameter], to, startRound: world.meta.round };
  const record: InstitutionChange = { round: world.meta.round, parameter: change.parameter, from, to, sourceLogId: logId };
  institution.history.push(record);
  return [`${institution.label}: ${parameterChangeText(definition.label, definition.unit, from, to)}`];
}
