/**
 * Public broadcasting (vision L7: an authoritarian party "starts changing the
 * rules (court appointments, public broadcasting, electoral law)").
 *
 * A rule can govern a media outlet (`Institution.media`): who sits in its
 * supervisory boards and how it is funded. The outlet stays an actor with its
 * own dispositions; the rule sets the conditions it works under. Above the
 * line the court drew in 2014 (a third of state and party members) the boards
 * depend on whoever sends them — the Land governments' parties — and the
 * outlet's stories tilt towards them (`model.ts`, `segmentExposure`). The fee
 * buys reach: a cut trims the audience, which moves to the other outlets each
 * segment uses. Changing the boards is a question of power (`power.ts`), and
 * the court's lines on independence and funding are review rules of the
 * institution, not code.
 */

import type { Institution, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { actorsOfKind } from './model';
import { model } from './settings';

/** The rules in force that govern an outlet of the world. */
export const mediaRules = (world: Pick<World, 'institutions' | 'actors'>): Institution[] =>
  Object.values(world.institutions).filter(institution => institution.media && world.actors[institution.media.outlet]).sort((a, b) => a.id.localeCompare(b.id));

/** How far an outlet depends on whoever sends the state members of its boards (0 up to the line, 1 for boards of the state alone). */
export function captureAt(world: World, stateShare: number): number {
  const line = model(world).broadcasting.independenceLine;
  return line >= 1 ? 0 : Math.min(1, Math.max(0, (stateShare - line) / (1 - line)));
}

/** An outlet's reach at a level of funding, against the start (1). */
export function reachAt(world: World, institution: Institution, funding: number): number {
  const parameter = institution.media?.funding;
  const reference = parameter ? institution.parameterDefinitions[parameter]?.reference : undefined;
  if (!reference) return 1;
  const b = model(world).broadcasting;
  return Math.min(b.maxReach, Math.pow(Math.max(0, funding / reference), b.reachElasticity));
}

/** The share of the public's media attention an outlet holds (segments' diets weighted by their size). */
export function audienceOf(world: World, outlet: string): number {
  const segments = actorsOfKind(world, 'voter_segment');
  const total = segments.reduce((sum, segment) => sum + segment.weight * Object.values(segment.mediaDiet ?? {}).reduce((acc, share) => acc + share, 0), 0) || 1;
  return segments.reduce((sum, segment) => sum + segment.weight * (segment.mediaDiet?.[outlet] ?? 0), 0) / total;
}

/** The value a media rule's parameter has in force (implemented), or its definition's reference. */
const inForce = (institution: Institution, parameter: string | undefined): number | undefined =>
  parameter ? institution.effective[parameter] ?? institution.parameters[parameter] ?? institution.parameterDefinitions[parameter]?.reference : undefined;

/** Writes each governed outlet's capture and reach from the rule as implemented (phase 48, before the news cycle and opinion). */
export const broadcastingMechanic: MechanicDefinition = {
  id: 'broadcasting', label: 'Öffentlich-rechtlicher Rundfunk', phase: 48,
  reads: [], writes: ['media.*'], assumptions: [],
  run(ctx) {
    const world = ctx.world;
    for (const institution of mediaRules(world)) {
      const outlet = institution.media!.outlet;
      if (world.variables[`media.reach.${outlet}`] === undefined) continue;
      const share = inForce(institution, institution.media!.stateShare);
      const funding = inForce(institution, institution.media!.funding);
      ctx.set(`media.capture.${outlet}`, share === undefined ? 0 : captureAt(world, share));
      ctx.set(`media.reach.${outlet}`, funding === undefined ? 1 : reachAt(world, institution, funding));
    }
  },
};
