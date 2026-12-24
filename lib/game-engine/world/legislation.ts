/**
 * The legislative process (vision pillar 7; data model 2.4 and 3).
 *
 * A proposal names structural changes. Which procedure it needs follows from
 * the institutions it changes; at each stage the deciding actors judge the
 * change by their own preferences, red lines, coalition commitments and
 * memory, and the procedure's rule turns their votes into a result. Pure
 * functions over a world; the `legislation` mechanic applies the results.
 */

import { habituated, voterDemand } from './voters';
import { verbFor, withArticle } from './party-names';
import { clamp, deNumber } from './math';
import type { Party } from '@/lib/types/enums';
import type {
  Actor, RedLineJudgement, ActorId, ActorVote, DecisionRule, Institution, Procedure, ProcedureStage, Proposal, RedLine, ReviewRule, StageKind, StageRecord, Vote, World, WorldChange,
} from '@/lib/types/world';
import { model } from './settings';
import { fiscalImpact, revenueAmount, worldAssumptions, type FiscalImpact } from './fiscal';
import { campaignRecord, campaignStances, distributionImpact, type CampaignStance, type DistributionEntry } from './distribution';
import { organisationState, organisingStake } from './organisations';
import { actorsOfKind, beyondRedLine, issueIds, memoryWeight, partyIds, wingsOf, type Getter } from './model';
import { talkPressure } from './people-core';
import { seededHash } from './people-model';
import { anticipatedVoices, dissentAt, personName, voicePressure } from './persons';
import { firmnessWords, numbers } from '@/lib/text/model-numbers';
import { agreementBandNow, fiscalDisciplineNow, formatFactors, judgementFor, recentCrisis, redLineFirmness, taxIncreaseLimitNow, type Situational } from './situation';
import { courtAlignment, courtCaptured, powerJudgement, touchesPower, type PowerJudgement } from './power';

/** The player's party's display name (Level 5: any party). */
const ownName = (world: Pick<World, 'meta' | 'actors'>): string => world.actors[world.meta.player]?.displayName ?? world.meta.player;

/** Reads go through a getter so that the legislation mechanic's declared reads are enforced. */
const direct = (world: World): Getter => id => {
  const value = world.variables[id];
  if (value === undefined) throw new Error(`unknown variable ${id}`);
  return value;
};

/** How hard a stage's rule is to clear; a package takes the harder rule of each stage. */
const RULE_RANK: Record<DecisionRule, number> = {
  formal: 0, majority_cast: 1, objection: 1, absolute_majority: 2, consent: 2, two_thirds_members: 3, two_thirds_votes: 3, unanimity: 4, ratification: 5, judicial_review: 6, suspensive: 0, initiative: 1, qualified_majority: 3,
};
/** Where a stage kind sits in a combined procedure. */
const STAGE_ORDER: StageKind[] = ['coalition', 'cabinet', 'commission', 'european_parliament', 'council', 'member_states', 'bundestag', 'body', 'bundesrat', 'party_conference', 'court'];

export const BUNDESRAT_ABSOLUTE = (total: number) => Math.floor(total / 2) + 1;

/** Coalition commitments: how far the agreement legitimises a loss (same scale as the coalition mechanic). */
const LEGITIMACY = {
  author: { high: 0.4, medium: 0.7, low: 0.9 },
  decider: { high: 1.4, medium: 1.2, low: 1 },
} as const;

export interface ChangeImpact {
  /** Change of the government course per issue once enacted. */
  course: Record<string, number>;
  /** Parameter changes as they would be enacted (from → to). */
  parameters: { institution: string; parameter: string; from: number; to: number }[];
}

/** What the changes would do to the government course, measured from the enacted rules. */
export function changeImpact(world: World, changes: WorldChange[]): ChangeImpact {
  const course: Record<string, number> = {};
  const parameters: ChangeImpact['parameters'] = [];
  const pending: Record<string, number> = {};
  for (const change of changes) {
    const institution = world.institutions[change.institution];
    const definition = institution?.parameterDefinitions[change.parameter];
    if (!institution || !definition) continue;
    const key = `${change.institution}.${change.parameter}`;
    const from = pending[key] ?? institution.parameters[change.parameter];
    const raw = change.kind === 'set_parameter' ? change.value : from + change.by;
    const to = Math.min(definition.max, Math.max(definition.min, raw));
    pending[key] = to;
    parameters.push({ institution: change.institution, parameter: change.parameter, from, to });
    for (const effect of institution.positionEffects) {
      if (effect.parameter === change.parameter) course[effect.issue] = (course[effect.issue] ?? 0) + effect.perUnit * (to - from);
    }
  }
  return { course, parameters };
}

/**
 * A message about a change (a bill's announcement, an opposition motion): the
 * issue it moves most, where the course would end and where it starts. The
 * papers read its direction as well as its end point (`Narrative.from`, G55).
 * Null for a change that moves no course.
 */
export function courseMessage(world: World, changes: WorldChange[]): { issue: string; stance: number; from: number } | null {
  const top = Object.entries(changeImpact(world, changes).course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  const from = top ? world.variables[`policy.${top[0]}`] : undefined;
  if (!top || Math.abs(top[1]) <= 1e-6 || from === undefined) return null;
  return { issue: top[0], stance: clamp(from + top[1]), from };
}

/** Change in an actor's policy utility (salience-weighted squared distance) if the impact were enacted. */
export function policyGain(world: World, actor: Actor, impact: ChangeImpact, get: Getter = direct(world)): number {
  const issues = issueIds(world);
  const total = issues.reduce((sum, issue) => sum + (actor.preferences.salience[issue] ?? 0), 0) || 1;
  let gain = 0;
  for (const [issue, delta] of Object.entries(impact.course)) {
    if (actor.preferences.ideal[issue] === undefined) continue;
    const ideal = habituated(world, actor, issue, actor.preferences.ideal[issue]);
    const weight = (actor.preferences.salience[issue] ?? 0) / total;
    const current = get(`policy.${issue}`);
    gain += weight * ((ideal - current) ** 2 - (ideal - Math.min(1, Math.max(0, current + delta))) ** 2);
  }
  return gain;
}

/** A red line the change would cross (moving towards it and ending beyond it). */
export function crossedRedLine(world: World, actor: Actor, impact: ChangeImpact, get: Getter = direct(world)): RedLine | null {
  return crossedRedLines(world, actor, impact, get)[0] ?? null;
}

/** Every red line the change would cross. */
export function crossedRedLines(world: World, actor: Actor, impact: ChangeImpact, get: Getter = direct(world)): RedLine[] {
  const crossed: RedLine[] = [];
  for (const line of actor.redLines ?? []) {
    if (line.institution && line.parameter) {
      const change = [...impact.parameters].reverse().find(entry => entry.institution === line.institution && entry.parameter === line.parameter);
      if (!change || Math.abs(change.to - change.from) < 1e-9) continue;
      const towards = line.direction === 'above' ? change.to > change.from : change.to < change.from;
      if (towards && beyondRedLine(line, change.to)) crossed.push(line);
      continue;
    }
    if (!line.issue) continue;
    const delta = impact.course[line.issue] ?? 0;
    if (Math.abs(delta) < 1e-9) continue;
    const after = get(`policy.${line.issue}`) + delta;
    if (line.direction === 'above' && delta > 0 && after > line.threshold) crossed.push(line);
    if (line.direction === 'below' && delta < 0 && after < line.threshold) crossed.push(line);
  }
  return crossed;
}

/**
 * A tax increase beyond what the party accepts in a single bill (trait
 * `taxIncreaseLimitPct`, percent of GDP of additional revenue at all levels):
 * the fiscal side of a red line such as "no tax increases".
 */
export function taxLimitCrossed(world: World, actor: Actor, impact: ChangeImpact, get: Getter = direct(world)): string | null {
  return taxLimitExcess(world, actor, impact, get)?.reason ?? null;
}

/** The tax increase beyond the party's tolerance: the reason and how far beyond (revenue ÷ tolerated). */
export function taxLimitExcess(world: World, actor: Actor, impact: ChangeImpact, get: Getter = direct(world)): { reason: string; overshoot: number } | null {
  if (!world.fiscal || !impact.parameters.length) return null;
  const limit = taxIncreaseLimitNow(world, actor, get);
  if (!limit) return null;
  // Revenue from higher taxes at all levels; better enforcement of existing law does not count.
  const assumption = worldAssumptions(world);
  const changed: Record<string, Record<string, number>> = {};
  for (const change of impact.parameters) {
    changed[change.institution] = { ...(changed[change.institution] ?? world.institutions[change.institution].parameters), [change.parameter]: change.to };
  }
  let revenue = 0;
  for (const [id, after] of Object.entries(changed)) {
    const institution = world.institutions[id];
    for (const effect of institution.revenues ?? []) {
      if (effect.enforcement) continue;
      revenue += revenueAmount(institution, effect, after, assumption) - revenueAmount(institution, effect, institution.parameters, assumption);
    }
  }
  const tolerated = limit.value / 100 * get('macro.gdp');
  if (revenue <= tolerated + 1e-9) return null;
  // The situation that set the tolerance is part of the reason (owner's rule: transparent where it shapes play).
  const situation = limit.factors.length ? ` ${numbers(formatFactors(limit.factors))}` : '';
  return {
    reason: `Rote Linie: keine Steuererhöhung dieser Größenordnung (${fmtBn(revenue)} pro Jahr, toleriert ${fmtBn(tolerated)}${situation})`,
    overshoot: tolerated > 0 ? revenue / tolerated : Infinity,
  };
}

/** A red line a bill crosses, with what crossing it costs the party now. */
export interface LineCrossing {
  label: string;
  /** "Rote Linie: …" with the firmness if the situation moved it. */
  reason: string;
  firmness: Situational;
  /** Decision units: the red line's cost × firmness (× overshoot for the tax limit). */
  cost: number;
}

/** " · wackelt (Festigkeit 0,6: Krise ×0,8 …)": words first, the model's numbers on tap (text/model-numbers). */
const firmnessNote = (firmness: Situational) =>
  firmness.factors.length ? ` · ${firmnessWords(firmness.value)} ${numbers(`Festigkeit ${deNumber(firmness.value, 2)}: ${formatFactors(firmness.factors)}`)}` : '';

/**
 * The red lines a bill crosses (on issues, on rules and the limit on tax
 * increases) and what crossing each costs the party now. Red lines are firm,
 * not absolute: the situation moves their firmness (situation.ts), and a bill
 * passes a line only if what the party gains outweighs it.
 */
export function lineCrossings(world: World, actor: Actor, impact: ChangeImpact, get: Getter = direct(world), judgements?: RedLineJudgement[]): LineCrossing[] {
  const cost = model(world).situation.redLineCost;
  const crossings: LineCrossing[] = crossedRedLines(world, actor, impact, get).map(line => {
    const firmness = redLineFirmness(world, line, get, false, judgementFor(judgements, actor.id, line.label));
    return { label: line.label, reason: `Rote Linie: ${line.label}${firmnessNote(firmness)}`, firmness, cost: cost * firmness.value };
  });
  const tax = taxLimitExcess(world, actor, impact, get);
  if (tax) {
    const firmness = redLineFirmness(world, null, get, false, judgementFor(judgements, actor.id, TAX_LIMIT_LINE));
    crossings.push({
      label: TAX_LIMIT_LINE, reason: `${tax.reason}${firmnessNote(firmness)}`, firmness,
      cost: cost * firmness.value * Math.min(model(world).situation.taxOvershootCap, tax.overshoot),
    });
  }
  return crossings;
}

/** The label of the limit on tax increases as a red line (the Game Master judges it under this name). */
export const TAX_LIMIT_LINE = 'keine größeren Steuererhöhungen';

/** "trägt die rote Linie „…“ dennoch mit (Festigkeit 0,4 …)" for a party that accepts crossing it. */
const acceptedLines = (crossings: LineCrossing[]) =>
  crossings.length ? `überschreitet ${crossings.length === 1 ? 'ihre rote Linie' : 'ihre roten Linien'} ${crossings.map(entry => `„${entry.label}“`).join(', ')}, trägt es aber mit${crossings.map(entry => firmnessNote(entry.firmness)).find(Boolean) ?? ''}` : '';

/** Stages keyed by kind and occurrence ("member_states#1" is the second member-state stage). */
function keyedStages(procedure: Procedure): { key: string; stage: ProcedureStage }[] {
  const seen: Record<string, number> = {};
  return procedure.stages.map(stage => {
    const n = seen[stage.kind] ?? 0;
    seen[stage.kind] = n + 1;
    return { key: `${stage.kind}#${n}`, stage };
  });
}

/** Whether procedure `a` already contains everything `b` requires: each of b's stages, at least as hard and as long. */
function covers(a: Procedure, b: Procedure): boolean {
  const own = new Map(keyedStages(a).map(entry => [entry.key, entry.stage]));
  return keyedStages(b).every(({ key, stage }) => {
    const match = own.get(key);
    return !!match && RULE_RANK[match.rule] >= RULE_RANK[stage.rule] && match.months >= stage.months;
  });
}

/**
 * The procedure a package of changes needs when its institutions require
 * different procedures: every authority keeps its say. Procedures another one
 * already contains drop out (a federal law inside a consent law); the rest are
 * combined stage by stage, each stage taking the harder rule and the longer
 * duration, stages only one of them has (a party conference) added in their
 * place. A party statute bundled with a federal law therefore needs the
 * coalition, cabinet, Bundestag, Bundesrat and the party conference (review R1,
 * October 2026); an annual budget with an emergency needs the budget law's
 * months and the emergency's absolute majority.
 */
export function composeProcedures(procedures: Procedure[]): Procedure | null {
  const distinct = [...new Map(procedures.map(procedure => [procedure.id, procedure])).values()];
  const kept = distinct.filter(procedure => !distinct.some(other => other.id !== procedure.id && covers(other, procedure) && (!covers(procedure, other) || other.id < procedure.id)));
  if (kept.length <= 1) return kept[0] ?? null;
  const months = (procedure: Procedure) => procedure.stages.reduce((sum, stage) => sum + stage.months, 0);
  const [primary, ...others] = [...kept].sort((a, b) => months(b) - months(a) || a.id.localeCompare(b.id));
  const merged = keyedStages(primary).map(entry => ({ ...entry, stage: { ...entry.stage } }));
  for (const other of others) {
    for (const { key, stage } of keyedStages(other)) {
      const match = merged.find(entry => entry.key === key);
      if (match) {
        const harder = RULE_RANK[stage.rule] > RULE_RANK[match.stage.rule];
        match.stage = { ...match.stage, rule: harder ? stage.rule : match.stage.rule, label: harder ? stage.label : match.stage.label, months: Math.max(match.stage.months, stage.months) };
        continue;
      }
      const rank = STAGE_ORDER.indexOf(stage.kind);
      const after = merged.reduce((position, entry, index) => STAGE_ORDER.indexOf(entry.stage.kind) <= rank ? index + 1 : position, 0);
      merged.splice(after, 0, { key, stage: { ...stage } });
    }
  }
  return {
    id: [primary, ...others].map(procedure => procedure.id).sort().join('+'),
    label: `${primary.label} mit ${others.map(procedure => procedure.addendum ?? procedure.label).join(' und ')}`,
    legalBasis: [primary, ...others].map(procedure => procedure.legalBasis).join('; '),
    stages: merged.map(entry => entry.stage),
  };
}

/** The procedure a set of changes needs: the one its institutions require, or their combination, with the stages rules in force add. */
export function procedureFor(world: World, changes: WorldChange[]): Procedure | null {
  const procedures = world.procedures ?? {};
  const required = changes.flatMap(change => {
    const id = world.institutions[change.institution]?.amendment;
    return id && procedures[id] ? [procedures[id]] : [];
  });
  const composed = composeProcedures(required);
  const procedure = composed ? withBodyStages(world, withProcedureRules(world, composed)) : null;
  // A combination introduced before is known to the world by its id.
  return procedure && procedures[procedure.id] ? procedures[procedure.id] : procedure;
}

/** The procedures that make most laws, as the rules in force shape them today (Level 5): for the player's view of the rules. */
export function proceduresToday(world: World, ids: string[] = ['federal_law', 'consent_law', 'constitutional_amendment']): { base: Procedure; today: Procedure }[] {
  return ids.flatMap(id => {
    const base = world.procedures?.[id];
    return base ? [{ base, today: withBodyStages(world, withProcedureRules(world, base)) }] : [];
  });
}

/**
 * The procedures a (combined) procedure is made of, without the variants rules
 * in force shape and the stages bodies add ("federal_law+party_statute~bundesrat_role.objection=0@gen_council"
 * → federal_law, party_statute).
 */
export const procedureParts = (id: string): string[] => id.split('@')[0].split('~')[0].split('+');

/** Whether a rule shaping procedures stands away from its reference value (the state of 2025, or when it was grown). */
const shapes = (institution: Institution, parameter: string): boolean => {
  const definition = institution.parameterDefinitions[parameter];
  return !!definition && Math.abs((institution.parameters[parameter] ?? definition.reference) - definition.reference) > 1e-9;
};

/**
 * The procedure as the rules in force shape it (Level 5, owner October 27:
 * procedures are institutions too): a rule's gate drops a stage or turns it
 * into its fallback rule (the Bundesrat's objection abolished, consent laws
 * turned into objection laws), a share sets a qualified majority (Art. 79
 * Abs. 2 GG). Only rules away from their reference shape a procedure, and the
 * shaped variant carries them in its id, so that a bill introduced under the
 * old rules keeps them to the end.
 */
export function withProcedureRules(world: Pick<World, 'institutions'>, procedure: Procedure): Procedure {
  let stages = procedure.stages.map(stage => ({ ...stage }));
  const tags: string[] = [];
  const institutions = Object.values(world.institutions).filter(institution => institution.procedureRules?.length).sort((a, b) => a.id.localeCompare(b.id));
  for (const institution of institutions) {
    for (const rule of institution.procedureRules!) {
      if (!shapes(institution, rule.parameter)) continue;
      const value = institution.parameters[rule.parameter];
      const governed = stages.some(stage => rule.stages.includes(stage.rule));
      if (!governed) continue;
      if (rule.effect === 'share') {
        const words = shareWords(value);
        stages = stages.map(stage => rule.stages.includes(stage.rule)
          ? { ...stage, share: value, label: stage.kind === 'bundestag' ? `Bundestag (${words} der Mitglieder)` : stage.kind === 'bundesrat' ? `Bundesrat (${words} der Stimmen)` : stage.label }
          : stage);
      } else if (value < 0.5) {
        stages = rule.fallback
          ? stages.map(stage => rule.stages.includes(stage.rule) ? { ...stage, rule: rule.fallback!, label: stage.kind === 'bundesrat' && rule.fallback === 'objection' ? 'Bundesrat (Einspruch)' : stage.label } : stage)
          : stages.filter(stage => !rule.stages.includes(stage.rule));
      }
      tags.push(`${institution.id}.${rule.parameter}=${Math.round(value * 1000) / 1000}`);
    }
  }
  if (!tags.length) return procedure;
  const labels = [...new Set(tags.map(tag => world.institutions[tag.split('.')[0]]?.label ?? tag))];
  return {
    ...procedure,
    id: `${procedure.id}~${tags.join('~')}`,
    legalBasis: [procedure.legalBasis, ...labels.map(label => `geändert durch: ${label}`)].join('; '),
    stages,
  };
}

/** Whether a rule that adds a stage is in force: its activating parameter stands away from its reference (the state when the rule was grown). */
export function stageInForce(institution: Institution): boolean {
  const stage = institution.stage;
  if (!stage) return false;
  const definition = institution.parameterDefinitions[stage.activeParameter];
  return !!definition && Math.abs((institution.parameters[stage.activeParameter] ?? definition.reference) - definition.reference) > 1e-9;
}

/**
 * The stages rules in force add to a procedure (M4, owner October 26): a body
 * the world grew joins the procedures its rule names, after the Bundestag and
 * before the stage that follows it (a suspensive veto delays that stage). A
 * bill keeps the procedure it was introduced with; the id names the bodies,
 * so that a procedure with them is registered apart from the one without.
 */
export function withBodyStages(world: Pick<World, 'institutions' | 'actors'>, procedure: Procedure): Procedure {
  const parts = procedureParts(procedure.id);
  const rules = Object.values(world.institutions)
    .filter(institution => stageInForce(institution) && world.actors[institution.stage!.body] && institution.stage!.procedures.some(id => parts.includes(id)))
    .sort((a, b) => a.id.localeCompare(b.id));
  const stages = procedure.stages.map(stage => ({ ...stage }));
  const added: Institution[] = [];
  for (const institution of rules) {
    const rule = institution.stage!;
    const at = stages.map(stage => stage.kind).lastIndexOf('bundestag');
    // A body needs a stage after the Bundestag to delay (and does not decide twice).
    if (at < 0 || at >= stages.length - 1 || stages.some(stage => stage.body === rule.body)) continue;
    stages.splice(at + 1 + stages.slice(at + 1).filter(stage => stage.kind === 'body').length, 0, {
      kind: 'body', label: rule.label, rule: rule.rule, months: rule.months, body: rule.body,
      ...(rule.delayParameter ? { delay: { institution: institution.id, parameter: rule.delayParameter } } : {}),
    });
    added.push(institution);
  }
  if (!added.length) return procedure;
  return {
    ...procedure,
    id: `${procedure.id}@${added.map(institution => institution.id).join('@')}`,
    label: `${procedure.label} mit ${added.map(institution => institution.stage!.label).join(' und ')}`,
    legalBasis: [procedure.legalBasis, ...added.map(institution => institution.amendmentBasis ?? institution.label)].filter(Boolean).join('; '),
    stages,
  };
}

/** Germany's population in the Council (millions, 1 January 2024, Eurostat; the other member states carry theirs as their weight). */
const GERMANY_POPULATION = 83.4;

/** The course change on the national issues only (an EU regulation's effect as the analogues judge it; the money issue has its own stances). */
const nationalImpact = (world: World, impact: ChangeImpact): ChangeImpact =>
  ({ ...impact, course: Object.fromEntries(Object.entries(impact.course).filter(([issue]) => world.issues[issue]?.level !== 'eu')) });

/**
 * How an EU actor judges a change on the national issues: as the German
 * parties of its European families would, in their shares (owner October 26;
 * an estimate, G23). In decision units.
 */
export function analogueGain(world: World, actor: Actor, impact: ChangeImpact, get: Getter = direct(world)): number {
  const entries = Object.entries(actor.analogue ?? {}).filter(([party, share]) => (share ?? 0) > 0 && world.actors[party]);
  const total = entries.reduce((sum, [, share]) => sum + (share ?? 0), 0);
  if (!total) return 0;
  const national = nationalImpact(world, impact);
  return model(world).legislation.policyWeight * entries.reduce((sum, [party, share]) => sum + (share ?? 0) * policyGain(world, world.actors[party], national, get), 0) / total;
}

/** A vote by gain, abstaining within the band where it hardly matters. */
const byGain = (gain: number, weight: number, band: number, names: { yes: string; no: string; abstain: string }): ActorVote =>
  gain > band ? { vote: 'yes', weight, reason: names.yes } : gain < -band ? { vote: 'no', weight, reason: names.no } : { vote: 'abstain', weight, reason: names.abstain };

/**
 * The ordinary legislative procedure (Art. 294 AEUV; owner October 26): the
 * Commission proposes what brings it closer to its goals; the Parliament's
 * groups vote as blocs; the Council decides by qualified majority, Germany
 * voting as its government decided. EU actors judge the national issues as
 * their German analogues, and a member state its money stance as before.
 */
function decideEuStage(world: World, proposal: Proposal, stage: ProcedureStage, impact: ChangeImpact, get: Getter, base: Pick<StageRecord, 'stage' | 'kind' | 'round'>): StageRecord {
  const eu = model(world).eu;
  if (stage.kind === 'commission') {
    const commission = actorsOfKind(world, 'eu_commission')[0];
    const gain = commission ? analogueGain(world, commission, impact, get) : 0;
    const passed = !!commission && gain > eu.commissionThreshold;
    return {
      ...base, passed,
      note: !commission ? 'Keine Kommission in dieser Welt.' : passed ? `Die Kommission greift die Initiative auf und legt ${stage.label.includes('Empfehlung') ? 'eine Empfehlung' : 'einen Verordnungsvorschlag'} vor.` : 'Die Kommission greift die Initiative nicht auf: Sie bringt sie ihren Zielen nicht näher.',
      ...(commission ? { votes: { byActor: { [commission.id]: { vote: passed ? 'yes' : 'no', weight: 1, reason: passed ? 'dient ihren Zielen' : 'dient ihren Zielen nicht' } as ActorVote }, yes: passed ? 1 : 0, no: passed ? 0 : 1, abstain: 0, required: 1, total: 1 } } : {}),
    };
  }
  if (stage.kind === 'european_parliament') {
    const byActor: Record<ActorId, ActorVote> = {};
    for (const group of actorsOfKind(world, 'ep_group')) {
      byActor[group.id] = group.analogue
        ? byGain(analogueGain(world, group, impact, get), group.weight, eu.band, { yes: 'dafür: es rückt näher an ihre Ziele', no: 'dagegen: es entfernt sich von ihren Zielen', abstain: 'enthält sich: es berührt sie kaum' })
        : { vote: 'abstain', weight: group.weight, reason: 'stimmen uneinheitlich' };
    }
    const counts = tally(byActor);
    const total = counts.yes + counts.no + counts.abstain;
    return { ...base, passed: counts.yes > counts.no, note: `${counts.yes} von ${total} Abgeordneten dafür, ${counts.no} dagegen.`, votes: { byActor, ...counts, required: Math.floor((counts.yes + counts.no) / 2) + 1, total } };
  }
  const byActor = councilVotes(world, proposal, impact, get);
  const qmv = qualifiedMajority(Object.values(byActor));
  const counts = tally(byActor);
  return {
    ...base, passed: qmv.passed,
    note: `${qmv.yesStates} von ${qmv.states} Staaten mit ${Math.round(100 * qmv.yesShare)} % der Bevölkerung dafür (nötig: ${qmv.required} Staaten und 65 %)${qmv.passed ? '.' : '; die Sperrminorität steht.'}`,
    votes: { byActor, ...counts, required: 0.65 * qmv.population, total: qmv.population },
  };
}

/**
 * The Council's votes (Art. 16 EUV): the other member states by their
 * governments, Germany as its government decided. A talk the player's people
 * held with a government (diplomacy, December 14, 2026) weighs as it does
 * with a party: added to that government's judgement, and named when it tips
 * the vote.
 */
export function councilVotes(world: World, proposal: Pick<Proposal, 'author' | 'talks'>, impact: ChangeImpact, get: Getter = direct(world)): Record<ActorId, ActorVote> {
  const eu = model(world).eu;
  const byActor: Record<ActorId, ActorVote> = {};
  const governing = (world.meta.governingParties as string[]).includes(proposal.author);
  byActor.germany = { vote: governing ? 'yes' : 'abstain', weight: GERMANY_POPULATION, reason: governing ? 'Initiative der Bundesregierung' : 'keine Position der Bundesregierung' };
  const national = nationalImpact(world, impact);
  const money = Object.keys(impact.course).filter(issue => world.issues[issue]?.level === 'eu');
  for (const state of actorsOfKind(world, 'member_state')) {
    const own = money.length ? model(world).legislation.policyWeight * policyGain(world, state, { ...impact, course: Object.fromEntries(money.map(issue => [issue, impact.course[issue]])) }, get) : 0;
    const gain = analogueGain(world, state, national, get) + own;
    const talk = talkPressure(world, proposal, state.id);
    const vote = byGain(gain + talk.value, state.weight, eu.band, { yes: 'dafür: es dient den Zielen ihrer Regierung', no: 'dagegen: es widerspricht den Zielen ihrer Regierung', abstain: 'enthält sich' });
    const tipped = talk.value && byGain(gain, state.weight, eu.band, { yes: '', no: '', abstain: '' }).vote !== vote.vote;
    byActor[state.id] = tipped ? { ...vote, reason: `${vote.reason} – nach dem ${talk.reason}` } : vote;
  }
  return byActor;
}

/** Room above the qualified majority at which the Council is safe (states, share of the population; the lead's estimate). */
const COUNCIL_CUSHION = { states: 2, share: 0.05 };

/**
 * The member states worth a talk on an EU proposal (diplomacy, December 14,
 * 2026): at the Council or the treaty stage, the governments that would not
 * vote yes today, the most populous first (they weigh most against the 65 %
 * or, under unanimity, each can block alone). None when the Council carries
 * it with room to spare, or when more governments hold out under unanimity
 * than talks could reach.
 */
export function euHoldouts(world: World, proposal: Proposal, kind: 'council' | 'member_states', ratification = false, get: Getter = direct(world), limit = 3): ActorId[] {
  const impact = changeImpact(world, proposal.changes);
  const votes: Record<ActorId, ActorVote> = kind === 'council'
    ? councilVotes(world, proposal, impact, get)
    : Object.fromEntries(actorsOfKind(world, 'member_state').map(state => [state.id, memberStateStance(world, state, impact, get, ratification, talkPressure(world, proposal, state.id).value)]));
  const holdouts = Object.entries(votes)
    .filter(([id, vote]) => id !== 'germany' && vote.vote !== 'yes' && world.actors[id]?.kind === 'member_state')
    .sort((a, b) => b[1].weight - a[1].weight || a[0].localeCompare(b[0]));
  if (kind === 'council') {
    // A Council that carries the proposal with room to spare needs no diplomacy; one that misses or only just makes it does.
    const qmv = qualifiedMajority(Object.values(votes));
    if (qmv.passed && qmv.yesStates >= qmv.required + COUNCIL_CUSHION.states && qmv.yesShare >= 0.65 + COUNCIL_CUSHION.share) return [];
  } else if (holdouts.length > limit) {
    // Under unanimity every holdout must be won: more than a few talks can reach is no opening.
    return [];
  }
  return holdouts.slice(0, limit).map(([id]) => id);
}

/**
 * The Council's qualified majority (Art. 16 Abs. 4 EUV): 55 % of the member
 * states representing 65 % of the population; fewer than four states
 * against (or abstaining, which counts the same) cannot block.
 */
export function qualifiedMajority(votes: ActorVote[]): { passed: boolean; states: number; yesStates: number; required: number; population: number; yesShare: number } {
  const yes = votes.filter(vote => vote.vote === 'yes');
  const population = votes.reduce((sum, vote) => sum + vote.weight, 0);
  const yesShare = population > 0 ? yes.reduce((sum, vote) => sum + vote.weight, 0) / population : 0;
  const required = Math.ceil(votes.length * 0.55);
  const passed = (yes.length >= required && yesShare >= 0.65) || votes.length - yes.length < 4;
  return { passed, states: votes.length, yesStates: yes.length, required, population, yesShare };
}

/** An assembly's seats: drawn by lot (shared among the voter segments by their weight) or appointed by the parties by their seats (largest remainder). */
export function assemblySeats(world: World, body: Actor, get: Getter = direct(world)): Record<ActorId, number> {
  const size = Math.max(1, Math.round(body.assembly?.size ?? body.weight));
  const pool = body.assembly?.members === 'parties'
    ? partyIds(world).map(party => [party, get(`seats.${party}`)] as const).filter(([, weight]) => weight > 0)
    : actorsOfKind(world, 'voter_segment').map(segment => [segment.id, segment.weight] as const);
  const total = pool.reduce((sum, [, weight]) => sum + weight, 0) || 1;
  const exact = pool.map(([id, weight]) => ({ id, quota: size * weight / total }));
  const seats = Object.fromEntries(exact.map(entry => [entry.id, Math.floor(entry.quota)]));
  let left = size - Object.values(seats).reduce((sum, value) => sum + value, 0);
  for (const entry of [...exact].sort((a, b) => (b.quota - Math.floor(b.quota)) - (a.quota - Math.floor(a.quota)) || a.id.localeCompare(b.id))) {
    if (left-- <= 0) break;
    seats[entry.id] += 1;
  }
  return seats;
}

/** How an assembly's members decide: by what the bill does to their segment's (or party's) ideals, abstaining where it hardly matters to them. */
function assemblyVotes(world: World, body: Actor, impact: ChangeImpact, get: Getter, author: ActorId): Record<ActorId, ActorVote> {
  const seats = assemblySeats(world, body, get);
  const band = model(world).bodies.deadband;
  const byActor: Record<ActorId, ActorVote> = {};
  for (const [id, weight] of Object.entries(seats)) {
    const member = world.actors[id];
    if (!member || weight <= 0) continue;
    const gain = model(world).legislation.policyWeight * policyGain(world, member, impact, get)
      + (member.kind === 'party' ? powerStake(world, id, impact, author, get).value + organisingStake(world, id, impact, worldAssumptions(world)).value : 0);
    byActor[id] = gain > band ? { vote: 'yes', weight, reason: 'dafür: es rückt näher an ihre Ziele' }
      : gain < -band ? { vote: 'no', weight, reason: 'dagegen: es entfernt sich von ihren Zielen' }
      : { vote: 'abstain', weight, reason: 'es berührt sie kaum' };
  }
  return byActor;
}

/** The world with a (combined) procedure registered, so that its stages can be looked up by id. */
export function withProcedure(world: World, procedure: Procedure): World {
  return world.procedures?.[procedure.id] ? world : { ...world, procedures: { ...world.procedures, [procedure.id]: procedure } };
}

const pct = (value: number) => Math.round(value * 100);

/** The agreement's cluster for the issues a proposal moves most, and who owns it. */
function agreementOn(world: World, impact: ChangeImpact) {
  const issue = Object.entries(impact.course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0];
  if (!issue || !world.issues[issue]) return null;
  const priority = world.meta.agreement[world.issues[issue].cluster];
  return priority ? { ...priority, issue } : null;
}

const fmtBn = (value: number) => `${deNumber(Math.abs(value))} Mrd. €`;


// ------------------------------------------------------------------
// Constitutional review (data model 2.4: judicial review)
// ------------------------------------------------------------------

const holds = (value: number, op: '>' | '>=' | '<' | '<=', target: number) =>
  op === '>' ? value > target + 1e-9 : op === '>=' ? value >= target - 1e-9 : op === '<' ? value < target - 1e-9 : value <= target + 1e-9;

/** Whether a review rule's contested reading is the one set (rules without one always apply). */
const readingHolds = (world: Pick<World, 'assumptions'> | undefined, rule: ReviewRule): boolean =>
  !rule.assumption || (!!world && rule.assumption.options.includes(world.assumptions[rule.assumption.id]?.current ?? ''));

/** The review rules an institution violates at the given values (before any exception), under the readings of the constitution set in the world. */
export function reviewViolations(institution: Institution, values: Record<string, number> = institution.parameters, world?: Pick<World, 'assumptions'>): ReviewRule[] {
  return (institution.review ?? []).filter(rule => readingHolds(world, rule) && rule.when.every(condition => holds(values[condition.parameter], condition.op, condition.value)));
}

/** Whether the court would void the rule now: violated and no recognised exception (judged as of the law's round). */
export function courtVoids(world: World, institution: Institution, rule: ReviewRule, lawRound: number, get: Getter = direct(world)): boolean {
  if (!reviewViolations(institution, institution.parameters, world).some(entry => entry.id === rule.id)) return false;
  // A senate finds a violation only with a majority (§ 15 Abs. 4 BVerfGG): not once half of the judges owe their seat to the government's parties alone.
  if (courtCaptured(world, get)) return false;
  return !(rule.unless === 'recent_crisis' && recentCrisis(world, get, lawRound));
}

/** The round of the last enacted change to any parameter a rule looks at. */
function lawRound(institution: Institution, rule: ReviewRule): number {
  const parameters = new Set(rule.when.map(condition => condition.parameter));
  return institution.history.filter(entry => parameters.has(entry.parameter)).reduce((last, entry) => Math.max(last, entry.round), -1);
}

/** Who can bring a law before the court by abstract review: a quarter of the Bundestag or a Land government that wants it voided. */
export function reviewApplicant(world: World, revert: ChangeImpact, get: Getter = direct(world)): ActorId | null {
  const governing = new Set(world.meta.governingParties);
  const seats = (party: Party) => get(`seats.${party}`);
  const total = partyIds(world).reduce((sum, party) => sum + Math.max(0, seats(party)), 0);
  const quarter = Math.ceil(total / 4);
  const willing = partyIds(world).filter(party => !governing.has(party) && seats(party) > 0 && oppositionStance(world, party, revert, get).vote === 'yes');
  // Parties co-sign only with parties they would cooperate with; nobody co-signs with the AfD (authored).
  const alone = willing.find(party => seats(party) >= quarter);
  if (alone) return alone;
  const group = willing.filter(party => party !== 'AFD');
  if (group.reduce((sum, party) => sum + seats(party), 0) >= quarter) return group.sort((a, b) => seats(b) - seats(a))[0];
  for (const land of actorsOfKind(world, 'land_government')) {
    const parties = land.government ?? [];
    if (!parties.length || parties.some(party => governing.has(party))) continue;
    if (parties.every(party => oppositionStance(world, party, revert, get).vote === 'yes')) return land.id;
  }
  return null;
}

/** "1 Enthaltung", "3 Enthaltungen": the count of abstentions in a vote note. */
export const abstentions = (count: number): string => `${count} ${count === 1 ? 'Enthaltung' : 'Enthaltungen'}`;

/**
 * Who voted how, by group (persona run 9: after a vote the player wants to see
 * who stood where): " Dafür: Die Linke, Grüne. Dagegen: CDU/CSU, SPD, AfD."
 * A group with a free vote counts where its members went.
 */
/** " Dafür: …. Dagegen: …." – the groups by their vote (a party voting freely counts where its members vote). */
export function groupsByVote(world: World, byActor: Record<ActorId, ActorVote>): string {
  const groups: Record<'yes' | 'no' | 'abstain', string[]> = { yes: [], no: [], abstain: [] };
  for (const [key, vote] of Object.entries(byActor)) {
    if (key.startsWith('dissent:') || vote.weight <= 0) continue;
    const party = key.startsWith('free:') ? key.split(':')[1] : key;
    const label = world.actors[party]?.displayName ?? party;
    const list = groups[vote.vote as 'yes' | 'no' | 'abstain'];
    if (list && !list.includes(label)) list.push(label);
  }
  const parts = [['Dafür', groups.yes], ['Dagegen', groups.no], ['Enthaltung', groups.abstain]] as const;
  return parts.filter(([, names]) => names.length).map(([label, names]) => ` ${label}: ${names.join(', ')}.`).join('');
}

/**
 * Cases that arise this month: an enacted rule that violates a review rule is
 * brought before the court by an applicant who wants it voided (abstract
 * review), or — if it affects individuals — referred by a court (concrete
 * review). Without either, the law stands. Each law is reviewed once.
 */
export function newCourtCases(world: World, get: Getter = direct(world)): Proposal[] {
  if (!world.procedures?.abstract_review && !world.procedures?.concrete_review) return [];
  const round = world.meta.round;
  const known = new Set((world.proposals ?? []).map(proposal => proposal.sourceLogId));
  const cases: Proposal[] = [];
  for (const institution of Object.values(world.institutions)) {
    for (const rule of reviewViolations(institution, institution.parameters, world)) {
      const enacted = lawRound(institution, rule);
      const key = `review:${institution.id}:${rule.id}:${enacted}`;
      if (enacted < 0 || known.has(key)) continue;
      const changes: WorldChange[] = rule.voids.map(parameter => {
        const last = [...institution.history].reverse().find(entry => entry.parameter === parameter);
        return { kind: 'set_parameter', institution: institution.id, parameter, value: last ? last.from : institution.parameterDefinitions[parameter].reference };
      });
      // A rule that protects the Länder: the largest Land government applies, whatever its parties think (Art. 93 Abs. 1 Nr. 2, 3 GG).
      const guardian = rule.standing === 'laender'
        ? actorsOfKind(world, 'land_government').sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id))[0]?.id ?? null : null;
      const applicant = guardian ?? reviewApplicant(world, changeImpact(world, changes), get);
      const procedure = applicant && world.procedures?.abstract_review ? 'abstract_review' : rule.concrete && world.procedures?.concrete_review ? 'concrete_review' : null;
      if (!procedure) continue;
      cases.push({
        id: `case:${round}:${(world.proposals?.length ?? 0) + cases.length}`,
        title: `${procedure === 'abstract_review' ? 'Normenkontrolle' : 'Richtervorlage'}: ${institution.label}`,
        author: procedure === 'abstract_review' ? applicant! : 'bverfg', changes, procedure, stage: 0, stageStartedRound: round,
        status: 'pending', createdRound: enacted, sourceLogId: key, agreedBy: [], record: [],
      });
    }
  }
  return cases;
}

/** The constitutional risk of a draft: the review rules its changes would violate once enacted. */
export function constitutionalRisk(world: World, changes: WorldChange[]): ReviewRule[] {
  const impact = changeImpact(world, changes);
  const risks: ReviewRule[] = [];
  for (const id of new Set(impact.parameters.map(change => change.institution))) {
    const institution = world.institutions[id];
    const values = { ...institution.parameters };
    for (const change of impact.parameters) if (change.institution === id) values[change.parameter] = change.to;
    risks.push(...reviewViolations(institution, values, world).filter(rule => !reviewViolations(institution, institution.parameters, world).some(existing => existing.id === rule.id)));
  }
  return risks;
}

/** How a law would fare in Karlsruhe once enacted, as the court and the applicants stand today (December 14, 2026). */
export interface CourtOutlook {
  institution: Institution;
  rule: ReviewRule;
  /** Who brings the law to Karlsruhe: a party or a Land government (abstract review), the court a case reaches (`bverfg`, concrete review), or nobody. */
  applicant: ActorId | null;
  procedure: 'abstract_review' | 'concrete_review' | null;
  /** Whether the court would find it void: no majority of judges elected by the government alone, no recognised exception. */
  voids: boolean;
  /** Why the court would not void it, when it would not. */
  reason: string;
}

/**
 * The court's view of a draft before it is enacted: for each review rule the
 * draft would newly break, who would apply and whether the court would void
 * it — the same applicants and the same test `newCourtCases` and the court's
 * stage use once the law is in force. The worst outlook first (sued and
 * voided, then sued, then unchallenged). A forecast for the builder's
 * Karlsruhe gate; the world decides in its own months.
 */
export function courtOutlook(world: World, changes: WorldChange[], get: Getter = direct(world)): CourtOutlook[] {
  if (!world.procedures?.abstract_review && !world.procedures?.concrete_review) return [];
  const impact = changeImpact(world, changes);
  const outlooks: CourtOutlook[] = [];
  for (const id of new Set(impact.parameters.map(change => change.institution))) {
    const institution = world.institutions[id];
    if (!institution?.review?.length) continue;
    const values = { ...institution.parameters };
    for (const change of impact.parameters) if (change.institution === id) values[change.parameter] = change.to;
    const standing = reviewViolations(institution, institution.parameters, world);
    for (const rule of reviewViolations(institution, values, world)) {
      if (standing.some(existing => existing.id === rule.id)) continue;
      // An applicant asks the court to restore what the voided rules said before: the law's change, reversed.
      const voided = changeImpact(world, changes.filter(change => change.institution === id && rule.voids.includes(change.parameter)));
      const revert: ChangeImpact = {
        course: Object.fromEntries(Object.entries(voided.course).map(([issue, value]) => [issue, -value])),
        parameters: voided.parameters.map(change => ({ ...change, from: change.to, to: change.from })),
      };
      const guardian = rule.standing === 'laender'
        ? actorsOfKind(world, 'land_government').sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id))[0]?.id ?? null : null;
      const applicant = guardian ?? reviewApplicant(world, revert, get);
      const procedure = applicant && world.procedures?.abstract_review ? 'abstract_review' : rule.concrete && world.procedures?.concrete_review ? 'concrete_review' : null;
      const captured = courtCaptured(world, get);
      const excused = rule.unless === 'recent_crisis' && recentCrisis(world, get);
      const alignment = courtAlignment(world, get);
      outlooks.push({
        institution, rule, applicant: procedure === 'abstract_review' ? applicant : procedure ? 'bverfg' : null, procedure, voids: !captured && !excused,
        reason: captured ? `Keine Mehrheit für einen Verstoß: ${Math.round(alignment.share * 16)} von 16 Richtern hat eine Regierungsmehrheit mit ${world.actors[alignment.party!]?.displayName ?? alignment.party} allein gewählt (§ 15 Abs. 4 BVerfGG).`
          : excused ? 'Eine außergewöhnliche Notlage liegt vor: Das Gericht erkennt die Ausnahme an.' : '',
      });
    }
  }
  const rank = (outlook: CourtOutlook) => (outlook.procedure ? (outlook.voids ? 0 : 1) : 2);
  return outlooks.sort((a, b) => rank(a) - rank(b));
}

/** Whether the court would void what a change enacts: it breaks a review rule and the court can still find so. */
function voidedByCourt(world: World, impact: ChangeImpact, get: Getter): boolean {
  if (courtCaptured(world, get)) return false;
  for (const id of new Set(impact.parameters.map(change => change.institution))) {
    const institution = world.institutions[id];
    if (!institution?.review?.length) continue;
    const values = { ...institution.parameters };
    for (const change of impact.parameters) if (change.institution === id) values[change.parameter] = change.to;
    if (reviewViolations(institution, values, world).some(rule => !reviewViolations(institution, institution.parameters, world).some(existing => existing.id === rule.id))) return true;
  }
  return false;
}

/** How a party judges a change of the rules of competition (vision L7): seats, the court, its forbearance; zero for any other change. */
export function powerStake(world: World, party: string, impact: ChangeImpact, author: string | null, get: Getter = direct(world)): PowerJudgement {
  if (!touchesPower(world, impact)) return { value: 0, own: 0, reason: '' };
  return powerJudgement(world, party, impact, author, get, voidedByCourt(world, impact, get));
}

/**
 * How a party with its fiscal discipline (trait) judges what a bill does to
 * the federal budget: spending or tax cuts that the debt brake cannot carry,
 * consolidation that closes a gap, and loosening the rule itself.
 */
/**
 * A bill's fiscal impact, computed once per change set and getter: every
 * decider at a stage (each party in each Land in the Bundesrat) asks for it.
 * Pure for a given impact and getter, so the memo cannot go stale.
 */
const fiscalMemo = new WeakMap<ChangeImpact, WeakMap<Getter, FiscalImpact | null>>();
function fiscalOf(world: World, impact: ChangeImpact, get: Getter): FiscalImpact | null {
  let byGetter = fiscalMemo.get(impact);
  if (!byGetter) { byGetter = new WeakMap(); fiscalMemo.set(impact, byGetter); }
  if (byGetter.has(get)) return byGetter.get(get) ?? null;
  const value = fiscalImpact(world, impact.parameters, get);
  byGetter.set(get, value);
  return value;
}

export function fiscalJudgement(world: World, actor: Actor, impact: ChangeImpact, get: Getter = direct(world)): { score: number; reason: string; fiscal: FiscalImpact | null } {
  const fiscal = fiscalOf(world, impact, get);
  const discipline = fiscal ? fiscalDisciplineNow(world, actor, get).value : 0;
  if (!fiscal || discipline <= 0) return { score: 0, reason: '', fiscal };
  const gdp = get('macro.gdp');
  // The stricter of this year's room and the room planned for the next budget year.
  const room = Math.min(get('budget.room'), get('budget.plannedRoom'));
  const weight = discipline * model(world).legislation.fiscalWeight;
  const share = (amount: number) => amount / gdp * 100;
  let score = 0;
  const reasons: string[] = [];
  const need = fiscal.counted;
  if (need > 0.05) {
    const uncovered = Math.max(0, need - Math.max(0, room));
    score -= weight * (share(uncovered) + model(world).legislation.fiscalBaseShare * share(need));
    if (uncovered > 0.5) reasons.push(`nicht gegenfinanziert (${fmtBn(uncovered)} über der Schuldenbremse)`);
  } else if (need < -0.05) {
    const closes = Math.min(-need, Math.max(0, -room));
    // Parties averse to tax increases value consolidation through revenue less than through cuts.
    const revenueShare = Math.min(1, Math.max(0, fiscal.federalRevenue) / -need);
    const value = 1 - revenueShare * Math.min(1, actor.traits.taxAversion ?? 0);
    score += value * weight * (share(closes) + model(world).legislation.fiscalBaseShare * share(-need));
    if (closes > 0.5 && value > 0.5) reasons.push('hilft, die Schuldenbremse einzuhalten');
  }
  if (fiscal.allowance > 0.05) {
    const emergency = impact.parameters.some(change => change.institution === 'emergency_borrowing');
    const credible = emergency && recentCrisis(world, get);
    score -= weight * share(fiscal.allowance) * (credible ? 0.3 : 1);
    reasons.push(emergency ? (credible ? 'Notlage anerkannt' : 'keine außergewöhnliche Notlage erkennbar') : 'lockert die Schuldenbremse');
  } else if (fiscal.allowance < -0.05) {
    score += 0.5 * weight * share(-fiscal.allowance);
    reasons.push('stärkt die Schuldenbremse');
  }
  return { score, reason: reasons.join(', '), fiscal };
}

export interface Lobby { value: number; reason: string }
const NO_LOBBY: Lobby = { value: 0, reason: '' };

/** Pressure from interest groups campaigning on a bill, felt by a party through its ties to them. */
export function lobbyPressure(world: World, proposal: Pick<Proposal, 'campaigns'>, party: string): Lobby {
  let value = 0;
  let strongest: { name: string; amount: number } | null = null;
  for (const campaign of proposal.campaigns ?? []) {
    const group = world.actors[campaign.actor];
    const tie = Math.max(0, group?.affinity?.[party] ?? 0);
    const amount = (campaign.stance === 'for' ? 1 : -1) * campaign.strength * tie * model(world).lobby.weight;
    value += amount;
    if (amount && (!strongest || Math.abs(amount) > Math.abs(strongest.amount))) strongest = { name: group?.displayName ?? campaign.actor, amount };
  }
  const reason = value <= -0.05 && strongest ? `Druck von ${strongest.name}` : value >= 0.05 && strongest ? `Rückenwind von ${strongest.name}` : '';
  return { value, reason };
}

/** Everything that presses on one decider of a bill: interest groups' campaigns and the player's talks. */
export function pressure(world: World, proposal: Pick<Proposal, 'campaigns' | 'talks' | 'voices'>, actor: string): Lobby {
  const lobby = lobbyPressure(world, proposal, actor);
  const talk = talkPressure(world, proposal, actor);
  // Persons who spoke for or against the bill in public weigh in their own party's (or wing's) judgement (G29).
  const voices = voicePressure(world, proposal, actor);
  if (!talk.value && !voices.value) return lobby;
  return { value: lobby.value + talk.value + voices.value, reason: [lobby.reason, talk.reason, voices.reason].filter(Boolean).join(', ') };
}

/**
 * The climate in which a governing party judges its partner's bills: goodwill
 * from its satisfaction (−1 to 1; neutral for parties other than the junior
 * partner) and remembered concessions and slights from the author (−0.5 to 0.5).
 */
export function coalitionClimate(world: World, decider: ActorId, author: ActorId, get: Getter = direct(world)): { goodwill: number; remembered: number } {
  const actor = world.actors[decider];
  const satisfaction = world.meta.partner === decider ? get(`satisfaction.${decider}`) : 50;
  let memory = 0;
  for (const entry of actor?.memory ?? []) {
    if (entry.from !== author) continue;
    memory += 0.25 * entry.size * memoryWeight(world.meta.round - entry.round, model(world).memoryHalfLife) * (actor.reactions?.[entry.kind] ?? 0);
  }
  return { goodwill: (satisfaction - 50) / 50, remembered: Math.max(-0.5, Math.min(0.5, memory)) };
}

/** What a party's own voters add to its judgement, in words, where it shows. */
const voterWords = (demand: number): string => demand >= 0.05 ? 'die eigenen Wähler wollen es heute eher' : demand <= -0.05 ? 'die eigenen Wähler wollen es heute seltener' : '';

/** What a party's judgement of a bill is made of; the parts add up to its margin (L10, T4). */
export type JudgementPart = 'base' | 'policy' | 'voters' | 'power' | 'organising' | 'contract' | 'goodwill' | 'memory' | 'fiscal' | 'laender' | 'lobby' | 'lines';
export type JudgementParts = Partial<Record<JudgementPart, number>>;

/** A governing party judging another governing party's proposal in the coalition committee. */
export function coalitionStance(world: World, decider: Party, author: ActorId, impact: ChangeImpact, get: Getter = direct(world), lobby: Lobby = NO_LOBBY, judgements?: RedLineJudgement[]): ActorVote {
  return coalitionAssessment(world, decider, author, impact, get, lobby, judgements).vote;
}

/** The coalition partner's verdict with the number behind it (at or above 0 it agrees): the grand bargain search measures how close a package comes. */
export function coalitionAssessment(world: World, decider: Party, author: ActorId, impact: ChangeImpact, get: Getter = direct(world), lobby: Lobby = NO_LOBBY, judgements?: RedLineJudgement[]): { vote: ActorVote; score: number; crossed: boolean; parts: JudgementParts } {
  const actor = world.actors[decider];
  const power = powerStake(world, decider, impact, author, get);
  const organising = organisingStake(world, decider, impact, worldAssumptions(world));
  let policy = model(world).legislation.policyWeight * policyGain(world, actor, impact, get);
  const climate = coalitionClimate(world, decider, author, get);
  const lines = lineCrossings(world, actor, impact, get, judgements);
  const goodwill = model(world).legislation.goodwillWeight * climate.goodwill;
  const reciprocity = model(world).legislation.memoryWeight * climate.remembered;
  const agreement = agreementOn(world, impact);
  let agreementNote = '';
  let commitment = 0;
  // How far the agreement reaches depends on the climate between the partners and on the coming election.
  const band = agreement ? agreementBandNow(world, agreement.level, { goodwill: climate.goodwill, reciprocity: 2 * climate.remembered }) : null;
  const covered = !!agreement && !!band && Math.abs(impact.course[agreement.issue] ?? 0) <= band.value + 1e-9;
  if (agreement?.owningParty === author && covered) {
    // The contract gives the author this field: losses weigh less and the partner is bound by what it signed.
    if (policy < 0) policy *= LEGITIMACY.author[agreement.level];
    commitment = model(world).legislation.commitment[agreement.level];
    agreementNote = ' · im Koalitionsvertrag vereinbart';
  } else if (agreement?.owningParty === author) {
    // A bill far beyond what the field's reforms do is not what the partner signed.
    const narrowed = (band?.factors ?? []).filter(factor => factor.value < 1);
    // The reasons in words, their multipliers on tap (screen audit, December 16: „×0,56“ read as a model value).
    agreementNote = ` · geht über den Koalitionsvertrag hinaus${narrowed.length ? `, der Spielraum ist enger: ${narrowed.map(factor => factor.label).join(', ')} ${numbers(formatFactors(narrowed))}` : ''}`;
  } else if (agreement?.owningParty === decider && policy < 0) {
    policy *= LEGITIMACY.decider[agreement.level];
    agreementNote = ' · greift in ihr Vertragsfeld ein';
  }
  const fiscal = fiscalJudgement(world, actor, impact, get);
  // The agreement does not cover loosening the debt brake: the coalition committed to it (authored reading of the 2025 agreement).
  if ((fiscal.fiscal?.allowance ?? 0) > 0.05) { commitment = 0; agreementNote = ''; }
  const lineCost = lines.reduce((sum, entry) => sum + entry.cost, 0);
  const voters = voterDemand(world, decider, impact.course, get);
  const score = model(world).legislation.coalitionBase + policy + voters + power.value + organising.value + commitment + goodwill + reciprocity + fiscal.score + lobby.value - lineCost;
  const weighed: JudgementParts = { base: model(world).legislation.coalitionBase, policy, voters, power: power.value, ...(organising.value ? { organising: organising.value } : {}), contract: commitment, goodwill, memory: reciprocity, fiscal: fiscal.score, lobby: lobby.value, lines: -lineCost };
  if (lines.length && score < 0) return { score, crossed: true, parts: weighed, vote: { vote: 'no', weight: 1, reason: [...lines.map(entry => entry.reason), organising.reason].filter(Boolean).join('; ') } };
  const parts = [
    power.reason,
    organising.reason,
    acceptedLines(lines),
    power.reason && Math.abs(policy) < 0.05 ? '' : policy >= 0 ? 'inhaltlich vertretbar' : 'gegen ihre Linie',
    voterWords(voters),
    fiscal.reason,
    lobby.reason,
    goodwill >= 0.05 ? 'gutes Koalitionsklima' : goodwill <= -0.05 ? 'angespanntes Koalitionsklima' : '',
    reciprocity >= 0.05 ? 'frühere Zugeständnisse' : reciprocity <= -0.05 ? 'offene Rechnungen' : '',
  ].filter(Boolean);
  return { score, crossed: lines.length > 0, parts: weighed, vote: { vote: score >= 0 ? 'yes' : 'no', weight: 1, reason: `${parts.join(', ')}${agreementNote}` } };
}

/**
 * A party's form on the day it decides in the coalition committee: a seeded
 * draw per party and month, uniform in ± `legislation.dayForm` (no draw from
 * the world's random stream, so nothing else in the world moves). Every
 * judgement of that party in that month shares it.
 */
export function dayForm(world: World, party: string): number {
  const width = model(world).legislation.dayForm;
  if (width <= 0) return 0;
  let salt = 17;
  for (const char of party) salt = (Math.imul(salt, 31) + char.charCodeAt(0)) >>> 0;
  return (2 * (seededHash(world.meta.seed, world.meta.round, salt) / 4294967296) - 1) * width;
}

/**
 * The chance that a coalition partner says yes when it decides, from its
 * judgement today: certain beyond the band of its form on the day, a coin
 * weighted by the margin within it. A red line it would cross never bends.
 * The preview's forecast, never a draw.
 */
export function yesChance(world: World, assessed: { score: number; crossed: boolean }): number {
  const width = model(world).legislation.dayForm;
  if (assessed.crossed || width <= 0) return assessed.score >= 0 ? 1 : 0;
  return Math.max(0, Math.min(1, (assessed.score + width) / (2 * width)));
}

/** The chance that every partner who still has to agree says yes in the coalition committee, as it meets in the coming month. */
export function coalitionChance(world: World, proposal: Proposal, impact: ChangeImpact = changeImpact(world, proposal.changes), get: Getter = direct(world)): number {
  const anticipated = withReactions(world, proposal);
  const judged = inComingMonth(world);
  return world.meta.governingParties
    .filter(party => party !== proposal.author && !proposal.agreedBy.includes(party))
    .reduce((chance, party) => {
      const line = proposal.lines?.[party];
      if (line === 'yes' || line === 'no') return line === 'yes' ? chance : 0;
      return chance * yesChance(judged, coalitionAssessment(judged, party, proposal.author, impact, get, pressure(world, anticipated, party), proposal.judgements));
    }, 1);
}

/** The partner's verdict as it falls on the day: its judgement plus its form; the reason says when the form tipped it. */
function onTheDay(world: World, party: Party, assessed: { score: number; crossed: boolean; vote: ActorVote }): ActorVote {
  if (assessed.crossed) return assessed.vote;
  const yes = assessed.score + dayForm(world, party) >= 0;
  if (yes === (assessed.score >= 0)) return assessed.vote;
  return { ...assessed.vote, vote: yes ? 'yes' : 'no', reason: `${assessed.vote.reason} · am Tag der Entscheidung knapp ${yes ? 'dafür' : 'dagegen'}` };
}

/** A party outside the government judging a proposal on its merits, with some reluctance to help the government. */
export function oppositionStance(world: World, party: Party, impact: ChangeImpact, get: Getter = direct(world), landInterest = 0, lobby: Lobby = NO_LOBBY, judgements?: RedLineJudgement[], author: string | null = null): ActorVote {
  return oppositionAssessment(world, party, impact, get, landInterest, lobby, judgements, author).vote;
}

/** An opposition party's verdict with its margin to a yes (above 0 it votes for the bill). */
export function oppositionAssessment(world: World, party: Party, impact: ChangeImpact, get: Getter = direct(world), landInterest = 0, lobby: Lobby = NO_LOBBY, judgements?: RedLineJudgement[], author: string | null = null): { vote: ActorVote; margin: number; parts: JudgementParts } {
  const actor = world.actors[party];
  const lines = lineCrossings(world, actor, impact, get, judgements);
  const policy = model(world).legislation.policyWeight * policyGain(world, actor, impact, get);
  const power = powerStake(world, party, impact, author, get);
  const organising = organisingStake(world, party, impact, worldAssumptions(world));
  const fiscal = fiscalJudgement(world, actor, impact, get);
  const lineCost = lines.reduce((sum, entry) => sum + entry.cost, 0);
  const voters = voterDemand(world, party, impact.course, get);
  const score = policy + voters + power.value + organising.value + fiscal.score + landInterest + lobby.value - model(world).legislation.oppositionReluctance - lineCost;
  const vote = power.reason && Math.abs(power.value) >= Math.max(Math.abs(policy), Math.abs(fiscal.score)) && Math.abs(score) > model(world).legislation.abstainBand && !lines.length
    ? { vote: score > 0 ? 'yes' as const : 'no' as const, weight: 0, reason: power.reason }
    : oppositionVote(world, score, lines, policy, fiscal, landInterest, lobby);
  // With a red line crossed the party votes yes above 0, otherwise above the band in which it abstains.
  const band = lines.length ? 0 : model(world).legislation.abstainBand;
  return {
    vote: organising.reason ? { ...vote, reason: vote.reason + ' · ' + organising.reason } : vote, margin: score - band,
    parts: { base: -model(world).legislation.oppositionReluctance - band, policy, voters, power: power.value, ...(organising.value ? { organising: organising.value } : {}), fiscal: fiscal.score, laender: landInterest, lobby: lobby.value, lines: -lineCost },
  };
}

function oppositionVote(world: World, score: number, lines: LineCrossing[], policy: number, fiscal: { score: number; reason: string }, landInterest: number, lobby: Lobby): ActorVote {
  if (lines.length) {
    return score > 0
      ? { vote: 'yes', weight: 0, reason: acceptedLines(lines) }
      : { vote: 'no', weight: 0, reason: lines.map(entry => entry.reason).join('; ') };
  }
  if (lobby.reason && Math.abs(lobby.value) > Math.max(Math.abs(policy), Math.abs(fiscal.score), Math.abs(landInterest)) && Math.abs(score) > model(world).legislation.abstainBand) {
    return { vote: score > 0 ? 'yes' : 'no', weight: 0, reason: lobby.reason };
  }
  if (Math.abs(landInterest) > Math.max(Math.abs(policy), Math.abs(fiscal.score)) && Math.abs(score) > model(world).legislation.abstainBand) {
    return { vote: score > 0 ? 'yes' : 'no', weight: 0, reason: landInterest > 0 ? 'Mehreinnahmen für die Länder' : 'Einnahmeausfälle der Länder' };
  }
  const band = model(world).legislation.abstainBand;
  const why = (base: string) => fiscal.reason && Math.abs(fiscal.score) >= Math.abs(policy) ? fiscal.reason : base;
  return score > band ? { vote: 'yes', weight: 0, reason: why('bringt die Politik in ihre Richtung') }
    : score < -band ? { vote: 'no', weight: 0, reason: why('gegen ihre Linie') }
    : { vote: 'abstain', weight: 0, reason: 'kaum betroffen' };
}

/**
 * Another EU member state judging a treaty change (Art. 48 TEU): its
 * government by the policy gain on the issues the change moves, against the
 * hurdle every treaty change must clear; in ratification also against the
 * risk that it fails at home (parliament, referendum).
 */
export function memberStateStance(world: World, state: Actor, impact: ChangeImpact, get: Getter = direct(world), ratification = false, talk = 0): ActorVote {
  // A talk with the government (diplomacy, December 14) weighs like a gain of its own; a referendum or a parliament at home it does not move.
  const gain = model(world).legislation.policyWeight * policyGain(world, state, impact, get) + (ratification ? 0 : talk);
  const aversion = state.traits.treatyAversion ?? 0;
  const risk = ratification ? state.traits.ratificationRisk ?? 0 : 0;
  const issue = Object.entries(impact.course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0];
  const label = issue ? ` bei ${world.issues[issue]?.label ?? issue}` : '';
  if (gain < 0) return { vote: 'no', weight: state.weight, reason: `gegen ihre Linie${label}` };
  if (gain < aversion) return { vote: 'no', weight: state.weight, reason: 'keine Vertragsänderung ohne zwingenden Grund' };
  if (gain < aversion + risk) return { vote: 'no', weight: state.weight, reason: risk >= 2 ? 'scheitert im Referendum' : 'scheitert im nationalen Parlament' };
  return { vote: 'yes', weight: state.weight, reason: ratification ? 'ratifiziert' : `für ihre Linie${label}` };
}

/**
 * How far a party goes along with another party's motions (trait
 * `cooperation_<party>`, 1 = by content alone). A firewall (trait 0) holds as
 * the player's contested assumption `firewall` says (December 2026): never by
 * default, with part of the party's interest if it bends, by content if there
 * is none. Worlds without the assumption keep the firewall.
 */
export function cooperationWith(world: Pick<World, 'actors' | 'assumptions'>, party: string, author: string): number {
  const trait = world.actors[party]?.traits[`cooperation_${author}`] ?? 1;
  if (trait > 0) return trait;
  const assumption = world.assumptions?.firewall;
  if (!assumption) return 0;
  const option = assumption.options.find(candidate => candidate.id === assumption.current) ?? assumption.options.find(candidate => candidate.id === assumption.defaultOption);
  return Math.max(0, option?.value ?? 0);
}

/**
 * A firewall: a party that votes for nothing another party moves (a political
 * norm, adjustable as the trait `cooperation_<party>`; 0 = never, and the
 * assumption `firewall` says whether it bends). It binds the party's
 * leadership too: no line, free vote or dissent gets around it.
 */
export function refusesCooperation(world: Pick<World, 'actors' | 'assumptions'>, party: string, author: string): boolean {
  return party !== author && cooperationWith(world, party, author) <= 0;
}

/** "der Linken", "den Grünen", "dem BSW", "der AfD": a party after "mit". */
export function partyDative(world: World, party: string): string {
  return withArticle(world.actors[party]?.displayName ?? party, 'dative');
}

/**
 * The revenue loss a Land government tolerates (€ bn a year for all Länder):
 * less, the further the Länder's deficit ratio has risen since the start
 * (disposition × situation; G8, October 26).
 */
export function landTolerance(world: World, get: Getter = direct(world)): number {
  const base = model(world).legislation.laenderRevenueTolerance;
  if (world.variables['laender.stress'] === undefined) return base;
  return base * Math.max(0.2, 1 - model(world).subnational.stressTolerance * Math.max(0, get('laender.stress')));
}

/** What a bill does to the Länder's revenue (€ bn a year) and what that weighs for a party in a Land government. */
export function landsInterest(world: World, impact: ChangeImpact, get: Getter = direct(world)): { laenderRevenue: number; landInterest: number } {
  const laenderRevenue = fiscalOf(world, impact, get)?.laenderRevenue ?? 0;
  return { laenderRevenue, landInterest: model(world).legislation.laenderRevenueWeight * laenderRevenue };
}

/** How a party votes in parliament: governing parties follow the coalition decision. */
function parliamentaryStance(world: World, party: Party, impact: ChangeImpact, get: Getter, lobby: Lobby = NO_LOBBY, judgements?: RedLineJudgement[], proposal?: Pick<Proposal, 'author' | 'lines'>): ActorVote {
  const governing = world.meta.governingParties.includes(party);
  const line = proposal?.lines?.[party];
  if (proposal && proposal.author === party) return { vote: 'yes', weight: 0, reason: 'eigener Antrag' };
  if (proposal && refusesCooperation(world, party, proposal.author)) return { vote: 'no', weight: 0, reason: `keine Zusammenarbeit mit ${partyDative(world, proposal.author)}` };
  if (line === 'yes' || line === 'no') return { vote: line, weight: 0, reason: line === 'yes' ? 'Entscheidung der Parteiführung: Zustimmung' : 'Entscheidung der Parteiführung: Ablehnung' };
  const cooperation = proposal ? cooperationWith(world, party, proposal.author) : 1;
  if (!governing) return oppositionStance(world, party, impact, get, 0, lobby, judgements, proposal?.author ?? null);
  // A coalition bill: the governing parties carry it. A motion from the opposition: the coalition rejects it together, unless a
  // governing party wants it so much that it votes with the opposition (M3, third slice).
  const coalitionBill = !proposal || (world.meta.governingParties as string[]).includes(proposal.author);
  if (coalitionBill) return { vote: 'yes', weight: 0, reason: 'Koalitionsdisziplin' };
  // The player's party leaves the coalition line only by the player's decision (owner: "Sie, als Entscheidung").
  if (party === world.meta.player) return { vote: 'no', weight: 0, reason: `Koalitionsdisziplin: ohne andere Entscheidung der Parteiführung ${verbFor(ownName(world), 'lehnt', 'lehnen')} ${withArticle(ownName(world), 'nominative')} Anträge der Opposition mit der Koalition ab` };
  const gain = ranksGain(world, party, impact, get, lobby, proposal ?? null, cooperation);
  return gain > model(world).parties.breakRanks
    ? { vote: 'yes', weight: 0, reason: `stimmt mit der Opposition – der Antrag ist ihr wichtiger als die Koalitionsdisziplin${lobby.reason ? ` (${lobby.reason})` : ''}` }
    : { vote: 'no', weight: 0, reason: 'Koalitionsdisziplin: Anträge der Opposition lehnt die Koalition gemeinsam ab' };
}

/**
 * How much a governing party wants an opposition motion, in the measure the
 * Bundestag weighs against its coalition discipline: above
 * `parties.breakRanks` it votes with the opposition (the wedge builder's
 * meter reads the same number).
 */
export function ranksGain(world: World, party: string, impact: ChangeImpact, get: Getter = direct(world), lobby: Lobby = NO_LOBBY, proposal: Pick<Proposal, 'author'> | null = null, cooperation = proposal ? cooperationWith(world, party, proposal.author) : 1): number {
  return cooperation * (model(world).legislation.policyWeight * policyGain(world, world.actors[party], impact, get) + voterDemand(world, party, impact.course, get) + powerStake(world, party, impact, proposal?.author ?? null, get).value + organisingStake(world, party, impact, worldAssumptions(world)).value + lobby.value);
}

/** Procedures only a government can start: its own regulations, the budget, emergency credit, an initiative for an EU treaty change. */
export const GOVERNMENT_PROCEDURES = new Set(['executive', 'budget_law', 'emergency_budget', 'eu_treaty', 'eu_legislation', 'eu_council_decision']);

/** Procedures only the Länder start: a party needs a Land government to bring them in (L7). */
export const LAND_PROCEDURES = new Set(['state_treaty']);

/** Whether a party sits in at least one Land government. */
export const governsLand = (world: Pick<World, 'actors'>, party: string): boolean =>
  Object.values(world.actors).some(actor => actor.kind === 'land_government' && (actor.government ?? []).includes(party as Party));

/** Why a party cannot start this procedure — outside the government, or without a Land government for a treaty of the Länder — or null. */
export function governmentOnlyReason(world: Pick<World, 'meta' | 'procedures' | 'actors'>, author: string, procedureId: string | null | undefined): string | null {
  if (!procedureId) return null;
  const land = procedureParts(procedureId).find(id => LAND_PROCEDURES.has(id));
  if (land && world.actors && !governsLand(world, author)) {
    const name = author === world.meta.player ? withArticle(ownName(world), 'nominative') : world.actors[author]?.displayName ?? author;
    return `${world.procedures?.[land]?.label ?? land}: Das bringen nur Landesregierungen ein; ${name} regiert in keinem Land.`;
  }
  if ((world.meta.governingParties as string[]).includes(author)) return null;
  const part = procedureParts(procedureId).find(id => GOVERNMENT_PROCEDURES.has(id));
  if (!part) return null;
  const label = world.procedures?.[part]?.label ?? part;
  return `${label}: Das bringt nur eine Regierung ein. In der Opposition ${verbFor(ownName(world), 'stellt', 'stellen')} ${withArticle(ownName(world), 'nominative')} Anträge im Bundestag.`;
}

/**
 * Where a bill enters its procedure: a governing party's bill (the player's
 * while the SPD governs) goes through the coalition committee and the
 * cabinet; a motion from the opposition — the SPD's too, in opposition — goes
 * straight to the Bundestag (M3, third slice).
 */
export function firstStageFor(world: Pick<World, 'meta'>, author: string, procedure: Pick<Procedure, 'stages'>): number {
  const governing = (world.meta.governingParties as string[]).includes(author);
  if (governing) return 0;
  const bundestag = procedure.stages.findIndex(stage => stage.kind === 'bundestag');
  return bundestag >= 0 ? bundestag : 0;
}

/** A free vote in a party's group: each wing's share of the seats votes by what the bill does to its ideal (whole seats). */
export function freeVote(world: World, party: Party, impact: ChangeImpact, get: Getter, seats: number): { yes: number; no: number; yesWings: string[]; noWings: string[] } {
  const wings = wingsOf(world, party);
  if (!wings.length) {
    const gain = policyGain(world, world.actors[party], impact, get);
    return gain > 0 ? { yes: seats, no: 0, yesWings: [world.actors[party]?.displayName ?? party], noWings: [] } : { yes: 0, no: seats, yesWings: [], noWings: [world.actors[party]?.displayName ?? party] };
  }
  const weight = wings.reduce((sum, wing) => sum + wing.weight, 0) || 1;
  const yesWings = wings.filter(wing => policyGain(world, wing, impact, get) > 0);
  const yes = Math.round(seats * yesWings.reduce((sum, wing) => sum + wing.weight, 0) / weight);
  return { yes, no: seats - yes, yesWings: yesWings.map(wing => wing.displayName), noWings: wings.filter(wing => !yesWings.includes(wing)).map(wing => wing.displayName) };
}

/** The votes a stage's rule requires; a qualified majority takes the share a rule in force sets (two thirds by default), never less than more than half. */
export const ruleRequired = (rule: ProcedureStage['rule'], total: number, share = 2 / 3): number =>
  rule === 'two_thirds_members' || rule === 'two_thirds_votes' ? Math.max(Math.floor(total / 2) + 1, Math.ceil(total * share - 1e-9))
    : rule === 'absolute_majority' || rule === 'consent' || rule === 'objection' ? BUNDESRAT_ABSOLUTE(total)
    : 0;

/** "zwei Drittel", "drei Fünftel", or the share in percent, for the notes of a vote. */
export function shareWords(share = 2 / 3): string {
  if (Math.abs(share - 2 / 3) < 0.005) return 'zwei Drittel';
  if (Math.abs(share - 0.6) < 0.005) return 'drei Fünftel';
  if (Math.abs(share - 0.75) < 0.005) return 'drei Viertel';
  if (share <= 0.5 + 1e-9) return 'mehr als die Hälfte';
  return `${Math.round(share * 100)} %`;
}

function tally(byActor: Record<ActorId, ActorVote>) {
  let yes = 0; let no = 0; let abstain = 0;
  for (const vote of Object.values(byActor)) {
    if (vote.vote === 'yes') yes += vote.weight; else if (vote.vote === 'no') no += vote.weight; else abstain += vote.weight;
  }
  return { yes, no, abstain };
}

/** Decides the proposal's current stage in the world as it is. Pure. */
/** A wing at the party conference: the change on its merits and its mood towards the leadership, plus the player's talks. */
export function conferenceStance(world: World, wingId: string, impact: ChangeImpact, get: Getter = direct(world), talk: Lobby = NO_LOBBY): ActorVote {
  const wing = world.actors[wingId];
  const score = conferenceScore(world, wingId, impact, get, talk);
  const reason = score >= 0 ? 'folgt der Parteiführung' : 'verweigert der Parteiführung die Gefolgschaft';
  return { vote: score >= 0 ? 'yes' : 'no', weight: wing.weight, reason: talk.reason ? `${reason} (${talk.reason})` : reason };
}

/** A wing's verdict as a number (at or above 0 it follows the leadership). */
export function conferenceScore(world: World, wingId: string, impact: ChangeImpact, get: Getter = direct(world), talk: Lobby = NO_LOBBY): number {
  const wing = world.actors[wingId];
  const mood = get(`wing.${wingId}`);
  return model(world).legislation.policyWeight * policyGain(world, wing, impact, get) + model(world).legislation.conferenceMoodWeight * (mood - 50) / 50 + talk.value;
}

/**
 * How one decider would judge a pending bill at its next decision, with an
 * optional extra weight (a talk not yet held) and the bill's changes scaled
 * (an amendment): the partner in the coalition committee, an opposition party
 * in parliament or a Land government, a wing at the party conference. Null if
 * the actor has no say on this bill.
 */
/**
 * A caller that judges the same bill for several deciders while the world
 * stands still can share the bill's impact and one getter: the fiscal impact
 * (memoised per impact and getter) is then computed once, not per decider.
 */
export interface SharedJudgement { impact: ChangeImpact; get: Getter }
export const sharedJudgement = (world: World, proposal: Pick<Proposal, 'changes'>): SharedJudgement => ({ impact: changeImpact(world, proposal.changes), get: direct(world) });

export function judgeProposal(world: World, proposal: Proposal, actor: string, extra = 0, scale = 1, shared?: SharedJudgement): ActorVote | null {
  const impact = shared && scale === 1 ? shared.impact : changeImpact(world, scale === 1 ? proposal.changes : scaleChanges(world, proposal.changes, scale));
  const get = () => (shared && scale === 1 ? shared.get : direct(world));
  const added = (lobby: Lobby): Lobby => (extra ? { value: lobby.value + extra, reason: lobby.reason } : lobby);
  const target = world.actors[actor];
  if (!target) return null;
  if (target.kind === 'wing') return conferenceStance(world, actor, impact, get(), added(pressure(world, proposal, actor)));
  if (target.kind !== 'party') return null;
  if (world.meta.governingParties.includes(actor as Party)) {
    if (actor === proposal.author || proposal.agreedBy.includes(actor as Party)) return null;
    return coalitionStance(world, actor as Party, proposal.author, impact, get(), added(pressure(world, proposal, actor)), proposal.judgements);
  }
  return oppositionStance(world, actor as Party, impact, get(), 0, added(pressure(world, proposal, actor)), proposal.judgements);
}

/**
 * The same judgement as a margin: how far the decider is from a yes (at or
 * above 0 it agrees; for an opposition party: votes for it). Null if the actor
 * has no say. The grand bargain search measures with it how close a package
 * comes, so that it can add what moves a decider most.
 */
export function judgeMargin(world: World, proposal: Proposal, actor: string, impact = changeImpact(world, proposal.changes), get: Getter = direct(world)): number | null {
  const target = world.actors[actor];
  if (!target) return null;
  // A measure for the bargain search's previews: judged as the coming month will judge (`inComingMonth`).
  const judged = inComingMonth(world);
  if (target.kind === 'wing') return conferenceScore(judged, actor, impact, get, pressure(world, proposal, actor));
  if (target.kind !== 'party') return null;
  if (world.meta.governingParties.includes(actor as Party)) {
    if (actor === proposal.author || proposal.agreedBy.includes(actor as Party)) return null;
    return coalitionAssessment(judged, actor as Party, proposal.author, impact, get, pressure(world, proposal, actor), proposal.judgements).score;
  }
  return oppositionAssessment(judged, actor as Party, impact, get, 0, pressure(world, proposal, actor), proposal.judgements).margin;
}

/** A bill's changes scaled towards today's rules (an amendment that meets a decider halfway). */
/** The shares of a bill the mediation committee tries, the least weakening first. */
export const MEDIATION_SCALES = [0.75, 0.5, 0.25];

/**
 * The mediation committee (Art. 77 Abs. 2 GG; G9): after the Bundesrat refused
 * its consent, the members of Bundestag and Bundesrat look for the least
 * weakened version that a Bundesrat majority would accept on the Länder's own
 * judgement — the parties' lines on the refused bill no longer bind — and
 * that, where possible, the parties whose line refused it would not oppose
 * either. Null if no version would pass.
 */
export function mediationCompromise(world: World, proposal: Proposal, get: Getter = direct(world)): { scale: number; changes: WorldChange[]; price?: ActorId } | null {
  const refusers = Object.entries(proposal.lines ?? {}).filter(([, line]) => line === 'no').map(([party]) => party as Party);
  // A price named with the no (December 14, 2026): the committee first tries a package with it — the bill as strong as
  // possible plus the price — that the government still wants and the Länder carry on their own judgement.
  for (const party of refusers) {
    const package_ = pricePackage(world, proposal, proposal.prices?.[party] ?? [], get);
    if (package_) return { ...package_, price: party };
  }
  const band = model(world).legislation.abstainBand;
  const candidates = MEDIATION_SCALES.map(scale => ({ scale, changes: scaleChanges(world, proposal.changes, scale) }))
    .filter(candidate => decideStage(world, { ...proposal, changes: candidate.changes, lines: undefined }, get).passed);
  const acceptable = candidates.find(candidate => {
    const impact = changeImpact(world, candidate.changes);
    return refusers.every(party => oppositionAssessment(world, party, impact, get, 0, NO_LOBBY, undefined, proposal.author).margin >= -band - model(world).legislation.oppositionReluctance);
  });
  return acceptable ?? candidates[0] ?? null;
}

/**
 * The bill with a price added (the Bundesrat, December 14, 2026): the least
 * weakened version the governing parties still want (each judges the package
 * by its own course: better than no bill) and the Bundesrat passes on the
 * Länder's own judgement. Null if there is none.
 */
export function pricePackage(world: World, proposal: Proposal, price: WorldChange[], get: Getter = direct(world)): { scale: number; changes: WorldChange[] } | null {
  if (!price.length) return null;
  const key = (change: WorldChange) => `${change.institution}.${change.parameter}`;
  const own = new Set(proposal.changes.map(key));
  const extra = price.filter(change => !own.has(key(change)));
  if (!extra.length) return null;
  for (const scale of [1, ...MEDIATION_SCALES]) {
    const changes = [...(scale < 1 ? scaleChanges(world, proposal.changes, scale) : proposal.changes), ...extra];
    if (!governmentPays(world, changes, get)) continue;
    if (decideStage(world, { ...proposal, changes, lines: undefined }, get).passed) return { scale, changes };
  }
  return null;
}

/** Whether every governing party wants a package more than no bill at all (its course, as in the coalition committee's policy part). */
export function governmentPays(world: World, changes: WorldChange[], get: Getter = direct(world)): boolean {
  const impact = changeImpact(world, changes);
  const weight = model(world).legislation.policyWeight;
  return world.meta.governingParties.every(party => weight * policyGain(world, world.actors[party], impact, get) > 0);
}

export function scaleChanges(world: World, changes: WorldChange[], scale: number): WorldChange[] {
  return changes.map(change => {
    if (change.kind === 'adjust_parameter') return { ...change, by: change.by * scale };
    const institution = world.institutions[change.institution];
    const from = institution?.parameters[change.parameter];
    if (from === undefined) return change;
    // Switches and years cannot be met halfway: they stay as drafted.
    const unit = institution.parameterDefinitions[change.parameter]?.unit;
    if (unit === '0/1' || unit === 'Jahr') return change;
    return { ...change, value: Math.round((from + (change.value - from) * scale) * 1000) / 1000 };
  });
}

/**
 * Decides a proposal's current stage. `onTheDay` is the real decision (the
 * month's mechanic): the coalition partners' form on the day applies. Every
 * preview leaves it out and shows the chance instead (`coalitionChance`).
 */
export function decideStage(world: World, proposal: Proposal, get: Getter = direct(world), options: { onTheDay?: boolean } = {}): StageRecord {
  const procedure = world.procedures?.[proposal.procedure];
  const stage = procedure?.stages[proposal.stage];
  const round = world.meta.round;
  if (!procedure || !stage) return { stage: proposal.stage, kind: 'cabinet', round, passed: false, note: 'Unbekanntes Verfahren' };
  const impact = changeImpact(world, proposal.changes);
  const base = { stage: proposal.stage, kind: stage.kind, round };

  if (stage.kind === 'coalition') {
    const deciders = world.meta.governingParties.filter(party => party !== proposal.author && !proposal.agreedBy.includes(party));
    const byActor: Record<ActorId, ActorVote> = {};
    for (const party of world.meta.governingParties) {
      // A line the party's leadership set (for the player's party: the player, M3 third slice) decides; otherwise the party judges.
      const line = proposal.lines?.[party];
      byActor[party] = !deciders.includes(party)
        ? { vote: 'yes', weight: 1, reason: party === proposal.author ? 'eigener Vorschlag' : 'hat bereits zugestimmt' }
        : line === 'yes' || line === 'no' ? { vote: line, weight: 1, reason: line === 'yes' ? 'Entscheidung der Parteiführung: zugestimmt' : 'Entscheidung der Parteiführung: abgelehnt' }
        : options.onTheDay
          ? onTheDay(world, party, coalitionAssessment(world, party, proposal.author, impact, get, pressure(world, proposal, party), proposal.judgements))
          : coalitionStance(world, party, proposal.author, impact, get, pressure(world, proposal, party), proposal.judgements);
    }
    const counts = tally(byActor);
    const passed = counts.no === 0 && counts.abstain === 0;
    const blocker = Object.entries(byActor).find(([, vote]) => vote.vote !== 'yes');
    return {
      ...base, passed,
      note: passed ? 'Die Koalition trägt den Entwurf.' : `${world.actors[blocker![0]]?.displayName ?? blocker![0]} blockiert: ${blocker![1].reason}.`,
      votes: { byActor, ...counts, required: world.meta.governingParties.length, total: world.meta.governingParties.length },
    };
  }

  if (stage.kind === 'court') {
    const rules = proposal.changes.flatMap(change => {
      const institution = world.institutions[change.institution];
      return institution ? (institution.review ?? []).filter(rule => rule.voids.includes(change.parameter)).map(rule => ({ institution, rule })) : [];
    });
    const voided = rules.find(({ institution, rule }) => courtVoids(world, institution, rule, proposal.createdRound, get));
    const first = rules[0];
    const blocked = !voided && courtCaptured(world, get) && rules.some(({ institution, rule }) => reviewViolations(institution, institution.parameters, world).some(entry => entry.id === rule.id));
    const alignment = courtAlignment(world, get);
    const reason = voided ? `${voided.rule.basis}. ${voided.rule.precedent}`
      : blocked ? `Keine Mehrheit für einen Verstoß gegen ${first.rule.basis}: ${Math.round(alignment.share * 16)} von 16 Richtern hat eine Regierungsmehrheit mit ${world.actors[alignment.party!]?.displayName ?? alignment.party} allein gewählt (§ 15 Abs. 4 BVerfGG).`
      : first ? `Kein Verstoß gegen ${first.rule.basis}${first.rule.unless === 'recent_crisis' ? ' – eine außergewöhnliche Notlage lag vor' : ''}.` : 'Kein Prüfungsmaßstab.';
    return {
      ...base, passed: !!voided,
      note: voided ? `Verfassungswidrig und nichtig: ${reason}` : reason,
      votes: { byActor: { bverfg: { vote: voided ? 'yes' : 'no', weight: 1, reason } }, yes: voided ? 1 : 0, no: voided ? 0 : 1, abstain: 0, required: 1, total: 1 },
    };
  }

  if (stage.kind === 'cabinet') {
    return { ...base, passed: true, note: 'Das Kabinett beschließt den Entwurf.' };
  }

  if (stage.kind === 'commission' || stage.kind === 'european_parliament' || stage.kind === 'council') return decideEuStage(world, proposal, stage, impact, get, base);

  if (stage.kind === 'body') {
    // A body the world grew (M4): its members decide; a suspensive veto delays the next stage instead of stopping the bill.
    const body = stage.body ? world.actors[stage.body] : undefined;
    if (!body) return { ...base, passed: true, note: `${stage.label} besteht nicht mehr.` };
    const byActor = assemblyVotes(world, body, impact, get, proposal.author);
    const counts = tally(byActor);
    const total = counts.yes + counts.no + counts.abstain;
    const objects = counts.no > counts.yes;
    const votes = { byActor, ...counts, required: Math.floor((counts.yes + counts.no) / 2) + 1, total };
    if (stage.rule === 'suspensive') {
      const rule = stage.delay ? world.institutions[stage.delay.institution] : undefined;
      const delay = objects && rule ? Math.max(0, Math.round(rule.parameters[stage.delay!.parameter] ?? 0)) : 0;
      return {
        ...base, passed: true, ...(delay ? { delay } : {}), votes,
        note: objects
          ? `${body.displayName} erhebt Einspruch (${counts.no} zu ${counts.yes} Stimmen)${delay ? `: Das Verfahren ruht ${delay} ${delay === 1 ? 'Monat' : 'Monate'}, dann geht es weiter.` : '.'}`
          : `${body.displayName} erhebt keinen Einspruch (${counts.yes} zu ${counts.no} Stimmen).`,
      };
    }
    return { ...base, passed: !objects && counts.yes > 0, votes, note: `${body.displayName}: ${counts.yes} dafür, ${counts.no} dagegen, ${abstentions(counts.abstain)}.` };
  }

  if (stage.kind === 'member_states') {
    // Every other member state must agree: at the intergovernmental conference and again in ratification.
    const ratification = stage.rule === 'ratification';
    const byActor: Record<ActorId, ActorVote> = {};
    for (const state of actorsOfKind(world, 'member_state')) byActor[state.id] = memberStateStance(world, state, impact, get, ratification, talkPressure(world, proposal, state.id).value);
    const states = Object.keys(byActor);
    const against = states.filter(id => byActor[id].vote !== 'yes');
    const counts = tally(byActor);
    const names = against.map(id => world.actors[id]?.displayName ?? id);
    const listed = names.length > 4 ? `${names.slice(0, 4).join(', ')} und ${names.length - 4} weitere` : names.join(', ');
    return {
      ...base, passed: against.length === 0,
      note: against.length === 0
        ? (ratification ? `Alle ${states.length} Mitgliedstaaten haben ratifiziert.` : `Alle ${states.length} Mitgliedstaaten stimmen zu.`)
        : `${states.length - against.length} von ${states.length} Mitgliedstaaten ${ratification ? 'ratifizieren' : 'stimmen zu'}; dagegen: ${listed}.`,
      votes: { byActor, ...counts, required: counts.yes + counts.no + counts.abstain, total: counts.yes + counts.no + counts.abstain },
    };
  }

  if (stage.kind === 'bundestag') {
    const byActor: Record<ActorId, ActorVote> = {};
    let total = 0;
    // Members who break ranks (G29) vote apart from their group.
    const rebels = dissentAt(proposal) ?? [];
    for (const party of partyIds(world)) {
      const seats = get(`seats.${party}`);
      if (seats <= 0) continue;
      total += seats;
      const away = Math.min(seats, rebels.filter(entry => entry.party === party).reduce((sum, entry) => sum + entry.seats, 0));
      const stance = parliamentaryStance(world, party, impact, get, pressure(world, proposal, party), proposal.judgements, proposal);
      if (proposal.lines?.[party] === 'free' && !refusesCooperation(world, party, proposal.author)) {
        // A free vote: each wing's share of the group votes on the merits.
        const split = freeVote(world, party as Party, impact, get, seats - away);
        if (split.yes > 0) byActor[`free:${party}:yes`] = { vote: 'yes', weight: split.yes, reason: `Abstimmung freigegeben – dafür: ${split.yesWings.join(', ')}` };
        if (split.no > 0) byActor[`free:${party}:no`] = { vote: 'no', weight: split.no, reason: `Abstimmung freigegeben – dagegen: ${split.noWings.join(', ')}` };
      } else {
        byActor[party] = { ...stance, weight: seats - away };
      }
      for (const entry of rebels.filter(rebel => rebel.party === party)) {
        byActor[`dissent:${entry.person}`] = { vote: entry.vote, weight: entry.seats, reason: `weichen von der ${world.actors[party]?.displayName ?? party} ab (um ${personName(world, entry.person)})` };
      }
    }
    const counts = tally(byActor);
    // A simple majority: more yes than no, abstentions not counted. The votes it takes are half of the yes and no votes
    // cast, plus one (the same pass or fail as yes > no). Until December 22 this said "no + 1": 481 needed against 480
    // no votes, a number no vote could reach, and "481 missing" where 166 members changing sides would carry it.
    const required = stage.rule === 'majority_cast' ? Math.floor((counts.yes + counts.no) / 2) + 1 : ruleRequired(stage.rule, total, stage.share);
    const passed = counts.yes >= required;
    return {
      ...base, passed,
      note: `${counts.yes} Ja, ${counts.no} Nein, ${abstentions(counts.abstain)}; nötig: ${required}${stage.rule === 'two_thirds_members' ? ` (${shareWords(stage.share)} der Mitglieder)` : stage.rule === 'absolute_majority' ? ' (Mehrheit der Mitglieder)' : stage.rule === 'majority_cast' ? ' (mehr Ja als Nein)' : ''}.${groupsByVote(world, byActor)}`,
      votes: { byActor, ...counts, required, total },
    };
  }

  if (stage.kind === 'bundesrat') {
    const byActor: Record<ActorId, ActorVote> = {};
    let total = 0;
    // The Länder defend their revenue: a bill that costs them more than they tolerate loses the support even of
    // the federal coalition's parties; opposition parties in a Land government weigh the Land's revenue.
    const { laenderRevenue, landInterest } = landsInterest(world, impact, get);
    const lossNote = `Einnahmeausfälle der Länder (${fmtBn(laenderRevenue)} pro Jahr)`;
    for (const land of actorsOfKind(world, 'land_government')) {
      total += land.weight;
      const stances = (land.government ?? []).map(party => {
        // A party's line (set by its leadership) binds its members in Land governments; a Land whose coalition disagrees abstains.
        // Where the bill moves the Länder's revenue beyond what they tolerate, the Land's interest comes first (as minister-presidents do).
        const line = proposal.lines?.[party];
        const tolerance = landTolerance(world, get);
        const landFirst = (line === 'no' && laenderRevenue > tolerance) || (line === 'yes' && -laenderRevenue > tolerance);
        if ((line === 'yes' || line === 'no') && !landFirst) return { party, stance: { vote: line as Vote, weight: 0, reason: line === 'yes' ? 'Linie der Bundespartei: Zustimmung' : 'Linie der Bundespartei: Ablehnung' } };
        if (landFirst) {
          const own = world.meta.governingParties.includes(party) ? parliamentaryStance(world, party, impact, get) : oppositionStance(world, party, impact, get, landInterest, pressure(world, proposal, party), proposal.judgements, proposal.author);
          return { party, stance: { ...own, reason: `Landesinteresse vor Parteilinie (${laenderRevenue > 0 ? 'Mehreinnahmen' : 'Einnahmeausfälle'} der Länder ${fmtBn(Math.abs(laenderRevenue))} pro Jahr): ${own.reason}` } };
        }
        if (!world.meta.governingParties.includes(party)) return { party, stance: oppositionStance(world, party, impact, get, landInterest, pressure(world, proposal, party), proposal.judgements, proposal.author) };
        const stance = parliamentaryStance(world, party, impact, get);
        return { party, stance: -laenderRevenue > landTolerance(world, get) && stance.vote === 'yes' ? { ...stance, vote: 'abstain' as Vote, reason: lossNote } : stance };
      });
      const all = (vote: Vote) => stances.length > 0 && stances.every(entry => entry.stance.vote === vote);
      const vote: Vote = all('yes') ? 'yes' : all('no') ? 'no' : 'abstain';
      const dissent = stances.filter(entry => entry.stance.vote !== 'yes').map(entry => world.actors[entry.party]?.displayName ?? entry.party);
      const split = vote === 'abstain' && stances.some(entry => entry.stance.vote === 'yes');
      byActor[land.id] = { vote, weight: land.weight, reason: split ? `Koalition uneinig (${dissent.join(', ')} nicht dafür)` : stances.map(entry => `${world.actors[entry.party]?.displayName ?? entry.party}: ${entry.stance.reason}`).join('; ') };
    }
    const counts = tally(byActor);
    // A treaty of the Länder needs every one of them (L7: the Medienstaatsvertrag).
    const required = stage.rule === 'unanimity' ? total : ruleRequired(stage.rule, total, stage.share);
    if (stage.rule === 'unanimity') {
      const lands = actorsOfKind(world, 'land_government');
      const against = lands.filter(land => byActor[land.id]?.vote !== 'yes').map(land => land.displayName);
      return {
        ...base, passed: against.length === 0,
        note: `${lands.length - against.length} von ${lands.length} Ländern dafür; ein Staatsvertrag braucht alle${against.length ? ` (nicht dafür: ${against.join(', ')})` : ''}.`,
        votes: { byActor, ...counts, required, total },
      };
    }
    if (stage.rule === 'objection') {
      const objected = counts.no >= required;
      const bundestag = [...proposal.record].reverse().find(entry => entry.kind === 'bundestag');
      const override = !!bundestag?.votes && bundestag.votes.yes >= BUNDESRAT_ABSOLUTE(bundestag.votes.total);
      const passed = !objected || override;
      return {
        ...base, passed,
        note: !objected ? `Kein Einspruch (${counts.no} von ${total} Stimmen dagegen).`
          : override ? `Einspruch mit ${counts.no} Stimmen, vom Bundestag mit absoluter Mehrheit zurückgewiesen.`
          : `Einspruch mit ${counts.no} Stimmen; der Bundestag kann ihn nicht überstimmen.`,
        votes: { byActor, ...counts, required, total },
      };
    }
    const passed = counts.yes >= required;
    return {
      ...base, passed,
      note: `${counts.yes} von ${total} Stimmen dafür; nötig: ${required}${stage.rule === 'two_thirds_votes' ? ` (${shareWords(stage.share)})` : ''}.`,
      votes: { byActor, ...counts, required, total },
    };
  }

  // Party conference: the author's wings decide by the change and their mood.
  const party = (world.actors[proposal.author]?.party ?? proposal.author) as Party;
  const byActor: Record<ActorId, ActorVote> = {};
  for (const wing of wingsOf(world, party)) {
    byActor[wing.id] = conferenceStance(world, wing.id, impact, get, pressure(world, proposal, wing.id));
  }
  const counts = tally(byActor);
  const passed = counts.yes > counts.no;
  return {
    ...base, passed, note: `Delegierte: ${pct(counts.yes / Math.max(1e-9, counts.yes + counts.no))} % dafür.`,
    votes: { byActor, ...counts, required: (counts.yes + counts.no) / 2, total: counts.yes + counts.no + counts.abstain },
  };
}

/**
 * The procedure as it would play out if every stage were decided in the
 * coming month (`inComingMonth`), with the reactions the bill will draw: an
 * honest preview for the player, not a prediction of later months.
 */
export function previewProcedure(world: World, proposal: Proposal): StageRecord[] {
  const procedure = world.procedures?.[proposal.procedure];
  if (!procedure) return [];
  const records: StageRecord[] = [...proposal.record];
  const anticipated = withReactions(world, proposal);
  const judged = inComingMonth(world);
  for (let stage = proposal.stage; stage < procedure.stages.length; stage++) {
    const record = decideStage(judged, { ...anticipated, stage, record: records });
    records.push(record);
    if (!record.passed) break;
  }
  return records.slice(proposal.record.length);
}

/**
 * Every stage of the procedure decided today, each as if the stages before it
 * had passed (an objection is overridden only with a Bundestag majority behind
 * it): the grand bargain search sees that a price which wins the partner may
 * lose the Bundesrat, and the map shows the Länder on a bill that would fail
 * earlier. A preview anticipates the reactions the bill will draw and judges
 * as the coming month will (`inComingMonth`); a mechanic that judges within
 * the month (`reactions: false`) takes the bill and the month as they stand,
 * since the month's voices are raised in that very step.
 */
export function previewEveryStage(world: World, proposal: Proposal, get: Getter = direct(world), options: { reactions?: boolean } = {}): StageRecord[] {
  const procedure = world.procedures?.[proposal.procedure];
  if (!procedure) return [];
  const records: StageRecord[] = [];
  const preview = options.reactions !== false;
  const anticipated = preview ? withReactions(world, proposal) : proposal;
  const judged = preview ? inComingMonth(world) : world;
  for (let stage = proposal.stage; stage < procedure.stages.length; stage++) {
    records.push(decideStage(judged, { ...anticipated, stage, record: [...proposal.record, ...records].map(record => ({ ...record, passed: true })) }, get));
  }
  return records;
}

/**
 * What each group has promised from its campaign fund to the pending bills it
 * will campaign on this month, before the bill `until` (absent: before a new
 * one, which comes last): the lobbying mechanic goes through the bills in
 * this order, so a preview that counts them agrees with the launch (L10, T1).
 * Kept per world for as long as its bills are the same.
 */
const commitmentsMemo = new WeakMap<World, { proposals: Proposal[]; gdp: number; round: number; byBill: Map<string, Record<string, number>> }>();
/** Mio. € per group its fund owes to pending bills it will campaign on (before the bill `until`). */
export function commitments(world: World, until?: string): Record<string, number> {
  const waiting = (world.proposals ?? []).filter(proposal => proposal.status === 'pending' && !isCourtCase(world, proposal));
  const end = until === undefined ? -1 : waiting.findIndex(proposal => proposal.id === until);
  const before = end < 0 ? waiting : waiting.slice(0, end);
  // A group whose fund pays for all of them and one more commits nothing that matters.
  const short = actorsOfKind(world, 'interest_group').some(group => {
    const state = organisationState(world, group);
    if (!state) return false;
    const open = before.filter(proposal => !proposal.campaigns?.some(campaign => campaign.actor === group.id)).length;
    return open > 0 && state.funds < (open + 1) * state.organisation.campaignCost;
  });
  if (!short) return {};
  const gdp = world.variables['macro.gdp'] ?? 0;
  let memo = commitmentsMemo.get(world);
  if (!memo || memo.proposals !== world.proposals || memo.gdp !== gdp || memo.round !== world.meta.round) {
    memo = { proposals: world.proposals!, gdp, round: world.meta.round, byBill: new Map() };
    commitmentsMemo.set(world, memo);
  }
  const key = end < 0 ? '' : until!;
  let committed = memo.byBill.get(key);
  if (!committed) {
    committed = {};
    for (const proposal of before) {
      for (const entry of campaignStances(world, changeImpact(world, proposal.changes).parameters, undefined, proposal.author, committed)) {
        if (entry.cost && !proposal.campaigns?.some(campaign => campaign.actor === entry.group)) committed[entry.group] = (committed[entry.group] ?? 0) + entry.cost;
      }
    }
    memo.byBill.set(key, committed);
  }
  return committed;
}

/**
 * The campaigns a set of changes will draw when its author introduces it, as
 * strong as the lobbying mechanic will launch them if nothing else changes:
 * with each group's members and fund today, less what it needs for the bills
 * before this one. For a pending bill, `bill` is its id. Spends nothing.
 */
export function expectedCampaigns(world: World, changes: WorldChange[], author?: string, bill?: string): CampaignStance[] {
  return campaignStances(world, changeImpact(world, changes).parameters, undefined, author, commitments(world, bill));
}

/**
 * A proposal as it would be introduced now (for previews of cards and
 * choices), with the interest groups' campaigns it will certainly draw: the
 * lobbying mechanic starts them in the month the bill is introduced, before
 * its first decision, so an honest preview counts their pressure (found with
 * the grand bargain search, October 14: a deal that passed by a hair in the
 * preview failed a month later under the campaigns).
 */
export function draftProposal(world: World, author: ActorId, changes: WorldChange[], title: string, agreedBy: ActorId[] = []): Proposal | null {
  const procedure = procedureFor(world, changes);
  if (!procedure) return null;
  const round = world.meta.round;
  const campaigns = expectedCampaigns(world, changes, author).map(entry => campaignRecord(entry, round));
  return {
    // An opposition motion starts in the Bundestag, not in the coalition committee (as `firstStageFor` places a tabled one).
    id: `draft:${round}`, title, author, changes, procedure: procedure.id, stage: firstStageFor(world, author, procedure), stageStartedRound: round,
    status: 'pending', createdRound: round, sourceLogId: '', agreedBy: [...new Set([author, ...agreedBy])], record: [],
    ...(campaigns.length ? { campaigns } : {}),
  };
}

/**
 * A pending bill (or a draft) with the reactions it will draw before it is
 * decided (December 22, 2026): the interest groups' campaigns not yet under
 * way (`expectedCampaigns`, as the lobbying mechanic starts them) and the
 * persons' voices (`anticipatedVoices`). Persons speak (phase 6) and groups
 * campaign (phase 7) before the stages are decided (phase 8), so a preview of
 * the bill as it stands judged it before the pushback its own introduction
 * provokes. For previews only: the mechanics decide with what happened.
 */
export function withReactions(world: World, proposal: Proposal): Proposal {
  if (proposal.status !== 'pending' || isCourtCase(world, proposal)) return proposal;
  const { campaigns, voices } = reactionsTo(world, proposal);
  if (!campaigns.length && !voices.length) return proposal;
  return {
    ...proposal,
    ...(campaigns.length ? { campaigns: [...(proposal.campaigns ?? []), ...campaigns] } : {}),
    ...(voices.length ? { voices: [...(proposal.voices ?? []), ...voices] } : {}),
  };
}

/**
 * The world as the coming month will judge a bill (December 22, 2026): a
 * stage due next is decided a month from now, by when remembered acts have
 * faded by a month and the election is a month closer. What time alone
 * changes is foreseen; the variables (moods, polls, the economy) are judged
 * as they stand. Without it a second attempt right after a defeat was
 * forecast against the partner's fresh grudge: the wealth tax bargain on the
 * start page „scheitert“ in five of six seeds, and the committee carried it
 * a month later. Previews judge in this view; the mechanics decide in the
 * month itself. One view per world, so the memos keyed by world hold.
 */
const comingMonths = new WeakMap<World, World>();
export function inComingMonth(world: World): World {
  let view = comingMonths.get(world);
  if (!view) {
    view = { ...world, meta: { ...world.meta, round: world.meta.round + 1 } };
    comingMonths.set(world, view);
  }
  return view;
}

/**
 * The reactions themselves, kept per world and bill content: the majority
 * builder and the bargain search preview the same package several times, and
 * the persons' rule is the costly part of a preview. A world is never changed
 * in place, so the same world object always yields the same reactions.
 */
const reactionsMemo = new WeakMap<World, Map<string, Pick<Required<Proposal>, 'campaigns' | 'voices'>>>();
function reactionsTo(world: World, proposal: Proposal): Pick<Required<Proposal>, 'campaigns' | 'voices'> {
  const round = world.meta.round + 1;
  // Everything the persons' rule and the parties' lines read of a bill (the lines weigh its campaigns, talks and voices).
  const key = JSON.stringify([proposal.id, proposal.changes, proposal.author, proposal.agreedBy, proposal.procedure, proposal.stage, proposal.lines ?? null, proposal.voices ?? null, proposal.campaigns ?? null, proposal.talks ?? null, proposal.judgements ?? null]);
  let byWorld = reactionsMemo.get(world);
  if (!byWorld) { byWorld = new Map(); reactionsMemo.set(world, byWorld); }
  const known = byWorld.get(key);
  if (known) return known;
  const running = new Set((proposal.campaigns ?? []).map(campaign => campaign.actor));
  const campaigns = expectedCampaigns(world, proposal.changes, proposal.author, proposal.id)
    .filter(entry => !running.has(entry.group)).map(entry => campaignRecord(entry, round));
  const reactions = { campaigns, voices: anticipatedVoices(world, proposal, round) };
  byWorld.set(key, reactions);
  return reactions;
}

/** Months until a pending proposal would be decided, if every remaining stage passes. */
export function remainingMonths(world: World, proposal: Proposal): number {
  const stages = world.procedures?.[proposal.procedure]?.stages ?? [];
  const current = stages[proposal.stage];
  if (!current) return 0;
  const elapsed = world.meta.round - proposal.stageStartedRound;
  return Math.max(0, current.months - elapsed) + stages.slice(proposal.stage + 1).reduce((sum, stage) => sum + stage.months, 0);
}

/**
 * The month whose end decides a pending proposal's current stage (the month turn decides a stage once its months have run;
 * 0 = this month). The player reads the month of the vote, as in the Kalender.
 */
export function stageVoteRound(world: World, proposal: Proposal): number {
  const stage = world.procedures?.[proposal.procedure]?.stages[proposal.stage];
  const left = stage ? stage.months - (world.meta.round - proposal.stageStartedRound) : 1;
  return world.meta.round + Math.max(1, left) - 1;
}

/**
 * The month whose end decides a pending proposal's last stage if every later stage takes its usual months: the month
 * the stage track shows under the last stage. Lines that name the month of the final vote read it here (month walk,
 * December 23, 2026: the month report said „frühestens im Juli“ of a law the track dated June and the turn enacted in June).
 */
export function finalVoteRound(world: World, proposal: Proposal): number {
  const stages = world.procedures?.[proposal.procedure]?.stages ?? [];
  return stageVoteRound(world, proposal) + stages.slice(proposal.stage + 1).reduce((sum, stage) => sum + stage.months, 0);
}

/** How a proposal in a set of acts would fare if every stage were decided today. */
export interface ProcedurePreview {
  title: string;
  procedure: string;
  legalBasis: string;
  passes: boolean;
  /** The stage at which it would fail today. */
  failsAt?: string;
  /** The same with its preposition ("im Bundesrat", "auf dem Parteitag"). */
  failsAtPhrase?: string;
  /** Why it would fail there (the stage's result line). */
  note?: string;
  /** Typical months from introduction to decision. */
  months: number;
  /** Who would win and who would lose once the bill is fully in force (€ per household and month). */
  distribution: DistributionEntry[];
  /** Review rules the bill would violate: the court can void it (e.g. a wealth tax on outdated valuations). */
  risks: ReviewRule[];
}

/**
 * The procedure each proposal in a set of acts needs and how it would fare if
 * every stage were decided today: an honest preview, no promise. Later months
 * can change moods, memories and therefore votes.
 */
export function previewActs(world: World, actor: ActorId, acts: { kind: string; changes?: WorldChange[]; author?: ActorId; title?: string }[], judgements?: RedLineJudgement[]): ProcedurePreview[] {
  const previews: ProcedurePreview[] = [];
  for (const act of acts) {
    if (act.kind !== 'propose' || !act.changes) continue;
    const author = act.author ?? actor;
    const title = act.title ?? 'Vorschlag';
    const required = procedureFor(world, act.changes);
    if (!required) continue;
    const scope = withProcedure(world, required);
    const drafted = draftProposal(scope, author, act.changes, title, act.author ? [actor] : []);
    if (!drafted) continue;
    // A preview the Game Master has judged shows the votes with its judgement.
    const draft = judgements?.length ? { ...drafted, judgements } : drafted;
    const procedure = scope.procedures![draft.procedure];
    const failed = previewProcedure(scope, draft).find(record => !record.passed);
    previews.push({
      title, procedure: procedure.label, legalBasis: procedure.legalBasis, passes: !failed,
      failsAt: failed ? procedure.stages[failed.stage].label : undefined, failsAtPhrase: failed ? atStage(procedure.stages[failed.stage]) : undefined, note: failed?.note,
      months: procedure.stages.reduce((sum, stage) => sum + stage.months, 0),
      distribution: distributionImpact(world, changeImpact(world, act.changes).parameters),
      risks: constitutionalRisk(world, act.changes),
    });
  }
  return previews;
}

/** Ends a line with a full stop unless it already ends with one. */
export const asSentence = (text: string): string => /[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`;

/** One line for a preview; `short` for cards, the long form names the reason. */
export function formatPreview(preview: ProcedurePreview, short = false): string {
  const risk = preview.risks[0];
  if (risk && preview.passes) return short ? `${preview.procedure}: mehrheitsfähig, aber verfassungsrechtlich angreifbar` : `${preview.procedure}: heute mehrheitsfähig, aber verfassungsrechtlich angreifbar (${risk.basis}; ${risk.precedent})`;
  if (preview.passes) return `${preview.procedure}: heute mehrheitsfähig · rund ${preview.months} Monate`;
  const exposed = risk ? (short ? ' · zudem verfassungsrechtlich angreifbar' : ` Zudem verfassungsrechtlich angreifbar (${risk.basis}).`) : '';
  return short ? `${preview.procedure}: scheitert heute ${preview.failsAtPhrase}${exposed}` : `${preview.procedure}: scheitert nach heutigem Stand ${preview.failsAtPhrase} – ${asSentence(preview.note ?? '')}${exposed}`;
}

/** Proposals introduced by a given source (a card or a choice), oldest first. */
export function proposalsFromSource(world: World, sourceId: string): Proposal[] {
  const logIds = new Set(world.log.flatMap(entry => entry.kind === 'action' && entry.sourceId === sourceId ? [entry.id] : []));
  return (world.proposals ?? []).filter(proposal => logIds.has(proposal.sourceLogId));
}

/** A stage with its preposition: "im Bundesrat", "auf dem Parteitag". */
export const atStage = (stage: ProcedureStage | undefined): string =>
  stage ? `${stage.kind === 'party_conference' ? 'auf dem' : stage.kind === 'member_states' ? (stage.rule === 'ratification' ? 'bei der' : 'in der') : 'im'} ${stage.label}` : '';

function currentStage(world: World, proposal: Proposal): ProcedureStage | undefined {
  const stages = world.procedures?.[proposal.procedure]?.stages ?? [];
  return stages[proposal.status === 'pending' ? proposal.stage : proposal.record.at(-1)?.stage ?? proposal.stage];
}

/** The label of the stage a proposal is in (pending) or ended in (decided). */
export const stageLabel = (world: World, proposal: Proposal): string => currentStage(world, proposal)?.label ?? '';

/** The same with its preposition, for sentences ("gescheitert im Koalitionsausschuss"). */
export const stagePhrase = (world: World, proposal: Proposal): string => atStage(currentStage(world, proposal));

/** A case before the court rather than a bill (its procedure is judicial review). */
export const isCourtCase = (world: World, proposal: Proposal): boolean =>
  (world.procedures?.[proposal.procedure]?.stages ?? []).some(stage => stage.kind === 'court');

/**
 * The month a stage voted in. The world decides as a month ends and writes the record in the round that follows, so the
 * Bundesrat's vote of November carries December's round; the player reads the month of the vote, as in the Kalender.
 */
export const voteRound = (record: Pick<StageRecord, 'round'>): number => Math.max(0, record.round - 1);

/** The round a decided proposal was decided in. */
export const decidedRound = (proposal: Proposal): number => proposal.record.at(-1)?.round ?? proposal.createdRound;
