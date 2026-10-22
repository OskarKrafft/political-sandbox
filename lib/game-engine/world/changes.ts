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
  return [`${institution.label}: ${definition.label} ${format(from)} → ${format(to)} ${definition.unit}`];
}
