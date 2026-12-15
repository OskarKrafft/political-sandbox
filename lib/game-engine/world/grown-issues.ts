/**
 * New policy dimensions (vision L4: "the GM must create the institutions,
 * actors and mechanics that did not exist, wire them into the world"; M4,
 * third slice).
 *
 * Some ideas open a conflict no issue of the world captures: a citizens'
 * chamber chosen by lot is not more or less "democracy and cohesion" on the
 * scenario's axis. The rule smith can then open a new issue with the rule.
 * The parties' positions are its estimates, each with a reason; everyone
 * else's follows from how the new conflict lines up with the world's (a wing
 * deviates from its party as it does on the related issues, a voter segment
 * or an outlet stands where its positions on them put it). From then on the
 * issue is like any other: a course the rules move, a problem, parties'
 * stances, competence and profiles, judged in every decision.
 *
 * A dimension enters neutrally. Naming it changes nobody's mood: the
 * references the wings and the partner measure their contrast against shift
 * by what the new dimension adds, and voters start without attention for it.
 * Their attention grows only as the issue reaches the agenda — a bill on it
 * pending, a rule on it in force, coverage — and fades when it leaves it
 * (the `agenda` mechanic). Decision-makers weigh it from the start: they are
 * the ones a bill on it is put to.
 *
 * Stepping stones (G11): related weights are linear projections of the
 * world's conflict lines; interest groups, the Länder and EU actors hold no
 * position of their own on it; the attention rule is authored.
 */

import type { Actor, GrownIssue, IssueDefinition, World } from '@/lib/types/world';
import type { Party } from '@/lib/types/enums';
import type { MechanicDefinition } from './context';
import { definitionFor, issueIds, onAgenda, partnerContrast, partyIds, perceivedStance, wingContrast, wingsOf, type Getter } from './model';
import { model } from './settings';

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Issues opened during play, oldest first. */
export const grownIssueIds = (world: World): string[] => issueIds(world).filter(issue => world.issues[issue]?.provenance === 'generated');
/** Issues whose voters' attention follows the agenda: the grown ones and those a scenario opened after its calibration. */
const agendaIssueIds = (world: World): string[] => issueIds(world).filter(issue => onAgenda(world, issue));

/** Actors that hold positions on the national issues (parties, wings, voter segments, outlets). */
const positioned = (world: World): Actor[] => Object.values(world.actors)
  .filter(actor => Object.keys(actor.preferences?.ideal ?? {}).some(issue => world.issues[issue] && world.issues[issue].level !== 'eu'));

/** An actor's position on the new dimension from its positions on the related issues, around a centre (0.5, or its party's position). */
function projected(actor: Actor, grown: GrownIssue, centre = 0.5, against?: Actor): number {
  return clamp01(centre + grown.related.reduce((sum, entry) => {
    const own = actor.preferences.ideal[entry.issue] ?? 0.5;
    const base = against ? against.preferences.ideal[entry.issue] ?? 0.5 : 0.5;
    return sum + entry.weight * (own - base);
  }, 0));
}

/** How much the new dimension matters to an actor: as much as the related conflict does (half the average without one). */
function projectedSalience(world: World, actor: Actor, grown: GrownIssue): number {
  const total = grown.related.reduce((sum, entry) => sum + Math.abs(entry.weight), 0);
  if (total > 0) return grown.related.reduce((sum, entry) => sum + Math.abs(entry.weight) * (actor.preferences.salience[entry.issue] ?? 0), 0);
  const values = issueIds(world).filter(issue => issue !== grown.id).map(issue => actor.preferences.salience[issue] ?? 0);
  return 0.5 * values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
}

/** Every positioned actor's stance on the new dimension and its weight: the parties' as estimated, the others' as projected. */
export function grownPositions(world: World, grown: GrownIssue): Record<string, { ideal: number; salience: number }> {
  const positions: Record<string, { ideal: number; salience: number }> = {};
  const parties = new Set(partyIds(world));
  for (const party of parties) {
    const actor = world.actors[party];
    const given = grown.parties[party];
    positions[party] = { ideal: given ? given.ideal : projected(actor, grown), salience: given?.salience ?? projectedSalience(world, actor, grown) };
  }
  for (const actor of positioned(world)) {
    if (parties.has(actor.id)) continue;
    // A wing stands apart from its party on the new dimension as it does on the related issues.
    const party = actor.kind === 'wing' && actor.party ? world.actors[actor.party] : undefined;
    const ideal = party && positions[party.id] ? projected(actor, grown, positions[party.id].ideal, party) : projected(actor, grown);
    positions[actor.id] = { ideal, salience: projectedSalience(world, actor, grown) };
  }
  return positions;
}

function set(world: World, id: string, value: number): void {
  if (!definitionFor(world, id)) throw new Error(`No definition for ${id}`);
  world.variables[id] = value;
}

/**
 * Opens the dimension in the engine's working copy (an extension's draft,
 * live and on replay; or a scenario's conflict line at the start): the issue, every positioned actor's stance and weight,
 * the variables every issue has, and the neutral entry of the contrasts.
 */
export function addIssue(world: World, grown: GrownIssue, origin: 'generated' | 'scenario' = 'generated'): void {
  if (world.issues[grown.id]) return;
  const get: Getter = id => world.variables[id];
  const player = world.meta.player;
  const partner = world.meta.partner;
  const wings = wingsOf(world, player);
  const before = {
    wings: Object.fromEntries(wings.map(wing => [wing.id, partner ? wingContrast(world, get, wing) : 0])),
    partner: partner && world.actors[partner] ? partnerContrast(world, get, world.actors[partner]) : 0,
  };

  // Saves from before new issues lack the attention family.
  // Definitions are shared between successive worlds (stepWorld does not clone them): replace, never mutate.
  if (!world.variableDefinitions['attention.*']) {
    world.variableDefinitions = { ...world.variableDefinitions, 'attention.*': { id: 'attention.*', label: 'Aufmerksamkeit für ein neues Thema', unit: 'Anteil', min: 0, max: 1, kind: 'state', derivedBy: 'agenda', provenance: 'scenario' } };
  }
  const issue: IssueDefinition = {
    id: grown.id, label: grown.label, lowPole: grown.lowPole, highPole: grown.highPole, problemLabel: grown.problemLabel,
    cluster: grown.cluster, ministry: grown.ministry, problemTrend: grown.trend, level: 'national',
    // A scenario's own conflict line, opened after its calibration: enters the same way, but is not the Game Master's.
    ...(origin === 'generated' ? { provenance: 'generated' as const } : { attention: 'agenda' as const }),
  };
  const positions = grownPositions(world, grown);
  world.issues = { ...world.issues, [grown.id]: issue };
  for (const [id, position] of Object.entries(positions)) {
    const actor = world.actors[id];
    world.actors[id] = { ...actor, preferences: { ideal: { ...actor.preferences.ideal, [grown.id]: position.ideal }, salience: { ...actor.preferences.salience, [grown.id]: position.salience } } };
  }

  const id = grown.id;
  for (const variable of [`policy.${id}`, `reference.policy.${id}`, `reference.course.${id}`]) set(world, variable, grown.course);
  set(world, `problem.${id}`, grown.problem);
  set(world, `reference.problem.${id}`, grown.problem);
  for (const variable of [`problemDelta.${id}`, `record.${id}`, `shock.${id}`, `salience.${id}`, `attention.${id}`]) set(world, variable, 0);
  const weight = grown.related.reduce((sum, entry) => sum + Math.abs(entry.weight), 0);
  for (const party of partyIds(world)) {
    // Competence on a new dimension: what voters credit the party with on the related issues, closer to the middle the looser the relation.
    const credited = weight > 0 ? grown.related.reduce((sum, entry) => sum + Math.abs(entry.weight) * ((world.variables[`competence.${party}.${entry.issue}`] ?? 0.5) - 0.5), 0) : 0;
    set(world, `competence.${party}.${id}`, clamp01(0.5 + credited));
    set(world, `reference.competence.${party}.${id}`, clamp01(0.5 + credited));
    set(world, `profile.${party}.${id}`, world.actors[party].preferences.ideal[id]);
    set(world, `profileStrength.${party}.${id}`, 0);
    set(world, `stance.${party}.${id}`, world.actors[party].preferences.ideal[id]);
  }
  for (const party of partyIds(world)) {
    const stance = perceivedStance(world, get, party as Party, id);
    world.variables[`stance.${party}.${id}`] = stance;
    set(world, `reference.stance.${party}.${id}`, stance);
  }
  world.history = { ...world.history, [`policy.${id}`]: [grown.course], [`problem.${id}`]: [grown.problem] };

  // Neutral entry: the contrast the wings and the partner judge is measured against references that include the new dimension.
  for (const wing of wings) {
    if (!partner || world.variables[`reference.contrast.${wing.id}`] === undefined) continue;
    world.variables[`reference.contrast.${wing.id}`] += wingContrast(world, get, world.actors[wing.id]) - before.wings[wing.id];
  }
  if (partner && world.actors[partner] && world.variables['reference.contrast.partner'] !== undefined) {
    world.variables['reference.contrast.partner'] += partnerContrast(world, get, world.actors[partner]) - before.partner;
  }
}

/**
 * Voters' attention for new issues: towards all of it once a rule on the
 * issue is in force (the dimension is now part of how the country is
 * governed), towards a share while a bill on it is pending or the media cover
 * it, and back slowly when it leaves the agenda.
 */
export const agendaMechanic: MechanicDefinition = {
  id: 'agenda', label: 'Neue Themen auf der Agenda', phase: 45, reads: ['attention.*'], writes: ['attention.*'], assumptions: [],
  run(ctx) {
    const world = ctx.world;
    const values = model(world).agenda;
    for (const issue of agendaIssueIds(world)) {
      const rules = Object.values(world.institutions).filter(institution => institution.issue === issue || institution.positionEffects.some(effect => effect.issue === issue));
      const ids = new Set(rules.map(rule => rule.id));
      const inForce = rules.some(rule => Object.entries(rule.parameterDefinitions).some(([key, definition]) => Math.abs((rule.parameters[key] ?? definition.reference) - definition.reference) > 1e-9));
      const pending = (world.proposals ?? []).some(proposal => proposal.status === 'pending' && proposal.changes.some(change => ids.has(change.institution)));
      const coverage = world.narratives.filter(narrative => narrative.issue === issue).reduce((sum, narrative) => sum + narrative.intensity, 0);
      const target = Math.max(inForce ? 1 : 0, pending ? values.pending : 0, Math.min(1, coverage) * values.media);
      const current = ctx.get(`attention.${issue}`);
      ctx.set(`attention.${issue}`, current + (target > current ? values.rise : values.decay) * (target - current));
    }
  },
};

/** The new issues with what opened them, for the screens. */
export function grownIssues(world: World): IssueDefinition[] {
  return grownIssueIds(world).map(issue => world.issues[issue]);
}
