/**
 * World engine: creation and calibration, actor acts, monthly steps,
 * invariants and replay. The engine is the only writer of the world
 * (data model, Section 4); everything here is a pure function.
 */

import type { Party, PolicyCluster } from '@/lib/types/enums';
import type {
  Actor, ActorAct, Assumption, InstitutionChange, IssueDefinition, LogEntry, MemoryEntry, Narrative,
  ShockTemplate, StanceSpec, VariableDefinition, World, WorldChange, Institution, MetricExplanation,
} from '@/lib/types/world';
import { MODEL } from './constants';
import { runMechanic } from './context';
import { clamp, logit, softmax } from './math';
import { CORE_MECHANICS } from './mechanics';
import {
  actorsOfKind, approvalGroups, definitionFor, issueIds, outletTone, partyIds, partyUtilityGroups, perceivedStance,
  segmentExposure, segmentSalience, sumValues, wingsOf, type Getter,
} from './model';
import { seedState } from './rng';

export interface ScenarioDefinition {
  id: string;
  player: Party;
  issues: IssueDefinition[];
  basePolicy: Record<string, number>;
  initialProblems: Record<string, number>;
  competence: Record<Party, Record<string, number>>;
  actors(): Actor[];
  institutions(): Institution[];
  assumptions(): Assumption[];
  shocks: ShockTemplate[];
}

export interface WorldStart {
  seed: number;
  /** Game round at which the world starts. */
  round: number;
  coalition: { partners: Party[]; leadingParty: Party; ministryAllocation: Partial<Record<string, Party>> };
  agreement?: { policyPriorities: Partial<Record<PolicyCluster, { level: 'high' | 'medium' | 'low'; owningParty: Party }>> } | null;
  /** Starting values the calibration reproduces exactly. */
  targets: {
    polls: Record<Party, number>;
    approval: number;
    members: number;
    wings: Record<string, number>;
    stability: number;
    partnerSatisfaction?: number;
  };
}

/** Headline variables recorded every month for charts and trends. */
export function headlineVariables(world: World): string[] {
  const player = world.meta.player;
  const partner = world.meta.partner;
  return [
    'gov.approval', `members.${player}`, 'coalition.stability',
    ...(partner ? [`satisfaction.${partner}`, `trust.${partner}`] : []),
    ...partyIds(world).map(party => `poll.${party}`),
    ...wingsOf(world, player).map(wing => `wing.${wing.id}`),
    ...issueIds(world).map(issue => `problem.${issue}`),
    ...issueIds(world).map(issue => `policy.${issue}`),
  ].filter(id => world.variables[id] !== undefined);
}

function family(world: World, id: string, label: string, unit: string, min: number, max: number, kind: VariableDefinition['kind'], derivedBy?: string) {
  world.variableDefinitions[id] = { id, label, unit, min, max, kind, derivedBy, provenance: 'scenario' };
}

/** Sets a starting value; the variable must belong to a defined family. */
function define(world: World, id: string, value: number) {
  if (!definitionFor(world, id)) throw new Error(`No definition for ${id}`);
  world.variables[id] = value;
}

const getter = (world: World): Getter => (id: string) => {
  const value = world.variables[id];
  if (value === undefined) throw new Error(`unknown variable ${id}`);
  return value;
};

export function createWorld(scenario: ScenarioDefinition, start: WorldStart): World {
  const player = scenario.player;
  const partner = start.coalition.partners.find(party => party !== player) ?? null;
  const governing = start.coalition.partners.includes(player) ? [...start.coalition.partners] : [];
  const ministries = Object.fromEntries(Object.entries(start.coalition.ministryAllocation).filter(([, party]) => !!party)) as Record<string, Party>;
  const world: World = {
    meta: {
      schemaVersion: 1, scenarioId: scenario.id, seed: start.seed, rng: seedState(start.seed), round: start.round, startRound: start.round,
      player, partner, chancellorParty: start.coalition.leadingParty, governingParties: governing, ministries,
      agreement: start.agreement?.policyPriorities ?? {}, coalitionEndedBy: null,
    },
    issues: Object.fromEntries(scenario.issues.map(issue => [issue.id, issue])),
    variables: {}, variableDefinitions: {},
    actors: Object.fromEntries(scenario.actors().map(actor => [actor.id, actor])),
    institutions: Object.fromEntries(scenario.institutions().map(institution => [institution.id, institution])),
    assumptions: Object.fromEntries(scenario.assumptions().map(assumption => [assumption.id, assumption])),
    narratives: [], shocks: scenario.shocks, log: [], trace: [], history: {}, termCache: {},
  };
  const issues = issueIds(world);
  const parties = partyIds(world);
  const segments = actorsOfKind(world, 'voter_segment');
  const wings = wingsOf(world, player);

  family(world, 'months.inOffice', 'Monate im Amt', 'Monate', 0, 600, 'derived', 'clock');
  family(world, 'fiscal.programmeCosts', 'Zusätzliche Programmkosten', 'Mrd. €/Jahr', -500, 500, 'derived', 'problems');
  family(world, 'policy.*', 'Regierungskurs', 'Position 0–1', 0, 1, 'derived', 'policy');
  family(world, 'problem.*', 'Problemdruck', 'Index 0–1', 0, 1, 'state', 'problems');
  family(world, 'problemDelta.*', 'Veränderung des Problemdrucks', 'Index', -1, 1, 'derived', 'problems');
  family(world, 'shock.*', 'Exogener Schock', 'Index', 0, 1, 'state', 'shocks');
  family(world, 'salience.*', 'Öffentliche Wichtigkeit', 'Anteil', 0, 1, 'derived', 'opinion');
  family(world, 'poll.*', 'Umfrage', '%', 0, 100, 'derived', 'opinion');
  family(world, 'mobilisation.*', 'Mobilisierung', 'Index 0–1', 0, 1, 'state', 'profiles');
  family(world, 'competence.*', 'Kompetenzzuschreibung', 'Index 0–1', 0, 1, 'state', 'competence');
  family(world, 'profile.*', 'Jüngste Botschaft', 'Position 0–1', 0, 1, 'state');
  family(world, 'profileStrength.*', 'Nachhall der Botschaft', 'Index 0–1', 0, 1, 'state', 'profiles');
  family(world, 'stance.*', 'Wahrgenommene Position', 'Position 0–1', 0, 1, 'derived', 'stances');
  family(world, 'approval.*', 'Zustimmung im Segment', 'Anteil', 0, 1, 'derived', 'opinion');
  family(world, 'gov.approval', 'Zustimmung zur Regierung', '%', 0, 100, 'derived', 'opinion');
  family(world, 'wing.*', 'Zufriedenheit des Flügels', 'Index 0–100', 0, 100, 'derived', 'party');
  family(world, 'members.*', 'Mitgliederzustimmung', 'Index 0–100', 0, 100, 'derived', 'party');
  family(world, 'satisfaction.*', 'Zufriedenheit des Partners', 'Index 0–100', 0, 100, 'derived', 'coalition');
  family(world, 'trust.*', 'Vertrauen des Partners', 'Index 0–100', 0, 100, 'derived', 'coalition');
  family(world, 'coalition.stability', 'Koalitionsstabilität', 'Index 0–100', 0, 100, 'derived', 'coalition');
  family(world, 'reference.*', 'Ausgangswert', 'wie Bezugsgröße', -1000, 1000, 'calibration');
  family(world, 'calibration.*', 'Kalibrierungskonstante', 'Logit', -50, 50, 'calibration');

  define(world, 'months.inOffice', 0);
  define(world, 'fiscal.programmeCosts', 0);
  for (const issue of issues) {
    define(world, `policy.${issue}`, scenario.basePolicy[issue]);
    define(world, `reference.policy.${issue}`, scenario.basePolicy[issue]);
    define(world, `problem.${issue}`, scenario.initialProblems[issue]);
    define(world, `reference.problem.${issue}`, scenario.initialProblems[issue]);
    define(world, `problemDelta.${issue}`, 0);
    define(world, `shock.${issue}`, 0);
    define(world, `salience.${issue}`, 0);
  }
  for (const party of parties) {
    define(world, `poll.${party}`, start.targets.polls[party] ?? 0);
    define(world, `reference.poll.${party}`, Math.max(0.1, start.targets.polls[party] ?? 0));
    define(world, `calibration.intercept.${party}`, 0);
    define(world, `mobilisation.${party}`, 0);
    for (const issue of issues) {
      const platform = world.actors[party].preferences.ideal[issue];
      define(world, `competence.${party}.${issue}`, scenario.competence[party][issue]);
      define(world, `reference.competence.${party}.${issue}`, scenario.competence[party][issue]);
      define(world, `profile.${party}.${issue}`, platform);
      define(world, `profileStrength.${party}.${issue}`, 0);
      define(world, `stance.${party}.${issue}`, platform);
    }
  }
  const get = getter(world);
  for (const party of parties) {
    for (const issue of issues) {
      const stance = perceivedStance(world, get, party, issue);
      world.variables[`stance.${party}.${issue}`] = stance;
      define(world, `reference.stance.${party}.${issue}`, stance);
    }
  }

  // --- Approval: all relative terms are zero at the start, so the constant is the target's logit.
  const approvalTarget = clamp(start.targets.approval / 100, 0.02, 0.98);
  define(world, 'gov.approval', approvalTarget * 100);
  define(world, 'calibration.gov', logit(approvalTarget));
  for (const segment of segments) {
    define(world, `approval.${segment.id}`, approvalTarget);
    define(world, `reference.approval.${segment.id}`, approvalTarget);
  }
  const startCheck = approvalGroups(world, get, segments[0], segmentSalience(world, get, segments[0], segmentExposure(world, segments[0])), segmentExposure(world, segments[0]), 0);
  if (Math.abs(sumValues(startCheck)) > 1e-9) throw new Error('Approval terms must be zero at the start');

  // --- Party intercepts: iterative proportional fitting to the starting polls.
  const totalPoll = parties.reduce((sum, party) => sum + Math.max(0.05, start.targets.polls[party] ?? 0), 0);
  const targetShare = Object.fromEntries(parties.map(party => [party, Math.max(0.05, start.targets.polls[party] ?? 0) / totalPoll]));
  const params = { months: 0, costOfRuling: 0, retrospective: 0 };
  const baseUtilities = segments.map(segment => {
    const exposure = segmentExposure(world, segment);
    const salience = segmentSalience(world, get, segment, exposure);
    return parties.map(party => (segment.affinity?.[party] ?? 0)
      + sumValues(partyUtilityGroups(world, get, segment, party, salience, exposure, approvalTarget, params)));
  });
  const intercepts = parties.map(() => 0);
  for (let iteration = 0; iteration < 400; iteration++) {
    const modelShare = parties.map((_, index) => segments.reduce((sum, segment, k) =>
      sum + segment.weight * softmax(baseUtilities[k].map((value, j) => value + intercepts[j]))[index], 0));
    parties.forEach((party, index) => { intercepts[index] += Math.log(targetShare[party] / modelShare[index]); });
  }
  parties.forEach((party, index) => {
    world.variables[`calibration.intercept.${party}`] = intercepts[index];
    world.variables[`poll.${party}`] = 100 * targetShare[party];
    world.variables[`reference.poll.${party}`] = 100 * targetShare[party];
  });

  // --- Wings and members. Wing moods keep their differences but are shifted so
  // that their weighted average reproduces the member approval target.
  const wingWeight = wings.reduce((sum, wing) => sum + wing.weight, 0);
  const wingTarget = (id: string) => start.targets.wings[id] ?? start.targets.members;
  const wingAverage = wings.reduce((sum, wing) => sum + wing.weight / wingWeight * wingTarget(wing.id), 0);
  const wingOffset = start.targets.members - wingAverage;
  let members = 0;
  for (const wing of wings) {
    const target = clamp((wingTarget(wing.id) + wingOffset) / 100, 0.02, 0.98);
    define(world, `wing.${wing.id}`, target * 100);
    define(world, `calibration.wing.${wing.id}`, logit(target));
    const salienceTotal = issues.reduce((sum, issue) => sum + wing.preferences.salience[issue], 0);
    const contrast = partner ? issues.reduce((sum, issue) => sum + wing.preferences.salience[issue] / salienceTotal
      * Math.abs(world.variables[`stance.${player}.${issue}`] - world.variables[`stance.${partner}.${issue}`]), 0) : 0;
    define(world, `reference.contrast.${wing.id}`, contrast);
    members += wing.weight / wingWeight * target * 100;
  }
  define(world, `members.${player}`, wings.length ? members : start.targets.members);

  // --- Partner and stability.
  if (partner) {
    const actor = world.actors[partner];
    const salienceTotal = issues.reduce((sum, issue) => sum + actor.preferences.salience[issue], 0);
    const contrast = issues.reduce((sum, issue) => sum + actor.preferences.salience[issue] / salienceTotal
      * Math.abs(world.variables[`stance.${player}.${issue}`] - actor.preferences.ideal[issue]), 0);
    const priorities = Object.values(world.meta.agreement);
    const partnerHigh = priorities.filter(priority => priority?.owningParty === partner && priority.level === 'high').length;
    const playerHigh = priorities.filter(priority => priority?.owningParty === player && priority.level === 'high').length;
    const satisfaction = clamp(start.targets.partnerSatisfaction ?? 55 + 6 * (partnerHigh - playerHigh), 30, 85);
    define(world, 'reference.contrast.partner', contrast);
    define(world, `satisfaction.${partner}`, satisfaction);
    define(world, `trust.${partner}`, 50);
    define(world, 'calibration.partner', logit(satisfaction / 100));
    const stability = clamp(start.targets.stability, 5, 95);
    define(world, 'coalition.stability', stability);
    define(world, 'calibration.stability', logit(stability / 100) - MODEL.stabilityPartnerWeight * (satisfaction - 50) / 50 - MODEL.stabilityMembersWeight * (world.variables[`members.${player}`] - 50) / 50);
  }

  for (const id of headlineVariables(world)) world.history[id] = [world.variables[id]];
  return world;
}

// ------------------------------------------------------------------
// Acts
// ------------------------------------------------------------------

const INTERACTION_LABELS: Record<MemoryEntry['kind'], string> = {
  concession: 'Zugeständnis', cooperation: 'Zusammenarbeit', consultation: 'Einbindung',
  public_conflict: 'Öffentlicher Konflikt', unilateral: 'Alleingang', discipline: 'Disziplinierung',
};

const FRAME_LABELS: Record<Narrative['frame'], string> = {
  profile: 'Profilierung', promise: 'Versprechen', achievement: 'Erfolgsbilanz', conflict: 'Konflikt', unity: 'Geschlossenheit',
  accountability: 'Rechenschaft', listening: 'Zuhören', crisis: 'Krise', mobilisation: 'Mobilisierung',
};

const format = (value: number): string => (Math.round(value * 100) / 100).toLocaleString('de-DE');

function resolveIssues(world: World, actor: Party, issues: string[] | 'best_record'): string[] {
  if (issues !== 'best_record') return issues.filter(issue => world.issues[issue]);
  const platform = world.actors[actor].preferences.ideal;
  const salience = world.actors[actor].preferences.salience;
  let best = issueIds(world)[0];
  let bestScore = -Infinity;
  for (const issue of issueIds(world)) {
    const moved = world.variables[`policy.${issue}`] - world.variables[`reference.policy.${issue}`];
    const towards = Math.sign(platform[issue] - world.variables[`reference.policy.${issue}`]) * moved;
    const score = towards * (salience[issue] ?? 1);
    if (score > bestScore) { bestScore = score; best = issue; }
  }
  return [best];
}

function resolveStance(world: World, actor: Party, issue: string, stance: StanceSpec | undefined): number | null {
  if (stance === undefined) return null;
  if (stance === 'platform') return world.actors[actor].preferences.ideal[issue];
  if (stance === 'policy') return world.variables[`policy.${issue}`];
  return clamp(stance);
}

function makeNarrative(world: World, base: Omit<Narrative, 'tones'>): Narrative {
  const tones = Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, outletTone(outlet, base)]));
  return { ...base, tones };
}

export interface ApplyResult { world: World; facts: string[]; logId: string }

/**
 * Applies an actor's acts in the current round. Acts are facts: parameter
 * changes, messages, interactions. Nothing here touches a derived metric.
 */
export function applyActs(world: World, actor: Party, acts: ActorAct[], source: { id: string; title: string }): ApplyResult {
  const next = structuredClone(world);
  const round = next.meta.round;
  const logId = `action:${source.id}:${round}:${next.log.length}`;
  const facts: string[] = [];
  for (const act of acts) {
    if (act.kind === 'propose') {
      for (const change of act.changes) facts.push(...applyChange(next, change, logId));
    } else if (act.kind === 'communicate') {
      const issues = resolveIssues(next, actor, act.issues);
      const weight = MODEL.profileShift[act.intensity];
      const subject = act.subject === 'government' ? 'government' : actor;
      const narrativeIssues = issues.length ? issues : [null];
      for (const issue of narrativeIssues) {
        const stance = issue ? resolveStance(next, actor, issue, act.stance) : null;
        if (issue && stance !== null && subject === actor) {
          const strengthId = `profileStrength.${actor}.${issue}`;
          const profileId = `profile.${actor}.${issue}`;
          const strength = next.variables[strengthId];
          next.variables[profileId] = (next.variables[profileId] * strength + stance * weight) / (strength + weight);
          next.variables[strengthId] = Math.min(MODEL.profileMaxStrength, strength + weight);
        }
        // News value falls when the same story is still running (saturation).
        const running = next.narratives
          .filter(narrative => narrative.subject === subject && narrative.issue === issue && narrative.frame === act.frame)
          .reduce((sum, narrative) => sum + narrative.intensity, 0);
        next.narratives.push(makeNarrative(next, {
          id: `${logId}:${issue ?? 'general'}`, round, title: source.title, issue, subject, frame: act.frame, stance,
          channel: act.channel, intensity: MODEL.intensity[act.intensity] / Math.sqrt(narrativeIssues.length) / (1 + MODEL.saturation * running),
          sourceLogId: logId,
        }));
      }
      const topic = issues.length ? issues.map(issue => next.issues[issue].label).join(', ') : 'Regierungsarbeit';
      facts.push(`Botschaft (${FRAME_LABELS[act.frame]}): ${topic}`);
    } else if (act.kind === 'interact') {
      const targets = act.target === 'wings' ? wingsOf(next, actor).map(wing => wing.id) : [act.target];
      for (const target of targets) {
        const recipient = next.actors[target];
        if (!recipient) continue;
        recipient.memory.push({ id: `${logId}:${target}:${recipient.memory.length}`, round, from: actor, kind: act.interaction, size: act.size, issue: act.issue, note: source.title });
      }
      const names = act.target === 'wings' ? 'Parteiflügel' : next.actors[act.target]?.displayName ?? act.target;
      facts.push(`${INTERACTION_LABELS[act.interaction]} gegenüber ${names}`);
      if (act.interaction === 'public_conflict' || act.interaction === 'unilateral') {
        next.narratives.push(makeNarrative(next, {
          id: `${logId}:conflict`, round, title: source.title, issue: act.issue ?? null, subject: 'government', frame: 'conflict',
          stance: null, channel: 'press', intensity: 0.2 * act.size, sourceLogId: logId,
        }));
      } else if (act.interaction === 'cooperation' && act.target !== 'wings') {
        next.narratives.push(makeNarrative(next, {
          id: `${logId}:unity`, round, title: source.title, issue: act.issue ?? null, subject: 'government', frame: 'unity',
          stance: null, channel: 'press', intensity: 0.1 * act.size, sourceLogId: logId,
        }));
      }
    } else if (act.kind === 'mobilise') {
      const id = `mobilisation.${actor}`;
      next.variables[id] = Math.min(1, next.variables[id] + MODEL.mobilisation[act.intensity]);
      facts.push('Mobilisierung der Parteibasis');
    }
  }
  next.log.push({ id: logId, round, kind: 'action', actor, sourceId: source.id, title: source.title, acts, facts });
  return { world: next, facts, logId };
}

function applyChange(world: World, change: WorldChange, logId: string): string[] {
  const institution = world.institutions[change.institution];
  const definition = institution?.parameterDefinitions[change.parameter];
  if (!institution || !definition) throw new Error(`Unknown parameter ${change.institution}.${change.parameter}`);
  const from = institution.parameters[change.parameter];
  const raw = change.kind === 'set_parameter' ? change.value : from + change.by;
  const to = clamp(raw, definition.min, definition.max);
  if (Math.abs(to - from) < 1e-9) return [`${institution.label}: ${definition.label} bleibt bei ${format(from)} ${definition.unit}`];
  institution.parameters[change.parameter] = to;
  institution.ramps[change.parameter] = { from: institution.effective[change.parameter], to, startRound: world.meta.round };
  const record: InstitutionChange = { round: world.meta.round, parameter: change.parameter, from, to, sourceLogId: logId };
  institution.history.push(record);
  return [`${institution.label}: ${definition.label} ${format(from)} → ${format(to)} ${definition.unit}`];
}

/** Records an actor's decision that is not itself an act (e.g., leaving the coalition). */
export function logDecision(world: World, entry: Omit<Extract<LogEntry, { kind: 'decision' }>, 'id' | 'round' | 'kind'>): World {
  const next = structuredClone(world);
  next.log.push({ ...entry, id: `decision:${next.meta.round}:${next.log.length}`, round: next.meta.round, kind: 'decision' });
  return next;
}

export function setAssumption(world: World, id: string, option: string): World {
  const assumption = world.assumptions[id];
  if (!assumption || !assumption.options.some(candidate => candidate.id === option)) return world;
  const next = structuredClone(world);
  next.assumptions[id].current = option;
  return next;
}

// ------------------------------------------------------------------
// Monthly step
// ------------------------------------------------------------------

export class InvariantViolation extends Error {}

export function checkInvariants(world: World): void {
  for (const [id, value] of Object.entries(world.variables)) {
    const definition = definitionFor(world, id);
    if (!definition) throw new InvariantViolation(`variable without definition: ${id}`);
    if (!Number.isFinite(value)) throw new InvariantViolation(`non-finite value: ${id}`);
    if (value < definition.min - 1e-9 || value > definition.max + 1e-9) throw new InvariantViolation(`${id} out of bounds: ${value}`);
  }
  const pollSum = partyIds(world).reduce((sum, party) => sum + world.variables[`poll.${party}`], 0);
  if (Math.abs(pollSum - 100) > 0.01) throw new InvariantViolation(`polls sum to ${pollSum}`);
}

export interface StepOptions { recordHistory?: boolean }

/** Advances the world by one month: runs every mechanic in phase order. */
export function stepWorld(world: World, options: StepOptions = {}): World {
  // History, trace and log only grow; copy them shallowly instead of deep-cloning.
  const { history, trace: previousTrace, log, ...rest } = world;
  const next: World = { ...structuredClone(rest), history, trace: previousTrace, log: [...log] };
  next.meta.round += 1;
  const trace: Record<string, MetricExplanation> = {};
  for (const mechanic of CORE_MECHANICS) runMechanic(next, mechanic, trace);
  checkInvariants(next);
  if (options.recordHistory !== false) {
    for (const id of headlineVariables(next)) next.history[id] = [...(next.history[id] ?? []), next.variables[id]];
    next.trace = [...next.trace, { round: next.meta.round, metrics: trace }].slice(-12);
  }
  return next;
}

/** A light copy for what-if runs: no log, trace or history to clone. */
export function forkForForecast(world: World): World {
  return { ...world, log: [], trace: [], history: {} };
}

export type ReplayEntry =
  | { kind: 'acts'; round: number; actor: Party; acts: ActorAct[]; source: { id: string; title: string } }
  | { kind: 'step' }
  | { kind: 'assumption'; id: string; option: string };

/** Rebuilds a world from its start and an ordered list of inputs. */
export function replay(initial: World, entries: ReplayEntry[]): World {
  let world = initial;
  for (const entry of entries) {
    if (entry.kind === 'step') world = stepWorld(world);
    else if (entry.kind === 'assumption') world = setAssumption(world, entry.id, entry.option);
    else world = applyActs(world, entry.actor, entry.acts, entry.source).world;
  }
  return world;
}

export { MODEL };
