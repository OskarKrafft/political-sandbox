/**
 * Applying an enacted structural change to an institution (data model 3).
 * The only place institution parameters change; called when a proposal has
 * passed its procedure.
 */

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
