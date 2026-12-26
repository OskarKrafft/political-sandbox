/**
 * Applying an enacted structural change to an institution (data model 3).
 * The only place institution parameters change; called when a proposal has
 * passed its procedure.
 */

import { numbers } from '@/lib/text/model-numbers';
import type { ParameterRamp, Institution, InstitutionChange, ParameterDefinition, World, WorldChange } from '@/lib/types/world';
import { clamp, deNumber } from './math';

/** A parameter value as players read it: two decimals, years without a thousands separator. */
export const formatParameter = (value: number, unit = ''): string =>
  // The cached formatter: `toLocaleString` built one for every call, a sixth of the builder's first search (December 23, 2026).
  unit === 'Jahr' ? String(Math.round(value)) : deNumber(Math.round(value * 100) / 100, 2);

/** The range an abstract scale names in its unit ("Index 0–1", "Anteil 0–1", "Index 0–100"), or null for a unit of its own. */
export function scaleRange(unit: string): { min: number; max: number } | null {
  const match = /(\d+(?:,\d+)?)\s*[–-]\s*(\d+(?:,\d+)?)/.exec(unit);
  if (!match) return null;
  const read = (text: string) => Number(text.replace(',', '.'));
  return { min: read(match[1]), max: read(match[2]) };
}

/** "Steuersatz 0 → 1 %", "Eingeführt nein → ja", "Strenge 0 → 1 (Index 0–1)": the numbers alone, a range named once. */
function numbersText(label: string, unit: string, from: number, to: number): string {
  if (unit === '0/1') return `${label} ${from >= 0.5 ? 'ja' : 'nein'} → ${to >= 0.5 ? 'ja' : 'nein'}`;
  const value = (number: number) => formatParameter(number, unit);
  // A year is said as the number alone ("bis einschließlich 2024 → 2030").
  return scaleRange(unit) ? `${label} ${value(from)} → ${value(to)} (${unit})` : `${label} ${value(from)} → ${value(to)}${unit && unit !== 'Jahr' ? ` ${unit}` : ''}`;
}

/**
 * A rule's change as players read it. A rule in a unit of its own says it in
 * its numbers ("Steuersatz 0 → 1 %", "Eingeführt nein → ja"); a rule on an
 * abstract scale says it in words, the numbers on tap ("Regulierungsstärke
 * etwas höher (0,4 → 0,45, Index 0–1)"; owner's ballot, December 3, 2026: "In
 * Worten, Zahlen erst auf Antippen" — talks, motions, bargains, the term's
 * record and the log had still read "0,4 → 0,45 (Index 0–1)", December 22).
 */
export function parameterChangeText(label: string, unit: string, from: number, to: number): string {
  const range = scaleRange(unit);
  return range ? parameterChangeWords(label, unit, from, to, range.min, range.max) : numbersText(label, unit, from, to);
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
  if (unit === '0/1' || unit === 'Jahr' || Math.abs(to - from) < 1e-9) return numbersText(label, unit, from, to);
  const scale = scaleRange(unit) !== null;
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

/** Value this month when implementation is allowed to advance. */
export function rampValue(ramp: ParameterRamp, lag: number, round: number) {
  const progress = lag <= 0 ? 1 : Math.min(1, (round - ramp.startRound) / lag);
  return ramp.from + (ramp.to - ramp.from) * Math.max(0, progress);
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

/** A grid step for a parameter (about a hundred positions), as in the bill workshop. */
export function stepOf(definition: ParameterDefinition): number {
  if (definition.unit === '0/1') return 1;
  const raw = (definition.max - definition.min) / 100;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map(factor => factor * magnitude).find(step => step >= raw) ?? magnitude * 10;
}

export const snap = (value: number, step: number) => Math.round(value / step) * step;

/** Values a party might ask for: a quarter or half of the range either way (rounded to the grid), or the switch flipped. */
export function candidateValues(institution: Institution, parameter: string): number[] {
  const definition = institution.parameterDefinitions[parameter];
  const current = institution.parameters[parameter];
  if (definition.unit === '0/1') return [current >= 0.5 ? 0 : 1];
  const range = definition.max - definition.min;
  const step = stepOf(definition);
  const values = [-0.5, -0.25, 0.25, 0.5].map(share => Math.min(definition.max, Math.max(definition.min, snap(current + share * range, step))));
  return [...new Set(values)].filter(value => Math.abs(value - current) > 1e-9);
}
