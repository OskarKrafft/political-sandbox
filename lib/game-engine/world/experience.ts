/**
 * What people live through changes what they hold possible (vision 7.1; L10,
 * T3; G60). A rule whose money builds something announces an amount; months
 * later it is there or it is not. Each group of voters compares the two, the
 * more it is touched by it the more it learns, and forgets slowly:
 * `expectation.<rule>.<segment>`, how far it trusts that public building
 * delivers (0.5: undecided, as at the start).
 *
 * Trust does two things, each bounded. It moves what the group wants on the
 * rule's issue (`wantedShift`, read by public opinion), towards the rule when
 * it delivers and away from it when it does not; which party gains by that is
 * a matter of where the parties stand. And it changes who joins the groups
 * that speak for those it reaches (`hope`, read by the organisations), in a
 * direction the player sets: relief can encourage people or send them home
 * (`relief_organising`). How much anyone learns from experience rather than
 * from their own camp is contested too (`lived_experience`).
 *
 * Who gets the credit is not decided here: the laws' authors and the ministry
 * do, by the record of an issue (`record.*`, G58).
 *
 * Stepping stones (G60): only rules with a `delivery` (homes) are learnt
 * from; the media's account of a programme does not colour the experience.
 */

import type { Actor, Institution, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { channelShare } from './distribution';
import { homesFor } from './housing';
import { clamp } from './math';
import type { Getter } from './model';
import { actorsOfKind } from './model';
import { model } from './settings';

/** The model version (`WorldStart.model`) from which people learn from what is delivered. */
export const EXPERIENCE_SINCE = 7;

/** Where everybody starts: undecided. */
export const UNDECIDED = 0.5;

export const expectationId = (institution: string, segment: string) => `expectation.${institution}.${segment}`;

/** The rules people can learn from: their money builds something that can be counted. */
export const learntFrom = (world: World): Institution[] => (world.housing ? Object.values(world.institutions).filter(institution => institution.delivery) : []);

/** The largest yearly amount announced and not older than voters remember, as of a month. */
function announcedRate(world: World, institution: Institution, round: number): number {
  const parameter = institution.delivery!.parameter;
  const since = round - model(world).experience.promiseMonths;
  const laws = institution.history.filter(change => change.parameter === parameter && change.round <= round);
  const standing = laws.length ? laws.at(-1)!.to : institution.history.find(change => change.parameter === parameter)?.from ?? institution.parameters[parameter];
  return Math.max(standing, ...laws.filter(change => change.round > since).map(change => change.to));
}

/** Homes (thousands) that by the announcement should be moved into in this month. */
function dueIn(world: World, institution: Institution, round: number): number {
  const announced = announcedRate(world, institution, round - Math.max(1, institution.implementationLag) - 1);
  return homesFor(world, institution, { [institution.delivery!.parameter]: announced }, 0) / 12;
}

/** Homes (thousands) moved into in this month. */
const movedInto = (world: World, institution: Institution, round: number): number =>
  (world.housing?.projects ?? []).reduce((sum, project) => (project.institution === institution.id && project.done === round - 1 ? sum + project.homes : sum), 0);

/** What was announced to be ready by now, and what is lived in (thousands), since the start; null while nothing was due. */
export function deliveryRecord(world: World, institutionId: string): { announced: number; occupied: number } | null {
  const institution = world.institutions[institutionId];
  if (!world.housing || !institution?.delivery) return null;
  let announced = 0;
  let occupied = 0;
  for (let round = 1; round <= world.meta.round; round++) {
    announced += dueIn(world, institution, round);
    occupied += movedInto(world, institution, round);
  }
  return announced > 1e-9 || occupied > 1e-9 ? { announced, occupied } : null;
}

/** How far voters as a whole trust a rule to deliver, those it touches most counting most; null in games without it. */
export function averageTrust(world: World, institution: string, get: Getter = id => world.variables[id]): number | null {
  const reach = channelShare(world, 'rent');
  let sum = 0;
  let total = 0;
  for (const segment of actorsOfKind(world, 'voter_segment')) {
    if (world.variables[expectationId(institution, segment.id)] === undefined) continue;
    const weight = segment.weight * (reach[segment.id] ?? 0);
    sum += weight * get(expectationId(institution, segment.id));
    total += weight;
  }
  return total > 0 ? sum / total : null;
}

/** How far experience moves what a segment wants, per issue (positions on the 0–1 scale). Empty in games without it. */
export function wantedShift(world: World, get: Getter, segment: Actor): Record<string, number> {
  const shift: Record<string, number> = {};
  for (const institution of learntFrom(world)) {
    const id = expectationId(institution.id, segment.id);
    if (world.variables[id] === undefined) continue;
    const trust = get(id);
    if (trust === UNDECIDED) continue;
    for (const effect of institution.positionEffects) {
      if (effect.parameter !== institution.delivery!.parameter) continue;
      shift[effect.issue] = (shift[effect.issue] ?? 0) + Math.sign(effect.perUnit) * model(world).experience.positionShift * (trust - UNDECIDED) * 2;
    }
  }
  return shift;
}

/** How encouraged (1) or discouraged (−1) those a group speaks for are by what was delivered to them; 0 for a group it does not concern. */
export function hope(world: World, group: Actor, get: Getter): number {
  if ((group.interests?.rent ?? 0) <= 0) return 0;
  return learntFrom(world).reduce((sum, institution) => sum + ((averageTrust(world, institution.id, get) ?? UNDECIDED) - UNDECIDED) * 2, 0);
}

/** One month of experience (phase 75.7, after the month's homes and before the groups' books and public opinion). */
export const experienceMechanic: MechanicDefinition = {
  id: 'experience', label: 'Erfahrungen der Menschen', phase: 75.7,
  reads: ['expectation.*'], writes: ['expectation.*'], assumptions: ['lived_experience'], capabilities: ['trace', 'log'],
  run(ctx) {
    const world = ctx.world;
    const m = model(world).experience;
    const round = world.meta.round;
    if (!world.assumptions.lived_experience) return;
    const learning = m.learning * ctx.assumption('lived_experience');
    const forget = 1 - 0.5 ** (1 / m.halfLife);
    const reach = channelShare(world, 'rent');
    for (const institution of learntFrom(world)) {
      const due = dueIn(world, institution, round);
      const got = movedInto(world, institution, round);
      const before = averageTrust(world, institution.id, id => ctx.get(id));
      if (before === null) continue;
      // The more homes are at stake, the more people see for themselves; the signal is the share of the announced that came.
      const scale = Math.min(1, 12 * Math.max(due, got) / model(world).housing.spareCapacity);
      const signal = due > 1e-9 ? Math.min(1, got / due) : 1;
      for (const segment of actorsOfKind(world, 'voter_segment')) {
        const id = expectationId(institution.id, segment.id);
        if (world.variables[id] === undefined) continue;
        const now = ctx.get(id);
        const touched = Math.min(1, learning * scale * Math.min(2, reach[segment.id] ?? 0));
        const delivered = touched * signal * (1 - now);
        const missing = -touched * (1 - signal) * now;
        const fading = forget * (UNDECIDED - now);
        const next = clamp(now + delivered + missing + fading, 0, 1);
        if (Math.abs(next - now) < 1e-12) continue;
        ctx.set(id, next);
        ctx.explain({
          metric: id, label: `${segment.displayName}: Vertrauen, dass „${institution.label}“ ankommt`, before: now, after: next, target: next,
          drivers: [
            { id: 'delivered', label: 'Wohnungen, die wie angekündigt bezogen sind', value: delivered },
            { id: 'missing', label: 'Wohnungen, die angekündigt waren und fehlen', value: missing },
            { id: 'fading', label: 'Erfahrungen verblassen', value: fading },
          ].filter(driver => Math.abs(driver.value) > 1e-12),
        });
      }
      const after = averageTrust(world, institution.id, id => ctx.get(id))!;
      const crossed = after >= UNDECIDED + m.notice && before < UNDECIDED + m.notice ? 'up' : after <= UNDECIDED - m.notice && before > UNDECIDED - m.notice ? 'down' : null;
      if (crossed) ctx.appendLog({
        id: `experience:${institution.id}:${crossed}:${round}`, round, kind: 'decision', actor: 'government', tone: crossed === 'up' ? 'positive' : 'negative',
        title: crossed === 'up' ? `Viele erleben: „${institution.label}“ kommt an` : `Viele erleben: „${institution.label}“ bleibt ein Versprechen`,
        description: crossed === 'up'
          ? 'Angekündigte Wohnungen sind bezogen. Wer zur Miete wohnt, hält mehr öffentliches Bauen für möglich und wünscht es sich eher.'
          : 'Angekündigte Wohnungen fehlen. Wer zur Miete wohnt, traut dem öffentlichen Bauen weniger zu und wünscht es sich seltener.',
      });
    }
  },
};
