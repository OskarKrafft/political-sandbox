/**
 * Pure model functions shared by mechanics, calibration, forecasts and
 * explanations. They read state through a getter so the mechanic context can
 * enforce declared reads.
 */

import type { Actor, MediaChannel, Narrative, NarrativeFrame, RedLine, VariableDefinition, World } from '@/lib/types/world';
import type { Party } from '@/lib/types/enums';
import { wantedShift } from './experience';
import { MODEL } from './constants';
import { model } from './settings';
import { problemUnits } from './housing';
import { clamp, decayFactor, normalise } from './math';
import { pocketbookWeight } from './situation';

export type Getter = (id: string) => number;

/** Finds a variable's definition: exact id first, then the longest matching family ('prefix.*'). */
const definitionCache = new WeakMap<object, Map<string, VariableDefinition | undefined>>();

export function definitionFor(world: World, id: string): VariableDefinition | undefined {
  let cache = definitionCache.get(world.variableDefinitions);
  if (!cache) { cache = new Map(); definitionCache.set(world.variableDefinitions, cache); }
  if (cache.has(id)) return cache.get(id);
  const found = findDefinition(world, id);
  cache.set(id, found);
  return found;
}

function findDefinition(world: World, id: string): VariableDefinition | undefined {
  const exact = world.variableDefinitions[id];
  if (exact) return exact;
  let best: VariableDefinition | undefined;
  let bestLength = -1;
  for (const [key, definition] of Object.entries(world.variableDefinitions)) {
    if (key.endsWith('.*') && id.startsWith(key.slice(0, -1)) && key.length > bestLength) {
      best = definition;
      bestLength = key.length;
    }
  }
  return best;
}

const issueCache = new WeakMap<object, string[]>();
export const issueIds = (world: World): string[] => {
  let ids = issueCache.get(world.issues);
  if (!ids) { ids = Object.keys(world.issues); issueCache.set(world.issues, ids); }
  return ids;
};
export const actorsOfKind = (world: World, kind: Actor['kind']): Actor[] =>
  Object.values(world.actors).filter(actor => actor.kind === kind);
export const partyIds = (world: World): Party[] => actorsOfKind(world, 'party').map(actor => actor.id as Party);
export const wingsOf = (world: World, party: Party): Actor[] =>
  actorsOfKind(world, 'wing').filter(actor => actor.party === party);

/** Share of responsibility a party bears for an issue (0 for opposition parties). */
export function issueResponsibility(world: World, party: Party, issue: string): number {
  const governing = world.meta.governingParties;
  if (!governing.includes(party)) return 0;
  if (governing.length === 1) return 1;
  const holder = world.meta.ministries[world.issues[issue].ministry];
  if (holder && governing.includes(holder)) {
    return holder === party ? model(world).ministryResponsibility : (1 - model(world).ministryResponsibility) / (governing.length - 1);
  }
  return overallResponsibility(world, party);
}

/** Share of responsibility for the government's overall record. */
export function overallResponsibility(world: World, party: Party): number {
  const governing = world.meta.governingParties;
  if (!governing.includes(party)) return 0;
  if (governing.length === 1) return 1;
  return party === world.meta.chancellorParty ? 0.6 : 0.4 / (governing.length - 1);
}

/**
 * Which way a party's own line on an issue (its ideal) leans from the
 * government's course (`policy.<issue>`): 'up' towards the issue's high pole,
 * 'down' towards its low pole; null within a twentieth of the course, or where
 * the world knows neither. The goal suggestions and the budget's drafts read it.
 */
export function courseLean(world: Pick<World, 'actors' | 'variables'>, party: string | null | undefined, issue: string): 'up' | 'down' | null {
  const ideal = party ? world.actors[party]?.preferences?.ideal[issue] : undefined;
  const course = world.variables[`policy.${issue}`];
  if (ideal === undefined || course === undefined || Math.abs(ideal - course) < 0.05) return null;
  return ideal > course ? 'up' : 'down';
}

const CHANNEL_WEIGHTS: Record<MediaChannel, Record<string, number>> = {
  press: {},
  tv: { oer: 1.3, bild: 1.1, social: 0.8, faz: 0.8, taz: 0.8 },
  social: { social: 2, oer: 0.5, bild: 0.6, faz: 0.4, taz: 0.5 },
  party: { oer: 0.7, bild: 0.7, social: 0.7, faz: 0.7, taz: 0.7 },
};

const coverage = (outlet: Actor, frame: NarrativeFrame): number =>
  frame === 'conflict' || frame === 'crisis' ? 1 + (outlet.traits.engagement ?? 0) : 1;

const channelWeight = (channel: MediaChannel, outlet: string): number => CHANNEL_WEIGHTS[channel][outlet] ?? 1;

/**
 * How far an outlet agrees with a story's stance, −1 to 1. By where it ends:
 * 1 at the outlet's ideal, −1 half the scale away. A story about a change
 * (`from`) is also judged by its direction, +1 for a step straight toward the
 * outlet's ideal, −1 for a step straight away from it; an outlet's editorial
 * line (`traits.editorialLine`, 0–1) is the weight of the direction. A paper
 * with a line welcomes a step its way even when the step ends far from its
 * ideal, and criticises a step the other way even when it ends close by
 * (G55, December 22, 2026: at the low tax level of 2025, BILD and the FAZ
 * welcomed a wealth tax because its end point lay near their ideals). A
 * broadcaster bound to balance has no line and judges only the end point.
 */
export function outletAgreement(outlet: Actor, narrative: Pick<Narrative, 'issue' | 'stance' | 'from'>): number {
  if (!narrative.issue || narrative.stance === null) return 0;
  return agreementFrom(outlet.preferences.ideal[narrative.issue] ?? 0.5, clamp(outlet.traits.editorialLine ?? 0, 0, 1), narrative.stance, narrative.from);
}

/** Agreement with a stance from an ideal on its issue and a line (the weight of a change's direction against its end point). */
function agreementFrom(ideal: number, line: number, stance: number, from: number | null | undefined): number {
  const end = 1 - 2 * Math.abs(ideal - stance);
  const step = typeof from === 'number' ? Math.abs(stance - from) : 0;
  if (!line || step < 1e-6) return end;
  const direction = (Math.abs(ideal - from!) - Math.abs(ideal - stance)) / step;
  return line * direction + (1 - line) * end;
}

/** How an outlet covers a story, −1 (hostile) to 1 (favourable) towards its subject. */
export function outletTone(outlet: Actor, narrative: Pick<Narrative, 'issue' | 'stance' | 'frame' | 'from' | 'toneRule'>): number {
  return toneFrom(outletAgreement(outlet, narrative), outlet.traits, narrative);
}

/** The tone towards a story's subject that an agreement with its stance gives, in an outlet's register (engagement, scepticism, candour). */
function toneFrom(agreement: number, traits: Actor['traits'], narrative: Pick<Narrative, 'frame' | 'toneRule'>): number {
  if (narrative.toneRule) return clamp(narrative.toneRule.base + narrative.toneRule.perAgreement * agreement, -1, 1);
  const engagement = traits.engagement ?? 0;
  switch (narrative.frame) {
    case 'profile':
    case 'mobilisation': return clamp(agreement, -1, 1);
    case 'promise': return clamp(agreement - 0.3 * (traits.skepticism ?? 0), -1, 1);
    case 'achievement': return clamp(0.8 * agreement + 0.2, -1, 1);
    case 'conflict': return clamp(-0.3 - 0.2 * engagement + 0.3 * agreement, -1, 1);
    case 'unity': return clamp(0.15 + 0.1 * (1 - engagement), -1, 1);
    case 'accountability': return clamp(traits.candour ?? 0, -1, 1);
    case 'listening': return clamp(0.1 + 0.1 * agreement, -1, 1);
    case 'crisis': return -0.6;
  }
}

/**
 * How a voter segment reads a story on a platform without a newsroom
 * (December 22, 2026, G55): by its own ideal, judging a change by its
 * direction as much as a paper with a line does (the thermostatic public
 * tells whether policy has gone "too far" or "not far enough" for it, Soroka
 * & Wlezien 2009), in the platform's register (engagement, scepticism,
 * candour).
 */
export const USER_LINE = 0.7;

/** A segment's agreement with a story's stance, by its own ideal and the users' line. */
export function segmentAgreement(segment: Actor, narrative: Pick<Narrative, 'issue' | 'stance' | 'from'>): number {
  if (!narrative.issue || narrative.stance === null) return 0;
  return agreementFrom(segment.preferences.ideal[narrative.issue] ?? 0.5, USER_LINE, narrative.stance, narrative.from);
}

/** A segment's tone towards a story's subject on a platform: its own agreement in the platform's register. */
export function segmentReading(outlet: Actor, segment: Actor, narrative: Pick<Narrative, 'issue' | 'stance' | 'frame' | 'from' | 'toneRule'>): number {
  return toneFrom(segmentAgreement(segment, narrative), outlet.traits, narrative);
}

/**
 * How far a platform shows each segment its own side's reaction instead of
 * the users' common mood, 0–1: the outlet's trait `echo` times the player's
 * assumption `social_echo`. 0 without either (older saves, outlets with a
 * newsroom). A platform with an echo has no newsroom and so no ceiling on its
 * tone (`toneCeiling`), which is why a segment's own reading needs none.
 */
export function echoOf(world: Pick<World, 'assumptions'>, outlet: Actor): number {
  const trait = clamp(outlet.traits.echo ?? 0, 0, 1);
  const assumption = world.assumptions?.social_echo;
  if (!trait || !assumption) return 0;
  const option = assumption.options.find(candidate => candidate.id === assumption.current) ?? assumption.options.find(candidate => candidate.id === assumption.defaultOption);
  return trait * clamp(option?.value ?? 0, 0, 1);
}

export interface Exposure {
  /** Media attention per issue reaching this segment. */
  issues: Record<string, number>;
  /** Experienced tone per subject ('government' or party id). */
  tone: Record<string, number>;
  /** Experienced tone per subject and issue (for competence). */
  issueTone: Record<string, number>;
}

/**
 * Who holds the boards of outlets that rules govern (L7): the state and party
 * members are sent by the Land governments, so each party holds the share of
 * the Bundesrat's weight its Land governments have (a coalition's Land split
 * evenly). A stand-in for the boards' actual composition.
 */
export function boardShares(world: World): Record<string, number> {
  const shares: Record<string, number> = {};
  const lands = actorsOfKind(world, 'land_government').filter(land => (land.government ?? []).length > 0);
  const total = lands.reduce((sum, land) => sum + land.weight, 0) || 1;
  for (const land of lands) for (const party of land.government ?? []) shares[party] = (shares[party] ?? 0) + land.weight / total / land.government!.length;
  return shares;
}

/** Outlets whose reach and independence a rule sets (written by the `broadcasting` mechanic; absent otherwise). */
export function outletConditions(world: World): Record<string, { reach: number; capture: number }> {
  const conditions: Record<string, { reach: number; capture: number }> = {};
  for (const outlet of actorsOfKind(world, 'media_outlet')) {
    const reach = world.variables[`media.reach.${outlet.id}`];
    const capture = world.variables[`media.capture.${outlet.id}`];
    if (reach !== undefined || capture !== undefined) conditions[outlet.id] = { reach: reach ?? 1, capture: capture ?? 0 };
  }
  return conditions;
}

/** A segment's media diet with the reach rules give outlets: what an outlet loses goes to the others the segment uses, in proportion. */
export function effectiveDiet(diet: Record<string, number>, conditions: Record<string, { reach: number }>): Record<string, number> {
  if (!Object.keys(conditions).length) return diet;
  const total = Object.values(diet).reduce((sum, share) => sum + share, 0);
  const scaled = Object.fromEntries(Object.entries(diet).map(([outlet, share]) => [outlet, share * (conditions[outlet]?.reach ?? 1)]));
  const after = Object.values(scaled).reduce((sum, share) => sum + share, 0);
  return after > 1e-12 ? Object.fromEntries(Object.entries(scaled).map(([outlet, share]) => [outlet, share * total / after])) : diet;
}

export function segmentExposure(world: World, segment: Actor): Exposure {
  const exposure: Exposure = { issues: {}, tone: {}, issueTone: {} };
  const conditions = outletConditions(world);
  const diet = effectiveDiet(segment.mediaDiet ?? {}, conditions);
  // A captured outlet tilts its stories towards the parties that hold its boards (L7).
  const captured = Object.values(conditions).some(entry => entry.capture > 0);
  const owners = captured ? boardShares(world) : {};
  const favour = (subject: string) => subject === 'government' ? world.meta.governingParties.reduce((sum, party) => sum + (owners[party] ?? 0), 0) : owners[subject] ?? 0;
  const lean = model(world).broadcasting.captureTone;
  // A platform shows each segment mostly its own side's reaction (`echoOf`): the users' common mood in the story's tone, the rest its own reading.
  const echoes = Object.fromEntries(Object.keys(diet).map(outletId => [outletId, world.actors[outletId] ? echoOf(world, world.actors[outletId]) : 0]));
  for (const narrative of world.narratives) {
    let reach = 0;
    let tone = 0;
    const tilt = captured ? favour(narrative.subject) : 0;
    for (const [outletId, share] of Object.entries(diet)) {
      const outlet = world.actors[outletId];
      if (!outlet) continue;
      const weight = share * channelWeight(narrative.channel, outletId) * coverage(outlet, narrative.frame);
      reach += weight;
      const capture = conditions[outletId]?.capture ?? 0;
      const echo = echoes[outletId];
      const shared = narrative.tones[outletId] ?? 0;
      const seen = echo > 0 && narrative.issue && narrative.stance !== null ? (1 - echo) * shared + echo * segmentReading(outlet, segment, narrative) : shared;
      tone += weight * (capture > 0 ? clamp(seen + capture * lean * tilt, -1, 1) : seen);
    }
    if (narrative.issue) exposure.issues[narrative.issue] = (exposure.issues[narrative.issue] ?? 0) + narrative.intensity * reach;
    exposure.tone[narrative.subject] = (exposure.tone[narrative.subject] ?? 0) + narrative.intensity * tone;
    if (narrative.issue) {
      const key = `${narrative.subject}:${narrative.issue}`;
      exposure.issueTone[key] = (exposure.issueTone[key] ?? 0) + narrative.intensity * tone;
    }
  }
  return exposure;
}

/** Whether voters weigh an issue only as far as it is on the agenda: one the Game Master opened, or one a scenario opened after its calibration. */
export const onAgenda = (world: World, issue: string): boolean => world.issues[issue]?.provenance === 'generated' || world.issues[issue]?.attention === 'agenda';

/** How much of their attention voters give an issue: all for the world's own, what the agenda gave a new one (M4, `grown-issues.ts`). */
export function attentionOf(world: World, get: Getter, issue: string): number {
  return onAgenda(world, issue) ? get(`attention.${issue}`) : 1;
}

/** Salience weights of a segment (sum to 1): base interest × problem pressure × media attention (× the agenda's attention for a new issue). */
export function segmentSalience(world: World, get: Getter, segment: Actor, exposure: Exposure): Record<string, number> {
  const issues = issueIds(world);
  const raw: Record<string, number> = {};
  for (const issue of issues) {
    raw[issue] = (segment.preferences.salience[issue] ?? 0)
      * (model(world).salienceProblemBase + get(`problem.${issue}`))
      * (1 + model(world).salienceMediaBoost * (exposure.issues[issue] ?? 0))
      * attentionOf(world, get, issue);
  }
  return normalise(raw, issues);
}

/**
 * How far the player's stance is from the partner's, weighted by what a wing
 * cares about: the profile a wing misses in a coalition (the `party`
 * mechanic's term, measured against `reference.contrast.<wing>`).
 */
export function wingContrast(world: World, get: Getter, wing: Actor): number {
  const partner = world.meta.partner;
  if (!partner) return 0;
  const issues = issueIds(world);
  const total = issues.reduce((sum, issue) => sum + wing.preferences.salience[issue], 0);
  return issues.reduce((sum, issue) => sum + wing.preferences.salience[issue] / total * Math.abs(get(`stance.${world.meta.player}.${issue}`) - get(`stance.${partner}.${issue}`)), 0);
}

/** How far the player's stance is from the partner's ideals, by the partner's salience (the `coalition` mechanic's rivalry term). */
export function partnerContrast(world: World, get: Getter, actor: Actor): number {
  const issues = issueIds(world);
  const total = issues.reduce((sum, issue) => sum + actor.preferences.salience[issue], 0);
  return issues.reduce((sum, issue) => sum + actor.preferences.salience[issue] / total * Math.abs(get(`stance.${world.meta.player}.${issue}`) - actor.preferences.ideal[issue]), 0);
}

/**
 * Declared stance of a party: its platform pulled towards what it has
 * recently said. For governing parties the pull weakens with the distance
 * between message and government record (credibility gap).
 */
export function declaredStance(world: World, get: Getter, party: Party, issue: string): number {
  const platform = world.actors[party].preferences.ideal[issue];
  const profile = get(`profile.${party}.${issue}`);
  let strength = get(`profileStrength.${party}.${issue}`);
  if (world.meta.governingParties.includes(party)) {
    const gap = Math.abs(profile - get(`policy.${issue}`));
    strength *= Math.max(model(world).minimumCredibility, 1 - model(world).credibilityGap * gap);
  }
  return platform + strength * (profile - platform);
}

/** Perceived stance: declared stance blended with the government record the party is responsible for. */
export function perceivedStance(world: World, get: Getter, party: Party, issue: string): number {
  const accountability = model(world).accountability * issueResponsibility(world, party, issue);
  return clamp((1 - accountability) * declaredStance(world, get, party, issue) + accountability * get(`policy.${issue}`));
}

/** Governing-party tone a segment experiences about the government as a whole. */
export function governmentTone(world: World, exposure: Exposure): number {
  const parties = world.meta.governingParties;
  return (exposure.tone.government ?? 0) + 0.5 * parties.reduce((sum, party) => sum + (exposure.tone[party] ?? 0), 0);
}

export const memoryWeight = (age: number, halfLife: number = MODEL.memoryHalfLife): number => Math.pow(decayFactor(halfLife), Math.max(0, age));

export interface OpinionParams {
  months: number;
  costOfRuling: number;
  retrospective: number;
  /** How strongly voters punish norm-breaking (the `norm_punishment` assumption; 0 without it). */
  normPunishment?: number;
  /** How strongly voters hold broken promises against a party (the `promise_punishment` assumption; 0 without it). */
  promisePunishment?: number;
  /** How far voters credit the government with what its laws did (the `credit_for_results` assumption; 0 without it). */
  credit?: number;
}

/**
 * Whose laws act on each issue (G58, credit claiming): for every rule in force
 * that moves a problem, the party whose enacted bill set it last, weighted by
 * how much the rule moves the problem. Shares per issue; changes no bill made
 * (the start, a court, the Game Master) belong to no one.
 */
export function lawAuthors(world: World): Record<string, Record<string, number>> {
  const authorOf = new Map<string, string>();
  for (const proposal of world.proposals ?? []) if (proposal.status === 'enacted' && proposal.sourceLogId) authorOf.set(proposal.sourceLogId, proposal.author);
  const weights: Record<string, Record<string, number>> = {};
  const totals: Record<string, number> = {};
  for (const institution of Object.values(world.institutions)) {
    for (const effect of institution.problemEffects) {
      const { active, full } = problemUnits(world, institution, effect.parameter);
      const size = Math.abs(effect.perUnit * (active + model(world).record.announcedShare * (full - active)));
      if (size < 1e-12) continue;
      totals[effect.issue] = (totals[effect.issue] ?? 0) + size;
      const last = institution.history.findLast(entry => entry.parameter === effect.parameter);
      const author = last ? authorOf.get(last.sourceLogId) : undefined;
      if (author) (weights[effect.issue] ??= {})[author] = (weights[effect.issue]?.[author] ?? 0) + size;
    }
  }
  return Object.fromEntries(Object.entries(weights).map(([issue, byParty]) =>
    [issue, Object.fromEntries(Object.entries(byParty).map(([party, weight]) => [party, weight / totals[issue]]))]));
}

/** The record of an issue (G58): the relief the government's laws built up; 0 in saves from before it. */
const recordOf = (world: World, get: Getter, issue: string): number => world.variables[`record.${issue}`] === undefined ? 0 : get(`record.${issue}`);

/**
 * Wear of office as a logit: the honeymoon fades by `approvalAttrition` a
 * month at first, less and less as it ends, and levels off at attrition ×
 * `approvalHoneymoonMonths` (G58: linear wear kept growing and drowned out
 * what a government did).
 */
export function attritionAt(world: World, months: number): number {
  const m = model(world);
  return m.approvalAttrition * m.approvalHoneymoonMonths * (1 - Math.exp(-months / m.approvalHoneymoonMonths));
}

/** Logit components of a segment's approval of the government (without the calibration constant). */
export function approvalGroups(world: World, get: Getter, segment: Actor, salience: Record<string, number>, exposure: Exposure, months: number, pocketbook = 0, credit = 0, unity = 0): Record<string, number> {
  const groups: Record<string, number> = {};
  const shift = wantedShift(world, get, segment);
  let record = 0;
  let belief = 0;
  for (const issue of issueIds(world)) {
    const ideal = segment.preferences.ideal[issue];
    const base = get(`reference.policy.${issue}`);
    groups[`pos:${issue}`] = model(world).approvalPositionWeight * salience[issue] * ((ideal - base) ** 2 - (ideal - get(`policy.${issue}`)) ** 2);
    // What the group learnt from public building moves what it wants (experience.ts), told apart from the course itself.
    if (shift[issue]) belief += model(world).approvalPositionWeight * salience[issue] * 2 * shift[issue] * (get(`policy.${issue}`) - base);
    groups[`prob:${issue}`] = model(world).approvalProblemWeight * salience[issue] * (get(`reference.problem.${issue}`) - get(`problem.${issue}`));
    if (credit) record += salience[issue] * recordOf(world, get, issue);
  }
  groups.belief = belief;
  groups.media = model(world).approvalMediaWeight * governmentTone(world, exposure);
  groups.attrition = -attritionAt(world, months);
  // What the laws did against the problems, beyond the problems' level (which also moves with what no government steers).
  groups.record = model(world).record.approvalWeight * credit * record;
  // A coalition seen fighting loses standing, a united one gains (G58): stability against where the coalition began. Saves without the reference: none.
  groups.unity = unity && world.variables['coalition.stability'] !== undefined && world.variables['reference.coalition.stability'] !== undefined
    ? model(world).unity.approvalWeight * unity * (get('coalition.stability') - get('reference.coalition.stability')) / 100
    : 0;
  // Pocketbook: the change of the segment's own net household income (percent), weighted by the assumption's level
  // and the situation (tight budgets, losses, the cost of living, the coming election).
  if (pocketbook && segment.household) {
    const share = get(`incomeShare.${segment.id}`);
    groups.income = pocketbookWeight(world, segment, pocketbook, share, get).value * share / 100;
  }
  return groups;
}

/** A party as voters see it this month; computed once and shared across segments. */
export interface PartyView {
  stance: Record<string, number>;
  competence: Record<string, number>;
  mobilisation: number;
  governing: boolean;
  responsibility: number;
  /** The party's share of the record per issue: by the laws it authored and the ministry it runs. */
  record: Record<string, number>;
}

export function partyView(world: World, get: Getter, party: Party, authors: Record<string, Record<string, number>> = lawAuthors(world)): PartyView {
  const stance: Record<string, number> = {};
  const competence: Record<string, number> = {};
  const record: Record<string, number> = {};
  const governing = world.meta.governingParties.includes(party);
  for (const issue of issueIds(world)) {
    stance[issue] = get(`stance.${party}.${issue}`);
    competence[issue] = get(`competence.${party}.${issue}`);
    // The ministry answers for the issue; the party whose bill it is claims its share of the credit, in or out of government.
    const authored = authors[issue]?.[party] ?? 0;
    const claim = model(world).record.authorShare * authored + (1 - model(world).record.authorShare) * (governing ? issueResponsibility(world, party, issue) : 0);
    record[issue] = claim ? claim * recordOf(world, get, issue) : 0;
  }
  return {
    stance, competence, mobilisation: get(`mobilisation.${party}`),
    governing, responsibility: overallResponsibility(world, party), record,
  };
}

const keyCache = new Map<string, string>();
const groupKey = (prefix: string, issue: string): string => {
  const id = `${prefix}\u0000${issue}`;
  let key = keyCache.get(id);
  if (!key) { key = `${prefix}:${issue}`; keyCache.set(id, key); }
  return key;
};

/** Utility components of a party for a segment (without affinity and calibration intercept). */
export function partyUtilityGroups(
  world: World, get: Getter, segment: Actor, party: Party, salience: Record<string, number>,
  exposure: Exposure, segmentApproval: number, params: OpinionParams, view: PartyView = partyView(world, get, party),
): Record<string, number> {
  const groups: Record<string, number> = {};
  const shift = wantedShift(world, get, segment);
  let credited = 0;
  let belief = 0;
  for (const issue of issueIds(world)) {
    const ideal = segment.preferences.ideal[issue];
    groups[groupKey('prox', issue)] = -model(world).proximityWeight * salience[issue] * (ideal - view.stance[issue]) ** 2;
    if (shift[issue]) belief -= model(world).proximityWeight * salience[issue] * ((ideal + shift[issue] - view.stance[issue]) ** 2 - (ideal - view.stance[issue]) ** 2);
    groups[groupKey('comp', issue)] = model(world).competenceWeight * salience[issue] * (view.competence[issue] - 0.5);
    if (params.credit) credited += salience[issue] * view.record[issue];
  }
  groups.belief = belief;
  // Credit claiming (G58): the party that runs the ministry is credited most with what its laws did.
  groups.credit = model(world).record.partyWeight * (params.credit ?? 0) * credited;
  groups.retro = view.governing ? params.retrospective * view.responsibility * (segmentApproval - get(`reference.approval.${segment.id}`)) : 0;
  groups.ruling = view.governing ? -params.costOfRuling * params.months : 0;
  groups.media = model(world).partyMediaWeight * (exposure.tone[party] ?? 0);
  groups.mobil = model(world).mobilisationWeight * view.mobilisation * Math.max(0, segment.affinity?.[party] ?? 0);
  // Voters committed to democratic norms judge a party's record of changing the rules in its own favour themselves (L7).
  const record = world.variables[`norms.${party}`] === undefined ? 0 : get(`norms.${party}`);
  groups.norms = -model(world).norms.voterWeight * (params.normPunishment ?? 0) * (segment.traits.normCommitment ?? 0) * record;
  // Broken promises: held against the party by its own voters most (October 27).
  const broken = world.variables[`promises.${party}`] === undefined ? 0 : get(`promises.${party}`);
  const p = model(world).promises;
  groups.promises = -p.voterWeight * (params.promisePunishment ?? 0) * (p.othersShare + Math.max(0, segment.affinity?.[party] ?? 0)) * broken;
  return groups;
}

export const sumValues = (record: Record<string, number>): number => Object.values(record).reduce((sum, value) => sum + value, 0);

/** The value a red line is drawn on: the issue's government course, or the rule's parameter as enacted. */
export function redLineValue(world: World, line: RedLine, get: Getter = id => world.variables[id]): number | null {
  if (line.institution && line.parameter) return world.institutions[line.institution]?.parameters[line.parameter] ?? null;
  return line.issue ? get(`policy.${line.issue}`) : null;
}

export const beyondRedLine = (line: RedLine, value: number | null): boolean =>
  value !== null && (line.direction === 'above' ? value > line.threshold + 1e-9 : value < line.threshold - 1e-9);

